#!/usr/bin/env node
// Prints account names only, never values.
import { listSecretAccounts, SERVICE } from "./secrets.js";

const accounts = listSecretAccounts();
if (accounts.length === 0) {
  console.log(`No secrets in ${SERVICE}.`);
} else {
  for (const account of accounts) console.log(account);
}
