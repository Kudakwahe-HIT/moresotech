import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";

const root = resolve(import.meta.dirname, "..");
const nativeRequire = createRequire(resolve(root, "package.json"));

/** Compile the actual TypeScript modules in memory; do not duplicate production rules in tests. */
export function loader({ mocks = {}, transforms = {} } = {}) {
  const cache = new Map();
  function load(name, parent = root) {
    if (Object.hasOwn(mocks, name)) return mocks[name];
    if (name === "server-only") return {};
    if (!name.startsWith(".") && !name.startsWith("@/")) return nativeRequire(name);
    const file = resolve(name.startsWith("@/") ? resolve(root, "src") : parent, name.startsWith("@/") ? name.slice(2) : name) + ".ts";
    if (cache.has(file)) return cache.get(file).exports;
    const compiled = { exports: {} };
    cache.set(file, compiled);
    let source = readFileSync(file, "utf8");
    if (transforms[file]) source = transforms[file](source);
    const output = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText;
    new vm.Script(`(function(require, module, exports) {${output}\n})`, { filename: file }).runInThisContext()((child) => load(child, dirname(file)), compiled, compiled.exports);
    return compiled.exports;
  }
  return (name) => load(name);
}

export { root };
