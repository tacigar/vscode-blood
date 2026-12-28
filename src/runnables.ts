export interface Runnable {
  kind: "test" | "main";
  /** The full name that `blood test` or `blood run` takes, such as `app.cart.adds up`. */
  name: string;
  /** Zero-based line of the declaration. */
  line: number;
}

const NAMESPACE = /^\s*namespace\s+([A-Za-z_][\w.]*)/;
const TEST = /^\s*(?:(?:pub|priv)\s+)?test\s+"((?:\\.|[^"\\])*)"/;
const MAIN = /^\s*(?:pub\s+)?fn\s+main\s*\(/;
const ESCAPES: Record<string, string> = { n: "\n", r: "\r", t: "\t", "0": "\0" };

/** Finds tests and main functions line by line, so that it also works while the file has errors. */
export function findRunnables(source: string): Runnable[] {
  const found: Runnable[] = [];
  let namespace = "";
  let inBlockString = false;
  for (const [line, text] of source.split(/\r?\n/).entries()) {
    if (inBlockString) {
      if (/^\s*"""/.test(text)) inBlockString = false;
      continue;
    }
    const qualify = (name: string) => (namespace ? `${namespace}.${name}` : name);
    const test = TEST.exec(text);
    if (test) found.push({ kind: "test", name: qualify(unescape(test[1]!)), line });
    else if (MAIN.test(text)) found.push({ kind: "main", name: qualify("main"), line });
    else namespace = NAMESPACE.exec(text)?.[1] ?? namespace;
    // A block string opens with `"""` at the end of a line that isn't a comment.
    if (/(?<![A-Za-z0-9_])"""\s*$/.test(text) && !/^\s*\/\//.test(text)) inBlockString = true;
  }
  return found;
}

function unescape(text: string): string {
  return text.replace(/\\(.)/g, (_, char: string) => ESCAPES[char] ?? char);
}
