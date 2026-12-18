# agent-council-mcp

[Tiếng Việt](README.md) | **English** · [Documentation](docs/README.en.md)

`agent-council-mcp` is a local AI orchestration hub built on the Model Context Protocol (MCP). An orchestrator delegates analysis or review to specialists running asynchronously, reads their reports, requests revisions, and synthesizes a proposal for human review. The daemon stores state in SQLite and writes Markdown reports to the workspace.

> Use trusted workspaces only. The brief, selected file contents, and results from worker read tools may be sent to your configured model endpoint. The worker toolkit is read-only, not an OS-level sandbox; the daemon still writes local reports and may update an existing `.gitignore`. See [sandbox scope and limitations](docs/03-SANDBOX-WORKER-AND-ORCHESTRATOR-PROMPT.md).

## Quickstart

You need **Node.js 20 or later**, npm, and Git. To run tasks, use an OpenAI Chat Completions-compatible endpoint and a model that supports tool calling.

### Manual Setup

Run from the root of your clone. `npm ci` builds `dist/` via the `prepare` script:

```bash
npm ci --include=dev
node dist/index.js init
```

### npx from GitHub

No manual clone or global CLI install is needed. This fetches source from GitHub, not a package by name from the npm Registry:

```bash
npx --yes --package="git+https://github.com/Doduyhoan1996/agent-council-mcp.git#master" -- agent-council-mcp init
```

Use a branch, tag, or SHA that contains the `prepare` script. Use a full commit SHA to pin the source revision. Only run source from a repository and ref you trust.

### Configure and run your first task

1. `init` creates `~/.agent-council/agents.json` if missing. Follow the [configuration guide](docs/guides/configuration.md) to choose an endpoint, model, and specialist.
2. Use the [`stdio` MCP configuration](docs/guides/installation.md) for your installation method, then reload your client settings. The proxy starts or reuses the local daemon.
3. Follow the [first-session tutorial](docs/guides/usage.md) to dispatch a small task and read its report. Reports are under `<projectRoot>/.agent-council/runs/<sessionId>/`.

## CLI commands

| Command | Description |
| --- | --- |
| `agent-council-mcp init` | Create the global directory and sample config if missing. |
| `agent-council-mcp connect` | Run the MCP proxy over `stdio`; this is the default mode. |
| `agent-council-mcp daemon` | Run the local HTTP daemon directly. |

The table uses the CLI name. See the [installation guide](docs/guides/installation.md) for how to invoke it from a clone, through `npm link`, or through `npx`.

## Documentation

- [Vietnamese documentation index](docs/README.md)
- [English documentation index](docs/README.en.md)

## For contributors

After cloning, you can enable the repository's local `pre-push` hook:

```bash
git config --local core.hooksPath .githooks
```

The hook checks paths in commits being pushed against the root `.gitignore`, including files that were force-added or deleted in a later commit. If it blocks a push, remove the file from the relevant commits, not just the working tree. The hook does not scan file contents for secrets; use dummy values in sample configuration files.
