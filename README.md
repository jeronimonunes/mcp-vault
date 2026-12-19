# mcp-vault

Keeps MCP server credentials in the **operating system's native secret store** and hands them only to the server process that needs them.
No password ends up in an AI client's config file (`~/.claude.json`, `~/.copilot/mcp-config.json`, `~/.codex/config.toml`), in a `.env` file, or in a system-wide environment variable.

It works with any MCP client that can launch a stdio server: Claude Code, GitHub Copilot, OpenAI Codex, and others.

## Where secrets are stored

mcp-vault uses [`@napi-rs/keyring`](https://www.npmjs.com/package/@napi-rs/keyring), which talks to the native store on each platform:

| Platform | Secret store |
|---|---|
| Windows | Credential Manager (encrypted with DPAPI, bound to your login) |
| macOS | Keychain |
| Linux | Secret Service (GNOME Keyring, KWallet) |

Every entry uses:

- **Service:** `mcp-servers`
- **Account** (the name of each secret): `<server>/<VARIABLE>`, e.g. `my-database/DB_PASSWORD`

On Linux, a Secret Service daemon must be running. Headless servers usually don't have one, and the keyring calls will fail there.

## Install

Run this on each machine. The native binary is platform-specific, so don't copy `node_modules` between operating systems:

```
npm install --prefix <path-to>/mcp-vault
```

Secrets are per machine as well: register them again on every computer.

## Managing secrets

Run these from this folder:

| Action | Command |
|---|---|
| List (names only, never values) | `node list-secrets.js` |
| Show a value | `node get-secret.js <account>` |
| Create or update | `node set-secret.js <account>` |
| Delete | `node set-secret.js <account> --delete` |

`get-secret.js` prints the value on stdout without a trailing newline, so it can be piped or copied to the clipboard instead of shown on screen:

```
node get-secret.js firebird/FB_PASSWORD | Set-Clipboard     # Windows (PowerShell)
node get-secret.js firebird/FB_PASSWORD | pbcopy            # macOS
node get-secret.js firebird/FB_PASSWORD | xclip -sel clip   # Linux
```

`set-secret.js` prompts for the value without echoing it. In scripts, the value can also come from stdin:

```
cat token.txt | node set-secret.js my-server/API_TOKEN
```

To update a secret, run `set-secret.js` again with the same account; the value is replaced.
MCP servers read their secrets at startup, so start a new AI session after changing one.

You can also browse the entries in the OS tools: *Credential Manager → Windows Credentials* on Windows, *Keychain Access* on macOS, *Seahorse* or KWalletManager on Linux. Look for `mcp-servers`.

## Launching an MCP server with secrets (stdio)

`index.js` reads the secrets, puts each one in an environment variable of **the child process only**, and starts the real server:

```
node index.js VAR=account [VAR2=account2 ...] -- command [args...]
```

Values that aren't secrets (host, port, database name) stay in the client's `env` config as usual.

When the command is `node`, the wrapper reuses its own Node executable. The wrapper doesn't use a shell, so on **Windows** `npx` and `npm` must be passed as `cmd /c npx ...`. On macOS and Linux, call `npx` directly.

### Example: adding a new server

1. Register its secrets:

   ```
   node set-secret.js my-server/DB_USER
   node set-secret.js my-server/DB_PASSWORD
   ```

2. Register the server in each client, as shown below. Paths are absolute; escape `\` as `\\` inside JSON strings on Windows.

#### Claude Code

Use the CLI. It writes to `~/.claude.json`, which Claude rewrites while running, so don't edit that file by hand.

```
claude mcp add-json --scope user my-server '{"type":"stdio","command":"node","args":["/path/to/mcp-vault/index.js","DB_USER=my-server/DB_USER","DB_PASSWORD=my-server/DB_PASSWORD","--","node","/path/to/server/index.js"],"env":{"DB_HOST":"localhost"}}'
```

Check with `claude mcp list`.

#### GitHub Copilot

Add an entry to `mcpServers` in `~/.copilot/mcp-config.json`:

```json
"my-server": {
  "type": "stdio",
  "command": "node",
  "args": [
    "/path/to/mcp-vault/index.js",
    "DB_USER=my-server/DB_USER",
    "DB_PASSWORD=my-server/DB_PASSWORD",
    "--",
    "node", "/path/to/server/index.js"
  ],
  "env": { "DB_HOST": "localhost" }
}
```

#### OpenAI Codex

Use the CLI. It writes to `~/.codex/config.toml`:

```
codex mcp add my-server --env DB_HOST=localhost -- node /path/to/mcp-vault/index.js DB_USER=my-server/DB_USER DB_PASSWORD=my-server/DB_PASSWORD -- node /path/to/server/index.js
```

The first `--` ends Codex's own options; the second one belongs to mcp-vault. The resulting entry is:

```toml
[mcp_servers.my-server]
command = "node"
args = ["/path/to/mcp-vault/index.js", "DB_USER=my-server/DB_USER", "DB_PASSWORD=my-server/DB_PASSWORD", "--", "node", "/path/to/server/index.js"]

[mcp_servers.my-server.env]
DB_HOST = "localhost"
```

Check with `codex mcp list`.

Codex launches MCP servers with a reduced environment: only a few system variables plus the server's `env` table. mcp-vault doesn't need anything else, because it reads secrets from the OS store, not from the environment.

**PowerShell** removes the first unquoted `--` when the command is a script, and that includes the `codex.ps1` shim that npm installs. Codex then gets only one `--` and puts mcp-vault's arguments in the wrong place. Quote both separators so PowerShell passes them through unchanged:

```powershell
codex mcp add my-server --env DB_HOST=localhost '--' node /path/to/mcp-vault/index.js DB_USER=my-server/DB_USER DB_PASSWORD=my-server/DB_PASSWORD '--' node /path/to/server/index.js
```

You can also run the command from another shell (cmd, Git Bash), or from a script such as Node's `execFileSync`.

## Remote (HTTP) MCP servers

The clients differ in how they can send a secret header:

| Client | How to keep the token out of config files |
|---|---|
| Claude Code | `headersHelper`: a command that prints the headers as JSON on each connection. Write it with `secrets.js`. Claude kills it after 10 seconds, so keep it fast. |
| GitHub Copilot | Static `headers` only. Use a stdio → HTTP bridge that adds the header. |
| OpenAI Codex | The Bearer token can only come from an environment variable (`bearer_token_env_var`). Use a stdio → HTTP bridge. |

A stdio → HTTP bridge works for all three clients. [sonarqube-mcp-hub](https://github.com/jeronimonunes/sonarqube-mcp-hub) has one in `stdio-bridge.js`: it reads the token from the keyring, adds the `Authorization` header, and also starts the server's container on demand.

## Limits

The OS store protects secrets against backups, copied config files, and other users of the machine.
It does not protect against a program running as your own user: any process of yours can ask the store for them.

## Related projects

- [sonarqube-mcp-hub](https://github.com/jeronimonunes/sonarqube-mcp-hub): one shared SonarQube MCP container for every agent. It stores its token under the same convention, so `list-secrets.js`, `get-secret.js` and `set-secret.js` manage it too, but it doesn't need mcp-vault.
- [firebird-mcp-server](https://github.com/jeronimonunes/firebird-mcp-server) and [mysql-mcp-server](https://github.com/jeronimonunes/mysql-mcp-server): MCP servers that work well behind mcp-vault.

## License

[MIT](LICENSE)
