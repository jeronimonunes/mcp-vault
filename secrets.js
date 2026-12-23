import { Entry, findCredentials } from "@napi-rs/keyring";

export const SERVICE = "mcp-servers";

export function getSecret(account) {
  return new Entry(SERVICE, account).getPassword() ?? null;
}

export function setSecret(account, value) {
  new Entry(SERVICE, account).setPassword(value);
}

export function deleteSecret(account) {
  return new Entry(SERVICE, account).deletePassword();
}

export function listSecretAccounts() {
  return findCredentials(SERVICE)
    .map((credential) => credential.account)
    .sort(String.localeCompare);
}
