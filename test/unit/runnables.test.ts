import assert from "node:assert/strict";
import { test } from "node:test";
import { findRunnables } from "../../src/runnables.ts";

test("tests and main functions get their full names", () => {
  const source = [
    "namespace app",
    "pub fn main() needs { std.sys.Stdio } {}",
    'test "adds up" {}',
    "namespace app.sub",
    'test "it \\"fails\\" now" {}',
    "priv fn main_loop() {}",
  ].join("\n");
  assert.deepEqual(findRunnables(source), [
    { kind: "main", name: "app.main", line: 1 },
    { kind: "test", name: "app.adds up", line: 2 },
    { kind: "test", name: 'app.sub.it "fails" now', line: 4 },
  ]);
});

test("comments and block strings hold no tests", () => {
  const source = [
    "namespace app",
    '// test "commented" {}',
    '// A comment that ends with """',
    'const CODE: str = """',
    '    test "quoted" {}',
    '    """',
    'test "real" {}',
  ].join("\r\n");
  assert.deepEqual(findRunnables(source), [{ kind: "test", name: "app.real", line: 6 }]);
});
