import { readdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const testDir = resolve(root, "test");
const files = readdirSync(testDir)
  .filter((name) => name.endsWith(".test.mjs"))
  .sort()
  .map((name) => resolve(testDir, name));
if (!files.length) {
  console.error("No test files found in test/");
  process.exit(1);
}
console.log(`Running ${files.length} test files with Node's built-in test runner…`);
const result = spawnSync(process.execPath, ["--test", ...files], {
  cwd: root,
  stdio: "inherit",
  env: { ...process.env, WEVORA_NO_COLOR: "1" },
});
process.exit(result.status ?? 1);
