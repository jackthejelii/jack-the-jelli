import { AsyncLocalStorage } from "node:async_hooks";
import mongoose, { type Connection, type Model, type Schema } from "mongoose";

/**
 * Two ways to hold a database connection, chosen by where the code runs.
 *
 * **Cloudflare Workers (production).** A Worker may not use a socket that was
 * opened while serving a different request — "Workers cannot reuse I/O objects
 * across requests, so connection pooling does not work in a plain Worker"
 * (Cloudflare's MongoDB guide). So every request gets its own connection,
 * opened lazily on its first query and dropped with the request. The scope is
 * entered once per request by `worker/index.ts` via `runInDbScope`.
 *
 * **Node (`next dev`, `next build`).** No scope is ever entered, so the old
 * behaviour stands: one connection cached on `global`, surviving hot reloads.
 *
 * Models and Better Auth reach the right connection through `defineModel` and
 * `currentClient` below, so call sites just `await connectDB()` and use the
 * models as before.
 */

function mongodbUri(): string {
  // Read at call time, not module load: on Workers, secrets are bindings and
  // only reliably present once a request is running.
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("Please define MONGODB_URI in .env.local");
  return uri;
}

// ---------------------------------------------------------------------------
// Per-request scope (Workers)
// ---------------------------------------------------------------------------

export type DbScope = {
  connection?: Connection;
  pending?: Promise<Connection>;
};

const scopeStorage = new AsyncLocalStorage<DbScope>();

/** A fresh, empty database scope for one request. */
export function createDbScope(): DbScope {
  return {};
}

/** Runs `fn` inside `scope`; every connectDB() under it shares one connection. */
export function runInDbScope<T>(scope: DbScope, fn: () => T): T {
  return scopeStorage.run(scope, fn);
}

/**
 * Closes the scope's connection, if it ever opened one. Called by
 * worker/index.ts once the request is completely finished — body streamed,
 * background work settled — never earlier, since a streamed render keeps
 * querying after the response headers have gone out.
 *
 * `destroy()` rather than `close()`: both shut the client down (sockets and
 * the monitoring timer), but only destroy also removes the connection from
 * `mongoose.connections`, which would otherwise grow by one per request for
 * the life of the isolate.
 *
 * The scope is emptied first, so a straggling connectDB() after this opens a
 * new connection of its own rather than being handed a dead one.
 */
export async function closeDbScope(scope: DbScope): Promise<void> {
  const pending = scope.pending;
  scope.connection = undefined;
  scope.pending = undefined;
  if (!pending) return;
  try {
    const connection = await pending;
    await connection.destroy();
  } catch (error) {
    // A connection that failed to open has nothing to close; one that fails
    // to close cleanly dies with the request anyway.
    console.error("Closing the request's MongoDB connection failed", error);
  }
}

const SCOPED_OPTIONS = {
  bufferCommands: false,
  // A Free-plan Worker can hold about six connections at once per request,
  // and the driver also keeps one monitoring socket per replica-set member
  // (three on Atlas). Two pooled sockets keeps the total at five; a single
  // request never needs more than a couple of queries in flight.
  maxPoolSize: 2,
  minPoolSize: 0,
  // "poll" skips the extra round-trip-time sockets the streaming monitor
  // opens; they would only add to the count above.
  serverMonitoringMode: "poll" as const,
  serverSelectionTimeoutMS: 5000,
  // Every connection here lives for one request, so Mongoose's defaults —
  // createCollection plus a createIndex per declared index (~15) on each
  // model's first use — were re-sent on every request that touched the
  // database, all of it CPU on a 10 ms Free-plan budget. Indexes are built
  // once instead, by `npm run db:sync-indexes` (scripts/sync-indexes.mjs),
  // which must be run against production whenever a schema index changes.
  autoIndex: false,
  autoCreate: false,
};

const schemas = new Map<string, Schema>();

/**
 * Makes a request's connection compile each model on first use instead of
 * all of them up front.
 *
 * Compiling all seven models cost about 1.2 ms of CPU per connection (about
 * 0.2 ms each, measured in Node), and every request opens a new connection,
 * so that was a real share of the Free plan's 10 ms limit. Most requests touch
 * one or two models. `defineModel` already compiles its own model on demand.
 * What's left is populate(): it looks a ref up by name alone, as
 * `connection.model("Category")`, which throws MissingSchemaError for a model
 * nothing has touched yet. So a lookup by name alone compiles the known schema
 * first. Any other call goes through to Mongoose unchanged, with the same
 * number of arguments, which Mongoose checks.
 */
