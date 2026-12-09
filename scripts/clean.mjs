import { existsSync, readdirSync, rmSync, statSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(fileURLToPath(new URL("..", import.meta.url)));

const directories = ["node_modules", "dist", "coverage"];

const looseFiles = ["LICENSE.tmp", "agent-tools-audit-extract.txt"];

function removeDir(name) {
  const path = join(root, name);
  if (!existsSync(path)) {
    return false;
  }
  rmSync(path, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
  console.log(`removed directory: ${name}`);
  return true;
}

function removeFile(name) {
  const path = join(root, name);
  if (!existsSync(path)) {
    return false;
  }
  unlinkSync(path);
  console.log(`removed file: ${name}`);
  return true;
}

function removeRootLogs() {
  let count = 0;
  for (const entry of readdirSync(root)) {
    if (!entry.endsWith(".log")) {
      continue;
    }
    const path = join(root, entry);
    if (statSync(path).isFile()) {
      unlinkSync(path);
      console.log(`removed file: ${entry}`);
      count += 1;
    }
  }
  return count;
}

let removed = 0;
for (const dir of directories) {
  if (removeDir(dir)) {
    removed += 1;
  }
}
for (const file of looseFiles) {
  if (removeFile(file)) {
    removed += 1;
  }
}
removed += removeRootLogs();

if (removed === 0) {
  console.log("clean: nothing to remove");
} else {
  console.log(`clean: done (${removed} target(s))`);
}