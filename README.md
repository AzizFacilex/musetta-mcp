# Musetta MCP: let Claude run your ComfyUI

Musetta Studio is a desktop app that sits on top of your own ComfyUI. It serves an MCP endpoint on your machine, so
**Claude Desktop, Claude Code, Cursor or any MCP client** can work in your studio: import a Civitai workflow, find
what it is missing, install the node packs and models (each install waits for your approval), edit the graph node by
node, run it on your GPU and compare the renders.

![A Civitai workflow with missing nodes, fixed by Claude over Musetta's MCP and rendered on a home GPU](https://musetta.ai/video/promo-clip-fix-loop.jpg)

▶ Watch it fix a real Civitai workflow: https://musetta.ai/mcp

> This repository holds the stdio bridge, the documentation and the listing metadata. The server itself runs inside
> the Musetta Studio desktop app (macOS, Windows, Linux). It needs the app running and a per-app key.
> **7-day free trial, no card:** https://musetta.ai/download

## What Claude can do with it

| Kit | Tools |
|---|---|
| Workflows | `import_workflow`, `check_setup`, `fix_setup`, `fix_workflow`, `read_workflow`, `edit_graph`, `add_node`, `replace_node`, `rewire`, `find_substitute`, `create_workflow`, `duplicate_workflow`, `find_workflows`, `run_workflow`, `compare_runs`, `export_workflow`, `estimate_workflow_cost` |
| Models and nodes | `search_node_registry`, `search_civitai`, `civitai_model`, `download_model`, `search_civitai_loras`, `download_lora`, `search_hf_models`, `download_hf_file`, `list_models`, `add_model_folder` |
| Pictures and video | `generate_image`, `edit_image`, `upscale_image`, `change_pose`, `enhance_image`, `make_video` |
| Characters and training | `create_character`, `add_character_photos`, `create_dataset`, `auto_caption`, `start_training` |
| Machines | `list_machines`, `start_machine`, `rent_machine`, `connect_engine`, `free_vram` |
| Posts | `write_caption`, `plan_post`, `list_plan`, `export_post` |
| Studio | `studio_overview`, `await_approval`, `list_approvals`, `credits`, `spend` |

Example prompts:

- *"Import this Civitai workflow, find what my ComfyUI is missing, install it and render one picture."*
- *"Build me a portrait workflow on Krea 2 with a face fix and a 4x upscale, then compare two seeds."*
- *"Turn that workflow into a simple form with a prompt and three dials."*

## You keep the keys

- **Never asks:** looking around, and making things on your own machines.
- **Asks above your daily limit:** spending cloud credits or a rented GPU (limit set per app).
- **Always asks:** installing code or models, deleting, posting in public. The request appears in your chat app when
  it supports MCP elicitation, and in Musetta (Account, AI apps) otherwise. An app cannot approve its own request.

Pictures, workflows and models stay on your computer.

## Setup

1. Install Musetta Studio from https://musetta.ai/download and start the free trial.
2. In the studio: **Account → AI apps → Connect an app**. Choose the kits and an optional daily spend limit.
3. Copy the setup it shows for your app. They look like this (the studio fills in your port and key):

**Claude Code**
```bash
claude mcp add --transport http musetta http://127.0.0.1:3000/api/mcp --header "Authorization: Bearer <your key>"
```

**Cursor** (`~/.cursor/mcp.json`)
```json
{
  "mcpServers": {
    "musetta": {
      "url": "http://127.0.0.1:3000/api/mcp",
      "headers": { "Authorization": "Bearer <your key>" }
    }
  }
}
```

**Claude Desktop** (`claude_desktop_config.json`, then restart Claude): the studio gives you the exact block. It
starts a small bridge that ships with the app, so no Node install is needed.

Any other MCP client: Streamable HTTP at `http://127.0.0.1:<port>/api/mcp` with `Authorization: Bearer <key>`.

**Stdio clients (run from this repository):** `musetta-mcp.mjs` is the same bridge the app ships. It has no
dependencies (Node 18+), sends only MCP protocol to stdout, and finds the studio through its data folder, since the
desktop app picks its port at launch.

```json
{
  "mcpServers": {
    "musetta": {
      "command": "npx",
      "args": ["-y", "github:AzizFacilex/musetta-mcp"],
      "env": { "MUSETTA_MCP_KEY": "<your key>", "MUSETTA_DATA_DIR": "<the studio's data folder>" }
    }
  }
}
```
`MUSETTA_MCP_URL` overrides the endpoint when you know it.

## Links

- How it works, with the recorded demo: https://musetta.ai/mcp
- Help: https://musetta.ai/help/ai-apps
- Download: https://musetta.ai/download
- Pricing: $19 a month or $190 a year, AI apps included in every plan. 7-day free trial, no card.
