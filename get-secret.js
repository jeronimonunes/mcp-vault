#!/usr/bin/env node
// Prints a secret's value on stdout, without a trailing newline, so it can be piped or copied.
import { getSecret, SERVICE } from "./secrets.js";

const [account] = process.argv.slice(2);
if (!account) {
  console.error("usage: node get-secret.js <account>");
  process.exit(2);
}

const value = getSecret(account);
if (value == null) {
  console.error(`Not found: ${SERVICE}/${account}`);
  process.exit(1);
}
process.stdout.write(value);
