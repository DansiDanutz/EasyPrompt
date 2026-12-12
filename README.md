# EasyPrompt

A macOS Electron app that turns a rough request into an editable prompt and sends it to T3 Code on demand.

1. Enter a request and click **Develop prompt**. Codex, Claude and Gemini each produce an independent draft in parallel. If any fails, the app stops and shows the error.
2. A uniformly random member of the three receives all drafts and identifies up to three shared questions. Answer or skip them. The same editor finalizes once, with no second question round.
3. Compare drafts, edit the result and review the destination. Project suggestions use title matches in the request or the editor's project hint. Session suggestions use title matches inside that project. Choose a folder to register a new project.
4. Review the model and orchestration. New sessions use the local t3-route dry run with editable provider and model fields. An existing session retains its configuration. Swarm requests delegation in the message, subject to the selected agent's capabilities.
5. **Send to T3** starts or queues real work with T3's configured permissions. If sending times out, check T3 before retrying. Adding a project may already have succeeded.

## Local setup

Designed for the DansLab Mac environment. Requires authenticated Codex, Claude and Gemini CLIs, the local jev-start launcher for Codex and Claude, T3 Code running with the t3 CLI, and sqlite3. The project list reads projection_projects from $T3CODE_HOME/userdata/statev2.sqlite (default ~/.t3) in read-only mode. Session discovery uses t3 thread list. Missing t3-route requires manual model selection. These machine-specific launchers are not bundled.

Developing a prompt sends its contents to three configured providers. The editor also receives drafts and answers. CLI arguments may be visible to local processes and providers may keep history. Avoid secrets. Expect four model calls, or five with clarification, before T3 execution. EasyPrompt keeps no prompt history of its own.

## Development

With Node.js and npm installed, run npm install, then npm start. Run npm test for engine tests and ./node_modules/.bin/electron smoke.cjs for an Electron walkthrough with simulated commands. Neither test sends provider requests.

On Apple silicon run ./package-mac.sh to create dist/EasyPrompt.app from the installed Electron runtime. Optional arguments specify an existing Electron.app and a fresh destination path. The bundle is ad hoc signed for local use and is not notarized.
