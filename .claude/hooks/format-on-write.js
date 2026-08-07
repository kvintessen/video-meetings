#!/usr/bin/env node
/**
 * PostToolUse hook (Write|Edit): auto-format the file that was just written.
 *
 * Reads the hook JSON payload from stdin, extracts the file path, and runs the
 * repo's local Prettier (node_modules/prettier) against it with --ignore-unknown
 * so files Prettier doesn't understand are silently skipped.
 *
 * Never fails the tool call: any error here is logged to stderr and swallowed.
 */

const path = require("path");
const { spawnSync } = require("child_process");

function readStdin() {
  try {
    const fs = require("fs");
    return fs.readFileSync(0, "utf8");
  } catch {
    return "";
  }
}

function main() {
  const raw = readStdin();
  if (!raw) return;

  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    return;
  }

  const filePath =
    (payload.tool_response && payload.tool_response.filePath) ||
    (payload.tool_input && payload.tool_input.file_path) ||
    (payload.tool_input && payload.tool_input.notebook_path);

  if (!filePath) return;

  const projectRoot = path.resolve(__dirname, "..", "..");
  const prettierCli = path.join(
    projectRoot,
    "node_modules",
    "prettier",
    "bin",
    "prettier.cjs",
  );

  const result = spawnSync(
    process.execPath,
    [prettierCli, "--ignore-unknown", "--write", filePath],
    { cwd: projectRoot, stdio: "ignore" },
  );

  if (result.error) {
    process.stderr.write(`format-on-write hook: ${result.error.message}\n`);
  }
}

main();
