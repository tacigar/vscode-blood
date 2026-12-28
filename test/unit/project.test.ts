import assert from "node:assert/strict";
import * as path from "node:path";
import { test } from "node:test";
import { findExecutable, findProjectRoot } from "../../src/project.ts";

const files = (...names: string[]) => (name: string) => names.map((n) => path.normalize(n)).includes(name);

test("a workspace wins over the packages inside it", () => {
  const exists = files("/w/workspace.blood", "/w/pkg/a/package.blood");
  assert.equal(findProjectRoot("/w/pkg/a/src/x.blood", exists), path.normalize("/w"));
});

test("a standalone package is its own project, and the nearest one counts", () => {
  const exists = files("/p/package.blood", "/p/inner/package.blood");
  assert.equal(findProjectRoot("/p/x.blood", exists), path.normalize("/p"));
  assert.equal(findProjectRoot("/p/inner/x.blood", exists), path.normalize("/p/inner"));
});

test("a file outside any project has no root", () => {
  assert.equal(findProjectRoot("/tmp/x.blood", files()), undefined);
});

const env = { path: ["/usr/bin", "bin", "/opt/bin"].join(path.delimiter), home: "/home/me", platform: "linux" as const };

test("the executable comes from the setting, then PATH, then the default folder", () => {
  const fallback = path.normalize("/home/me/.blood/bin/blood");
  assert.equal(findExecutable("", env, files("/opt/bin/blood", fallback)), path.normalize("/opt/bin/blood"));
  assert.equal(findExecutable("", env, files(fallback)), fallback);
  assert.equal(findExecutable("", env, files("bin/blood")), undefined);
  assert.equal(findExecutable("~/b/blood", env, files("/home/me/b/blood")), "/home/me/b/blood");
  assert.equal(findExecutable("/missing/blood", env, files(fallback)), undefined);
  assert.equal(findExecutable("blood-dev", env, files()), "blood-dev");
});
