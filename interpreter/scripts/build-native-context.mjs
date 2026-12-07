// Bundle the same private engine used by the web client into the offline iOS package.
import { build } from "esbuild";
await build({
  entryPoints: ["src/lib/privateContext.ts"],
  outfile: "TandemPrivate.swiftpm/Resources/context.cjs",
  bundle: true, format: "iife", globalName: "TandemContext",
  target: "safari18", minify: true,
  footer: { js: "if (typeof module !== 'undefined') module.exports = TandemContext;" },
  banner: { js: "var performance = { now: Date.now };" },
});
