#!/usr/bin/env node
// Usage: see README.md.
import { setSecret, deleteSecret, SERVICE } from "./secrets.js";

const [account, flag] = process.argv.slice(2);
if (!account) {
  console.error("usage: node set-secret.js <account> [--delete]");
  process.exit(2);
}

if (flag === "--delete") {
  console.error(deleteSecret(account) ? `Deleted: ${SERVICE}/${account}` : `Did not exist: ${SERVICE}/${account}`);
  process.exit(0);
}

const value = process.stdin.isTTY ? await promptWithoutEcho(`Value for ${account}: `) : await readAllStdin();
if (!value) {
  console.error("Empty value, nothing was stored.");
  process.exit(1);
}
setSecret(account, value);
console.error(`Stored: ${SERVICE}/${account}`);

async function readAllStdin() {
  let data = "";
  for await (const chunk of process.stdin) data += chunk;
  return data.replace(/\r?\n$/, "");
}

function promptWithoutEcho(question) {
  return new Promise((resolve) => {
    process.stderr.write(question);
    const stdin = process.stdin;
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    let value = "";
    const onKey = (key) => {
      if (key === "\r" || key === "\n") {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.off("data", onKey);
        process.stderr.write("\n");
        resolve(value);
      } else if (key === "\u0003") {
        process.exit(130);
      } else if (key === "\u0008" || key === "\u007f") {
        value = value.slice(0, -1);
      } else {
        value += key;
      }
    };
    stdin.on("data", onKey);
  });
}
