import { homedir } from "node:os";
import * as vscode from "vscode";
import { findExecutable } from "./project.ts";

export function config(): vscode.WorkspaceConfiguration {
  return vscode.workspace.getConfiguration("blood");
}

/** Returns the `blood` executable, or tells the user how to set it and returns nothing. */
export function requireExecutable(): string | undefined {
  const found = findExecutable(config().get("path", ""), {
    path: process.env["PATH"] ?? "",
    home: homedir(),
    platform: process.platform,
  });
  if (!found) void reportMissing();
  return found;
}

let reporting = false;

async function reportMissing(): Promise<void> {
  // Several documents can open at once; one message is enough.
  if (reporting) return;
  reporting = true;
  const open = "Open Settings";
  const choice = await vscode.window.showErrorMessage(
    "The blood executable wasn't found. Install Blood, or set blood.path.",
    open,
  );
  reporting = false;
  if (choice === open) await vscode.commands.executeCommand("workbench.action.openSettings", "blood.path");
}
