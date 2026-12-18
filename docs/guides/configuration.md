# Configure Agent Council

[Tiếng Việt](../vi/guides/configuration.md) | **English** · [Documentation](../README.en.md)

Manual Setup and npx from GitHub use the same configuration. Run `init` using the command for your method in the [installation guide](installation.md), then configure one specialist before connecting your MCP client.

## 1. Configure a specialist globally

`init` creates `~/.agent-council/agents.json` if it does not exist and leaves existing configuration untouched. The starter `architect` specialist points to a local Ollama example. You can leave it unchanged if that endpoint is already running and the configured model is available. `init` does not install or start a model endpoint.

Otherwise, find the entry with `"id": "architect"` in `~/.agent-council/agents.json`. Replace only its `provider` object with the one below, **substituting your actual model ID** for `MODEL_ID`. Keep the surrounding specialist fields, including `sandbox` and `systemPrompt`.

```json
{
  "protocol": "openai-compatible",
  "baseUrl": "${COUNCIL_ARCHITECT_BASE_URL}",
  "apiKey": "${COUNCIL_ARCHITECT_KEY}",
  "model": "MODEL_ID"
}
```

Create the optional file `~/.agent-council/.env` and set the endpoint and, if required, its key. The values below are placeholders, not a working endpoint or credential.

```dotenv
COUNCIL_ARCHITECT_BASE_URL=https://llm.example.invalid/v1
COUNCIL_ARCHITECT_KEY=REPLACE_WITH_YOUR_KEY
```

- Use the endpoint's **base URL** (often ending in `/v1`), not the full `/chat/completions` request URL. Both the endpoint and the selected model must support **OpenAI-compatible Chat Completions with function tool calling**; text-only compatibility is not enough because the worker sends tool definitions with its requests.
- Set `COUNCIL_ARCHITECT_KEY` if your endpoint requires authentication. For an endpoint that does not require a key, you can leave it unset: the worker supplies the placeholder `ollama` when the resolved `apiKey` is empty. Keep real credentials out of `agents.json`, MCP arguments, and version control. Restrict access to `.env` to your account.
- You can also set these variables in the environment that starts the MCP client. The global `.env` wins over same-named process variables. Substitution of `${VAR_NAME}` only applies to `provider.baseUrl` and `provider.apiKey`; an unset variable resolves to an empty string. There is no project `.env` loading.

## 2. Override settings for one workspace (optional)

Create `<projectRoot>/.agent-council/agents.json` to change settings only for that workspace. This example disables desktop notifications and narrows the `architect` specialist's direct reads to Markdown files without changing its model or endpoint:

```json
{
  "hubSettings": {
    "enableDesktopNotification": false
  },
  "specialists": [
    {
      "id": "architect",
      "sandbox": {
        "allowedExtensions": [".md"]
      }
    }
  ]
}
```

- `hubSettings` merge by key: project values take precedence over global values and built-in defaults. Set `daemonPort` in the **global** file: the proxy and daemon choose their port without loading a workspace override.
- Specialists merge by `id`. For matching IDs, `provider` and `sandbox` also merge by key; arrays such as `allowedExtensions` and `globalBlockedPaths` **replace** rather than extend the old array. A new specialist ID needs its own required fields. Use `"enabled": false` to disable an inherited specialist for the workspace.
- These are application-level read rules, not an operating-system sandbox. Only use trusted workspaces and an approved endpoint: briefs, selected files, and worker tool results may be sent to it. See the [sandbox scope and limitations](../03-SANDBOX-WORKER-AND-ORCHESTRATOR-PROMPT.md).

## 3. Verify and troubleshoot

After configuring the `stdio` connection from the [installation guide](installation.md), use `council_list_specialists` with your absolute `projectRoot`. Confirm that the returned ID, model, and `allowedExtensions` match your intent. This verifies configuration resolution, **not** endpoint availability or authentication. Run the [usage walkthrough](usage.md) to verify a model request and find its report.

| Symptom | What to check |
| --- | --- |
| Configuration fails to load or reports an invalid URL | Check JSON syntax and the resolved `baseUrl`. If using a variable, confirm its spelling and check whether the global `.env` overrides it. Check both global and project JSON, and make sure `model` is nonempty. |
| The specialist is missing or uses the wrong model | Check that the selected workspace is correct, the override uses the same `id`, and `enabled` is not `false`. |
| `council_poll_tasks` reports an authentication error, a missing model, or unsupported tools | Check `errorMessage`, the endpoint's base URL and credentials, and that this exact model supports function tool calling there. If you changed a variable in the launch environment rather than in the global `.env`, reconnect the client and restart any existing daemon once active work is done; it may still have the old environment. |
| A custom port does not take effect | Set it in the global file and reconnect the MCP client so the proxy reads the new port. Ensure the port is free unless Agent Council is already listening on it. |

See the [configuration and storage specification](../01-CONFIG-AND-STORAGE-SPEC.md) for the full schema, merge rules, and local storage layout.
