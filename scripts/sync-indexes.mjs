/**
 * Builds every index the Mongoose models declare, once.
 *
 *   npm run db:sync-indexes
 *
 * The per-request connections the Worker opens (lib/db.ts) run with
 * `autoIndex: false` / `autoCreate: false`, so nothing in production creates
 * indexes any more. Run this whenever a schema gains or changes an index, and
 * once against production before (or with) the deploy that turned autoIndex
 * off. Running it again is harmless: createIndex on an index that already
 * exists with the same options is a no-op.
 *
 * Deliberately `createIndexes()`, not `syncIndexes()`. syncIndexes also drops
 * any index the schema no longer declares and rebuilds any whose options
 * differ — the TTL on carts, the leftover `sku_1` — and the notes in
 * models/Cart.ts, models/Order.ts and models/Product.ts call for those to be
 * handled by hand (collMod / dropIndex), not by a script. This does exactly
 * what Mongoose's autoIndex used to do on startup, and nothing more.
 *
 * Reads MONGODB_URI from the environment, falling back to .env.local. Local
 * development shares the production database, so with the usual .env.local
 * this *is* the production run.
 *
 * Plain Node, no extra tooling: Node 22.18+ strips TypeScript types itself, and
 * the small resolve hook below teaches it the repo's `@/` alias and the
 * extensionless imports TypeScript allows.
 */
import { existsSync } from "node:fs";
import { register } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = new URL("../", import.meta.url);

if (!process.env.MONGODB_URI) {
  const envFile = fileURLToPath(new URL(".env.local", root));
  if (existsSync(envFile)) process.loadEnvFile(envFile);
}
if (!process.env.MONGODB_URI) {
  console.error("MONGODB_URI is not set (environment or .env.local).");
  process.exit(1);
}

const resolveHook = `
const ROOT = ${JSON.stringify(root.href)};
const HAS_EXT = /\\.[cm]?[jt]sx?$/;
export async function resolve(specifier, context, next) {
  let target = specifier.startsWith("@/")
    ? new URL(specifier.slice(2), ROOT).href
    : specifier;
  const local = target.startsWith("file:") || target.startsWith(".");
  if (local && !HAS_EXT.test(target)) {
    for (const suffix of [".ts", ".tsx", "/index.ts"]) {
      try {
        return await next(target + suffix, context);
      } catch {}
    }
  }
  return next(target, context);
}
`;
register(`data:text/javascript,${encodeURIComponent(resolveHook)}`);

const { default: mongoose } = await import("mongoose");
const { connectDB } = await import(
  pathToFileURL(fileURLToPath(new URL("lib/db.ts", root))).href
);
// Importing the barrel registers every schema with lib/db.ts.
await import(
  pathToFileURL(fileURLToPath(new URL("models/index.ts", root))).href
);

let failed = false;
try {
  // No request scope here, so this is the global (Node) connection, which
  // registers every known schema on connect.
  await connectDB();

  for (const name of mongoose.modelNames()) {
    const model = mongoose.model(name);
    try {
      await model.createIndexes();
      const indexes = await model.listIndexes();
      console.log(
        `${name} (${model.collection.collectionName}): ${indexes
          .map((index) => index.name)
          .join(", ")}`,
      );
    } catch (error) {
      failed = true;
      console.error(`${name}: createIndexes failed:`, error.message);
    }
  }
} finally {
  await mongoose.disconnect();
}

process.exit(failed ? 1 : 0);
