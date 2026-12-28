import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const manifest = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"));

function match(matcher: string, line: string): Record<string, string> | undefined {
  const { pattern } = manifest.contributes.problemMatchers.find((m: { name: string }) => m.name === matcher);
  const groups = new RegExp(pattern.regexp).exec(line);
  if (!groups) return undefined;
  const { regexp: _, ...fields } = pattern;
  return Object.fromEntries(Object.entries<number>(fields).map(([field, index]) => [field, groups[index]!]));
}

// These lines are output of Blood 0.0.25.

test("the blood matcher reads compiler errors", () => {
  assert.deepEqual(
    match("blood", "[check] rejected type_mismatch: expected `u64`, found `str` (app.broken) at src/bad.blood:4:22 (expr 0)"),
    { code: "type_mismatch", message: "expected `u64`, found `str` (app.broken)", file: "src/bad.blood", line: "4", column: "22" },
  );
  assert.equal(match("blood", " --> src/bad.blood:4:22"), undefined);
});

test("the blood-lint matcher reads warnings", () => {
  assert.deepEqual(
    match("blood-lint", "sub/x_tests.blood:10:5: warning lint[unused_local] (app.f): local binding `unused` is never read"),
    {
      file: "sub/x_tests.blood", line: "10", column: "5", severity: "warning", code: "unused_local",
      message: "(app.f): local binding `unused` is never read",
    },
  );
});

test("the blood-test matcher reads failed tests, even with parentheses in their names", () => {
  assert.deepEqual(
    match("blood-test", "  fail cases=1: blood failure: assert failed in app:app.sub.adds (twice) (sub/x_tests.blood:11)"),
    { message: "assert failed in app:app.sub.adds (twice)", file: "sub/x_tests.blood", line: "11" },
  );
});
