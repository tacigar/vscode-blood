import * as path from "node:path";
import * as vscode from "vscode";
import { LanguageClient } from "vscode-languageclient/node";
import { config, requireExecutable } from "./config.ts";
import { findProjectRoot } from "./project.ts";

/**
 * Runs one `blood lsp` for each project with an open file. A server only knows the project in the
 * folder it starts in, so a single one for the whole window would miss projects in subfolders.
 */
export class Servers implements vscode.Disposable {
  readonly #clients = new Map<string, LanguageClient>();
  readonly #output = vscode.window.createOutputChannel("Blood", { log: true });

  /** Starts the server of the document's project, unless it's running already. */
  open(document: vscode.TextDocument): void {
    if (document.languageId !== "blood" || document.uri.scheme !== "file") return;
    if (!vscode.workspace.isTrusted || !config().get("server.enabled", true)) return;
    const root = findProjectRoot(document.uri.fsPath);
    if (!root || this.#clients.has(root)) return;
    const command = requireExecutable();
    if (!command) return;

    const uri = vscode.Uri.file(root);
    const client = new LanguageClient(
      "blood",
      `Blood (${path.basename(root)})`,
      { command, args: ["lsp"], options: { cwd: root } },
      {
        documentSelector: [
          { language: "blood", scheme: "file", pattern: { baseUri: uri.toString(), pattern: "**/*.blood" } },
        ],
        workspaceFolder: { uri, name: path.basename(root), index: 0 },
        outputChannel: this.#output,
      },
    );
    this.#clients.set(root, client);
    client.start().catch((error: unknown) => {
      this.#output.error(`Couldn't start the server for ${root}: ${String(error)}`);
    });
  }

  openAll(): void {
    for (const document of vscode.workspace.textDocuments) this.open(document);
  }

  async restart(): Promise<void> {
    await this.stop();
    this.openAll();
  }

  async stop(): Promise<void> {
    const clients = [...this.#clients.values()];
    this.#clients.clear();
    // A server that crashed or never started can't be stopped, which is fine here.
    await Promise.allSettled(clients.map((client) => client.dispose()));
  }

  showOutput(): void {
    this.#output.show();
  }

  dispose(): void {
    this.#output.dispose();
  }
}
