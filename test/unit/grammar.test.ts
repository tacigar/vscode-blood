import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";

const require = createRequire(import.meta.url);
const { Registry, parseRawGrammar } = require("vscode-textmate") as typeof import("vscode-textmate");
const oniguruma = require("vscode-oniguruma") as typeof import("vscode-oniguruma");

const file = new URL("../../syntaxes/blood.tmLanguage.json", import.meta.url);
const wasm = readFileSync(require.resolve("vscode-oniguruma/release/onig.wasm"));
const registry = new Registry({
  onigLib: oniguruma.loadWASM(new Uint8Array(wasm).buffer).then(() => ({
    createOnigScanner: (sources) => new oniguruma.OnigScanner(sources),
    createOnigString: (text) => new oniguruma.OnigString(text),
  })),
  loadGrammar: async () => parseRawGrammar(readFileSync(file, "utf8"), "blood.tmLanguage.json"),
});

test("the grammar tells keywords, strings, interpolation and comments apart", async () => {
  const grammar = await registry.loadGrammar("source.blood");
  assert.ok(grammar);
  const line = 'pub fn hi(n: u64) -> str { "n: ${n + 1}" } // done';
  const { tokens } = grammar.tokenizeLine(line, null);
  const scopesOf = (text: string) => {
    const at = line.indexOf(text);
    return tokens.find((token) => token.startIndex <= at && at < token.endIndex)!.scopes.join(" ");
  };
  assert.match(scopesOf("pub"), /storage\.modifier/);
  assert.match(scopesOf("fn"), /storage\.type/);
  assert.match(scopesOf("u64"), /support\.type\.primitive/);
  assert.match(scopesOf('"n'), /string\.quoted\.double/);
  assert.match(scopesOf("n + 1"), /meta\.embedded/);
  assert.match(scopesOf("done"), /comment\.line/);
});