function compileModelsOnDemand(connection: Connection): void {
  const model = connection.model.bind(connection) as (
    ...args: unknown[]
  ) => unknown;
  connection.model = ((...args: unknown[]) => {
    const [name] = args;
    if (
      args.length === 1 &&
      typeof name === "string" &&
      !connection.models[name]
    ) {
      const schema = schemas.get(name);
      if (schema) return model(name, schema);
    }
    return model(...args);
  }) as Connection["model"];
}

async function connectScoped(scope: DbScope): Promise<Connection> {
  if (scope.connection) return scope.connection;
  scope.pending ??= (async () => {
    const connection = mongoose.createConnection(mongodbUri(), SCOPED_OPTIONS);
    compileModelsOnDemand(connection);
    await connection.asPromise();
    scope.connection = connection;
    return connection;
  })().catch((error) => {
    // Let a later call in the same request retry rather than replay this.
    scope.pending = undefined;
    throw error;
  });
  return scope.pending;
}

// ---------------------------------------------------------------------------
// Global connection (Node)
// ---------------------------------------------------------------------------

declare global {
  var _mongooseConn: typeof mongoose | null;
  var _mongoosePromise: Promise<typeof mongoose> | null;
}

async function connectGlobal(): Promise<Connection> {
  // The Node counterpart of compileModelsOnDemand. defineModel only
  // registers a model with mongoose the first time its proxy is touched, so a
  // request that populate()s a ref it never touched directly — the homepage's
  // getFeaturedProducts populating "Category" on a cold dev server — threw
  // MissingSchemaError. Registering every known schema here closes that gap.
  // Cheap (a handful of map lookups) and repeated on every call so models
  // defined after the first connect, e.g. across dev hot reloads, are caught.
  for (const [name, schema] of schemas) {
    if (!mongoose.models[name]) mongoose.model(name, schema);
  }

  if (global._mongooseConn) return global._mongooseConn.connection;

  if (!global._mongoosePromise) {
    global._mongoosePromise = mongoose
      .connect(mongodbUri(), {
        bufferCommands: false,
        // Mongoose defaults to 100 sockets per process — sized for one
        // long-lived server, not for many small instances each holding a
        // pool against Atlas's 500-connection ceiling on the free tier.
        maxPoolSize: 10,
        minPoolSize: 1,
        // Fail fast to error.tsx instead of hanging for the default 30s.
        serverSelectionTimeoutMS: 5000,
      })
      .catch((error) => {
        // Never cache a failed attempt, or every later caller would replay it.
        global._mongoosePromise = null;
        throw error;
      });
  }

  global._mongooseConn = await global._mongoosePromise;
  return global._mongooseConn.connection;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Connects (or reuses the connection) for the current context and returns it.
 * Call before touching any model; `.startSession()` on the result starts a
 * transaction session on the right connection.
 */
export async function connectDB(): Promise<Connection> {
  const scope = scopeStorage.getStore();
  return scope ? connectScoped(scope) : connectGlobal();
}

function currentConnection(what: string): Connection {
  const scope = scopeStorage.getStore();
  if (!scope) return mongoose.connection;
  if (!scope.connection) {
    throw new Error(
      `${what} was used before connectDB() in this request. Await connectDB() first.`,
    );
  }
  return scope.connection;
}

/**
 * The raw MongoDB client behind the current connection (what Better Auth and
 * lib/users.ts talk to). Requires `await connectDB()` earlier in the request.
 *
 * Returned as `unknown` because mongoose pins its own nested `mongodb` driver,
 * nominally distinct at the type level from the top-level one — callers cast
 * once to the type they need.
 */
export function currentClient(): unknown {
  const client = currentConnection("The MongoDB client").getClient();
  if (!client)
    throw new Error("MongoDB is not connected. Await connectDB() first.");
  return client;
}

/**
 * Defines a model that follows the current connection: the request's own on
 * Workers, the global one on Node. Exported in place of `mongoose.model(...)`
 * so every `Product.find(...)` / `new Order(...)` call site stays unchanged.
 */
export function defineModel<T>(name: string, schema: Schema<T>): Model<T> {
  schemas.set(name, schema as unknown as Schema);

  const resolve = (): Model<T> => {
    const scope = scopeStorage.getStore();
    if (!scope) {
      // The hot-reload guard: re-registering an existing name throws.
      return (
        (mongoose.models[name] as Model<T> | undefined) ??
        mongoose.model<T>(name, schema)
      );
    }
    const connection = currentConnection(`Model ${name}`);
    return (
      (connection.models[name] as Model<T> | undefined) ??
      connection.model<T>(name, schema)
    );
  };

  // A function target so `new Model(...)` can be trapped.
  return new Proxy(function () {} as unknown as Model<T>, {
    get(_target, property) {
      const model = resolve();
      const value = Reflect.get(model, property, model);
      return typeof value === "function" ? value.bind(model) : value;
    },
    construct(_target, args) {
      return Reflect.construct(resolve(), args);
    },
  });
}
