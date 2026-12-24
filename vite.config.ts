import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import vinext from "vinext";
import { cloudflare } from "@cloudflare/vite-plugin";
import { kvDataAdapter } from "@vinext/cloudflare/cache/kv-data-adapter";
import { imagesOptimizer } from "@vinext/cloudflare/images/images-optimizer";

/**
 * The MongoDB driver's connection-string parser (mongodb-connection-string-url
 * → whatwg-url → tr46) does `require("punycode/")`. Every tr46 release does.
 * The trailing slash means "the userland package, not Node's builtin", and it
 * also stops the Cloudflare plugin recognising it as a Node builtin — so the
 * call is left as a raw `require`, which Workers don't have, and the Worker
 * crashes on start.
 *
 * Rewriting it to the bare name lets the plugin turn it into an import of
 * workerd's own `node:punycode` (provided by `nodejs_compat`). The same plugin
 * object runs in both the dependency optimizer (dev) and the build.
 */
const punycodeForWorkers = {
  name: "punycode-for-workers",
  transform(code: string, id: string) {
    if (!/[\\/]tr46[\\/]/.test(id) || !code.includes('"punycode/"')) return;
    return { code: code.replaceAll('"punycode/"', '"punycode"'), map: null };
  },
};

/**
 * bson (the MongoDB driver's data format) seeds ObjectId generation with
 * `crypto.getRandomValues` in a static initializer, i.e. while the module is
 * first loaded. Workers forbid random values in global scope, so Cloudflare
 * rejects the upload outright (error 10021).
 *
 * The patch skips that seeding at load time and does it on the first
 * `ObjectId.generate()` instead — which only ever runs inside a request. Ids
 * keep the same uniqueness guarantees: a random 5-byte process value plus a
 * random starting counter, created once per isolate.
 */
const BSON_EAGER_SEED = "this.resetState();";
const BSON_SEED_USE = "const PROCESS_UNIQUE = this.PROCESS_UNIQUE;";
const bsonLazySeed = {
  name: "bson-lazy-seed",
  transform(code: string, id: string) {
    if (!/[\\/]bson[\\/]lib[\\/]/.test(id) || !code.includes(BSON_SEED_USE)) {
      return;
    }
    if (!code.includes(BSON_EAGER_SEED)) {
      throw new Error(`bson-lazy-seed: bson changed shape in ${id}; re-check the patch`);
    }
    return {
      code: code
        .replace(BSON_EAGER_SEED, "")
        .replace(
          BSON_SEED_USE,
          `if (this.PROCESS_UNIQUE === null) this.resetState(); ${BSON_SEED_USE}`,
        ),
      map: null,
    };
  },
};

const serverEnvironment = {
  optimizeDeps: {
    rolldownOptions: { plugins: [punycodeForWorkers, bsonLazySeed] },
  },
};

export default defineConfig({
  environments: {
    rsc: serverEnvironment,
    ssr: serverEnvironment,
  },
  plugins: [
    punycodeForWorkers,
    bsonLazySeed,
    vinext({
      // KV only: rendered pages and "use cache" data both live in Workers KV.
      // Free-plan KV fails rather than bills past its daily limits, and with no
      // separate cached-response entrypoint every render runs inside the
      // per-request DB scope set up in worker/index.ts.
      // The adapter is wrapped so a refused KV write can't fail a Server Action
      // that has already done its work (worker/kv-cache-adapter.ts).
      cache: {
        data: {
          ...kvDataAdapter(),
          adapter: fileURLToPath(
            new URL("./worker/kv-cache-adapter.ts", import.meta.url),
          ),
        },
      },
      images: { optimizer: imagesOptimizer() },
    }),
    cloudflare({
      viteEnvironment: {
        name: "rsc",
        childEnvironments: ["ssr"],
      },
    }),
  ],
});
