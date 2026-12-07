// Bundle the same private engine used by the web client into the offline iOS package.
import { build } from "esbuild";
await build({
  entryPoints: ["src/lib/privateContext.ts"],
  outfile: "TandemPrivate.swiftpm/Resources/context.js",
  bundle: true, format: "iife", globalName: "TandemContext",
  target: "safari18", minify: true,
  banner: { js: "var performance = { now: Date.now };" },
});
