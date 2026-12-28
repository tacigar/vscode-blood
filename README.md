# Blood for VS Code

Unofficial [Blood](https://github.com/anomalyco/blood) language support for Visual Studio Code. A personal project, not
affiliated with the Blood authors.

## Features

- Syntax highlighting, bracket matching, comment toggling and indentation
- Errors while you type, hover, go to definition, document and workspace symbols, and folding, through `blood lsp`
- **Run** and **Run Test** links above `main` functions and `test` blocks
- Tasks for `check`, `test`, `lint` and `build`, which list what they find in the Problems panel
- Breakpoints in `.blood` files, for a debugger extension such as CodeLLDB

Each project gets its own language server, so a project in a subfolder of the opened folder works too. A project is the
nearest folder above a file with a `workspace.blood`, or else the nearest one with a `package.blood`.

## Requirements

[Blood](https://github.com/anomalyco/blood), tested with 0.0.25. The extension looks for `blood` in `PATH`, then in
`~/.blood/bin`. Set `blood.path` if it is somewhere else.

## Commands

| Command | What it does |
|---|---|
| `Blood: Check Project` | Runs `blood check` |
| `Blood: Test Project` | Runs `blood test` |
| `Blood: Lint Project` | Runs `blood lint` |
| `Blood: Restart Language Server` | Restarts every running server |
| `Blood: Show Language Server Output` | Opens the server's log |

## Settings

| Setting | Default | |
|---|---|---|
| `blood.path` | `""` | Path of the `blood` executable |
| `blood.server.enabled` | `true` | Run the language server |
| `blood.codeLens.enabled` | `true` | Show the Run links |
| `blood.trace.server` | `"off"` | Log the communication with the server |

## Tasks

The usual tasks are detected. Others can go in `.vscode/tasks.json`:

```json
{
  "version": "2.0.0",
  "tasks": [
    {
      "type": "blood",
      "command": "build",
      "args": ["app.main", "--release", "-o", "build/app"],
      "label": "release build"
    }
  ]
}
```

## Known gaps

- `blood lsp` has no completion, rename, find references or formatting yet, so neither does this extension.
- Tasks add to the Problems panel only when the opened folder is the project itself. VS Code can't resolve the paths of
  a project in a subfolder. Errors from the language server show up either way.
- Nothing runs in an untrusted workspace; only highlighting and editing rules work there.

## Development

```sh
npm install
npm run typecheck
npm test                    # unit tests
npm run test:integration    # needs Blood; downloads VS Code unless VSCODE_PATH names its executable
npm run package             # writes a .vsix
```

Press F5 in VS Code to try the extension in a second window. To install a build:

```sh
code --install-extension vscode-blood-0.1.0.vsix
```

## License

[MIT](LICENSE). The grammar and editing rules come from the Blood repository: see
[THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
