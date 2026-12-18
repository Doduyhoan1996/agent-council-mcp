# Installation and MCP connection

[Tiếng Việt](../vi/guides/installation.md) | **English** · [Documentation](../README.en.md)

Both methods run the daemon on your machine and connect the MCP client over `stdio`. Do not register the daemon's internal HTTP port as an MCP endpoint.

| Installation method | Use it when |
| --- | --- |
| [Manual Setup](#manual-setup) | You want a local clone for reading or editing the source, or a fixed path for the client. |
| [`npx` from GitHub](#npx-from-github) | You want to run from GitHub source without cloning manually or installing a global CLI. |

## Requirements

- Node.js **20 or later**, npm, and Git. `npx` comes with npm. These commands must be on your terminal's `PATH`; if your MCP client uses a different environment, you may need an absolute executable path in `command`.
- Access to the GitHub repository and to dependencies through npm. To run tasks, use an OpenAI Chat Completions-compatible endpoint and a model that supports tool calling. You do not need a model endpoint to run `init` or list the MCP tools.
- `better-sqlite3` is a native dependency. If no prebuilt binary is available for your Node.js version and OS, installation needs Python and the appropriate C/C++ toolchain for your platform.

## Manual Setup

Clone the repository and run the following from the root of the clone:

```bash
git clone https://github.com/Doduyhoan1996/agent-council-mcp.git
cd agent-council-mcp
npm ci --include=dev
node dist/index.js init
```

`npm ci` runs the `prepare` script to build `dist/`. Run `npm run build` again after you edit TypeScript. `init` creates `~/.agent-council/agents.json` if missing, does not overwrite existing settings, and does not start a model endpoint.

Add a `stdio` server to your MCP client configuration. This example uses `mcpServers`; the file location and wrapper depend on the client. Replace the example path with the absolute path to `dist/index.js` in your clone:

```json
{
  "mcpServers": {
    "agent-council": {
      "command": "node",
      "args": ["/absolute/path/to/agent-council-mcp/dist/index.js", "connect"]
    }
  }
}
```

If you want a global `agent-council-mcp` command, run `npm link` from the clone. When the client can find it on `PATH`, use `"command": "agent-council-mcp"` and `"args": ["connect"]`.

## npx from GitHub

Run `init` in the terminal before adding the server to your client. This fetches source from GitHub and runs the CLI from the built package; it does not look up `agent-council-mcp` by name on the npm Registry. Project dependencies are still installed through npm.

```bash
npx --yes --package="git+https://github.com/Doduyhoan1996/agent-council-mcp.git#master" -- agent-council-mcp init
```

`#master` must point to a revision that contains the `prepare` script. You can replace it with a tag or commit SHA that contains this support; use a full SHA if you want later runs to use the exact reviewed revision. `--yes` lets `npx` install without prompting, so only use it with a repository and ref you trust. The first run may take longer while npm downloads dependencies and builds the CLI.

Use the **same ref** in your `stdio` MCP configuration:

```json
{
  "mcpServers": {
    "agent-council": {
      "command": "npx",
      "args": [
        "--yes",
        "--package=git+https://github.com/Doduyhoan1996/agent-council-mcp.git#master",
        "--",
        "agent-council-mcp",
        "connect"
      ]
    }
  }
}
```

If the repository requires authentication, configure Git authentication through your machine's credential mechanism for the account that runs the client. Do not put tokens in URLs or MCP configuration files.

## Configure and verify

1. Follow the [configuration guide](configuration.md) to choose an endpoint, model, and specialist.
2. Reload the MCP settings or restart your client. `connect` starts the daemon if needed or reuses the daemon already running on the configured port.
3. Check that your client sees eight `council_*` tools. Follow the [first-session tutorial](usage.md) to create a session and read the first report.

Both installation methods share `~/.agent-council/` and do not create separate daemons if they use the same port. After updating your clone or changing the GitHub ref, a running daemon may still use the older code. Wait for tasks to finish and stop the older daemon you started before reconnecting; do not delete the configuration directory to upgrade.

## Troubleshooting

- **`node` or `npx` not found:** Check versions with `node --version` and `npm --version`. If it fails only in the client, check the client's `PATH` or use an absolute path in `command`. If your client cannot launch `npx`, use the Manual Setup configuration with `node`.
- **`dist/index.js` or the CLI is missing:** For Manual Setup, run `npm ci --include=dev` and inspect the build step. For `npx`, check that the GitHub ref includes `prepare` and that npm is not configured to disable lifecycle scripts. If the error mentions `better-sqlite3`, look at the native dependency installation message above the build error.
- **`npx` cannot fetch the source:** Run the `init` command in the terminal to see the Git or npm error. Check repository access, the ref, and connectivity to the dependency registry. Do not substitute `npx agent-council-mcp`, which looks up the package by name on the npm Registry.
