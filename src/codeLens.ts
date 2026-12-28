import * as path from "node:path";
import * as vscode from "vscode";
import { config } from "./config.ts";
import { findProjectRoot } from "./project.ts";
import { findRunnables } from "./runnables.ts";

/** Shows a Run link above each test and main function. */
export class RunCodeLensProvider implements vscode.CodeLensProvider {
  readonly #changed = new vscode.EventEmitter<void>();
  readonly onDidChangeCodeLenses = this.#changed.event;

  refresh(): void {
    this.#changed.fire();
  }

  provideCodeLenses(document: vscode.TextDocument): vscode.CodeLens[] {
    if (!vscode.workspace.isTrusted || !config().get("codeLens.enabled", true)) return [];
    const file = document.uri.fsPath;
    const root = findProjectRoot(file);
    return findRunnables(document.getText()).flatMap(({ kind, name, line }) => {
      // Outside a project, `blood run` takes a file, and `blood test` has nothing to work on.
      if (!root && kind === "test") return [];
      const command: vscode.Command = {
        title: kind === "test" ? "$(play) Run Test" : "$(play) Run",
        command: "blood.runTarget",
        arguments: [root ?? path.dirname(file), kind === "test" ? "test" : "run", root ? name : path.basename(file)],
      };
      return [new vscode.CodeLens(new vscode.Range(line, 0, line, 0), command)];
    });
  }
}
