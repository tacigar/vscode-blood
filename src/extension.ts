import * as vscode from "vscode";
import { RunCodeLensProvider } from "./codeLens.ts";
import { Servers } from "./servers.ts";
import { BloodTaskProvider, chooseProjectRoot, runBlood } from "./tasks.ts";

let servers: Servers | undefined;

export function activate(context: vscode.ExtensionContext): void {
  const running = new Servers();
  servers = running;
  const lenses = new RunCodeLensProvider();

  const runInProject = (command: string) => async () => {
    const root = await chooseProjectRoot();
    if (root) await runBlood(root, command);
  };

  context.subscriptions.push(
    running,
    vscode.workspace.onDidOpenTextDocument((document) => running.open(document)),
    vscode.workspace.onDidGrantWorkspaceTrust(() => {
      running.openAll();
      lenses.refresh();
    }),
    vscode.workspace.onDidChangeConfiguration(async (event) => {
      if (event.affectsConfiguration("blood.codeLens")) lenses.refresh();
      if (event.affectsConfiguration("blood.path") || event.affectsConfiguration("blood.server")) {
        await running.restart();
      }
    }),
    vscode.languages.registerCodeLensProvider({ language: "blood", scheme: "file" }, lenses),
    vscode.tasks.registerTaskProvider("blood", new BloodTaskProvider()),
    vscode.commands.registerCommand("blood.check", runInProject("check")),
    vscode.commands.registerCommand("blood.test", runInProject("test")),
    vscode.commands.registerCommand("blood.lint", runInProject("lint")),
    vscode.commands.registerCommand("blood.restartServer", () => running.restart()),
    vscode.commands.registerCommand("blood.showOutput", () => running.showOutput()),
    // Only code lenses use this one, so package.json doesn't list it.
    vscode.commands.registerCommand("blood.runTarget", (root: string, command: string, target: string) =>
      runBlood(root, command, [target]),
    ),
  );
  running.openAll();
}

export async function deactivate(): Promise<void> {
  await servers?.stop();
}
