#!/usr/bin/env node
// Usage: node index.js VAR=account [VAR2=account2 ...] -- command [args...]
// Wrapper output goes to stderr: stdout is the MCP channel.
import { spawn } from "node:child_process";
import { getSecret } from "./secrets.js";

const argv = process.argv.slice(2);
const separatorIndex = argv.indexOf("--");
if (separatorIndex < 0 || separatorIndex === argv.length - 1) {
  console.error("mcp-vault: usage: index.js VAR=account ... -- command [args...]");
  process.exit(2);
}

const childEnv = { ...process.env };
for (const mapping of argv.slice(0, separatorIndex)) {
  const equalsIndex = mapping.indexOf("=");
  if (equalsIndex <= 0) {
    console.error(`mcp-vault: invalid mapping "${mapping}" (expected VAR=account)`);
    process.exit(2);
  }
  const variableName = mapping.slice(0, equalsIndex);
  const account = mapping.slice(equalsIndex + 1);
  const value = getSecret(account);
  if (value == null) {
    console.error(`mcp-vault: secret "${account}" not found. Store it with: node set-secret.js ${account}`);
    process.exit(1);
  }
  childEnv[variableName] = value;
}

let [command, ...commandArgs] = argv.slice(separatorIndex + 1);
if (command === "node") command = process.execPath;

// No shell: on Windows, npx/npm must be passed as "cmd /c npx ...".
const child = spawn(command, commandArgs, { stdio: "inherit", env: childEnv, windowsHide: true });

child.on("error", (err) => {
  console.error(`mcp-vault: failed to start "${command}": ${err.message}`);
  process.exit(1);
});
child.on("exit", (code, signal) => {
  process.exit(code ?? (signal ? 1 : 0));
});

for (const signal of ["SIGINT", "SIGTERM", "SIGBREAK"]) {
  process.on(signal, () => child.kill(signal));
}
