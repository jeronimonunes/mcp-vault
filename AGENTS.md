# AGENTS.md

This file provides guidance to AI coding agents when working with code in this repository.

A wrapper that launches stdio MCP servers with secrets read from the OS secret store (Windows Credential Manager,
macOS Keychain, Linux Secret Service) and injected only into the child process environment. Usage is in README.md.

## Commands

Plain Node.js ES modules: no build, no tests, no linter.

```bash
npm install                                   # per machine: @napi-rs/keyring ships a native binary
node index.js VAR=account ... -- command args # launch a server with secrets
node list-secrets.js | get-secret.js <account> | set-secret.js <account> [--delete]
```

Published to npm as `@jeronimonunes/mcp-vault`. The `bin` entries expose `index.js`, `set-secret.js`, `get-secret.js`
and `list-secrets.js` as `mcp-vault`, `mcp-vault-set`, `mcp-vault-get` and `mcp-vault-list`; a new script must be
added to both `bin` and `files` in package.json. Check the package contents with `npm pack --dry-run`.

## Architecture

- `secrets.js` is the only module that talks to `@napi-rs/keyring`. Every entry uses service `mcp-servers` and
  account `<server>/<VARIABLE>`. sonarqube-mcp-hub reads its token under the same convention, so don't change it.
- `index.js` parses `VAR=account` pairs up to `--`, fails if any secret is missing, and spawns the rest of the command
  with those variables added to its environment.
  - **stdout belongs to the child's MCP channel.** The wrapper writes only to stderr and passes stdio through.
  - No shell is used: on Windows `npx`/`npm` must be launched as `cmd /c npx ...`. A `node` command is replaced by
    the wrapper's own `process.execPath`.
  - The child's exit code is propagated, and SIGINT/SIGTERM/SIGBREAK are forwarded to it.
- `list-secrets.js` prints account names only, never values. `get-secret.js` prints the value without a trailing
  newline so it can be piped. `set-secret.js` reads the value without echo from a TTY, or from stdin in scripts.

## Conventions

- Everything is in English: README, code, comments and messages.
- Secrets never go to files, logs or stdout, except through `get-secret.js` when asked explicitly.
