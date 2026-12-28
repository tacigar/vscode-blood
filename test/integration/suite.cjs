// The opened folder is either the project or the folder above it.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vscode = require("vscode");

async function until(what, probe) {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    const value = await probe();
    if (value) return value;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Timed out waiting for ${what}`);
}

function runToEnd(start) {
  return new Promise((resolve, reject) => {
    const listener = vscode.tasks.onDidEndTaskProcess((event) => {
      listener.dispose();
      resolve(event);
    });
    start().catch(reject);
  });
}

exports.run = async function run() {
  const folder = vscode.workspace.workspaceFolders[0].uri.fsPath;
  const nested = !fs.existsSync(path.join(folder, "package.blood"));
  const app = nested ? path.join(folder, "app") : folder;
  const open = async (name) => {
    const document = await vscode.workspace.openTextDocument(path.join(app, name));
    await vscode.window.showTextDocument(document);
    return document;
  };

  const broken = await open("broken.blood");
  assert.equal(broken.languageId, "blood");
  const [error] = await until("a diagnostic", () => {
    const found = vscode.languages.getDiagnostics(broken.uri);
    return found.length > 0 && found;
  });
  assert.equal(error.source, "blood");
  assert.equal(error.range.start.line, 2);

  // Repair the file, so that the programs below build.
  const edit = new vscode.WorkspaceEdit();
  edit.replace(broken.uri, new vscode.Range(2, 21, 2, 24), "1");
  await vscode.workspace.applyEdit(edit);
  await broken.save();
  await until("the diagnostic to go away", () => vscode.languages.getDiagnostics(broken.uri).length === 0);

  const main = await open("main.blood");
  const position = new vscode.Position(8, 30);
  const hovers = await until("a hover", async () => {
    const found = await vscode.commands.executeCommand("vscode.executeHoverProvider", main.uri, position);
    return found.length > 0 && found;
  });
  assert.match(hovers[0].contents[0].value, /greet/);
  const [definition] = await vscode.commands.executeCommand("vscode.executeDefinitionProvider", main.uri, position);
  assert.equal((definition.range ?? definition.targetRange).start.line, 3);

  const lenses = await vscode.commands.executeCommand("vscode.executeCodeLensProvider", main.uri);
  assert.deepEqual(lenses.map((lens) => lens.command.arguments.slice(1)), [
    ["run", "app.main"],
    ["test", "app.greets"],
    ["test", "app.fails on purpose"],
  ]);
  const press = ({ command }) => runToEnd(() => vscode.commands.executeCommand(command.command, ...command.arguments));
  assert.equal((await press(lenses[0])).exitCode, 0);
  assert.equal((await press(lenses[1])).exitCode, 0);
  assert.equal((await press(lenses[2])).exitCode, 1);
  if (nested) {
    const misplaced = vscode.Uri.file(path.join(folder, "main.blood"));
    assert.deepEqual(vscode.languages.getDiagnostics(misplaced), []);
  } else {
    const [failure] = await until("the failed test's problem", () => {
      const found = vscode.languages.getDiagnostics(main.uri);
      return found.length > 0 && found;
    });
    assert.equal(failure.range.start.line, 16);
  }

  const tasks = await vscode.tasks.fetchTasks({ type: "blood" });
  assert.deepEqual(tasks.map((task) => task.name).sort(), ["build", "check", "lint", "test"].map((name) => (nested ? `${name} (app)` : name)));

  await vscode.commands.executeCommand("blood.restartServer");
  await until("a hover after the restart", async () => {
    const found = await vscode.commands.executeCommand("vscode.executeHoverProvider", main.uri, position);
    return found.length > 0;
  });
};
