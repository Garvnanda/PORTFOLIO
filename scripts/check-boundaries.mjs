/**
 * Enforces the two architectural rules that oxlint cannot express
 * (it ships no `no-restricted-syntax` and no `no-restricted-imports`):
 *
 *   1. No allocation inside a `useFrame` callback — see CLAUDE.md rule 1.
 *   2. `src/sim/` imports nothing from React or Three — see ARCHITECTURE.md.
 *
 * Uses the TypeScript compiler already in devDependencies, so this costs no
 * new dependency and reads the real AST rather than guessing with a regex.
 *
 * KNOWN CEILING: rule 1 only sees allocations written *directly* inside the
 * useFrame callback. An allocation in a helper that useFrame calls is invisible
 * here and stays a code-review concern. Catching those needs a call graph,
 * which is not worth building — the Chrome DevTools memory sawtooth finds them
 * in seconds and is the tool CLAUDE.md already points you at.
 *
 * ponytail: direct-body scan only; add call-graph tracing if a helper-allocation
 * bug actually costs a debugging session.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';

const ROOT = new URL('..', import.meta.url).pathname.slice(1);
const SRC = join(ROOT, 'src');

/** Array methods that return a fresh array — all allocate. */
const ALLOCATING_METHODS = new Set([
  'map', 'filter', 'slice', 'concat', 'flat', 'flatMap', 'split', 'toArray',
]);

/** sim/ is pure TypeScript. These are the imports that would break that. */
const BANNED_IN_SIM = /^(react|react-dom|three|@react-three\/|leva|zustand|gsap|howler)/;

const problems = [];

function* sourceFiles(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* sourceFiles(path);
    else if (/\.tsx?$/.test(entry.name)) yield path;
  }
}

function report(file, node, source, message) {
  const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
  problems.push(`${relative(ROOT, file)}:${line + 1}  ${message}`);
}

/** Walk a useFrame callback body, flagging anything that allocates. */
function checkFrameCallback(node, file, source) {
  const visit = (n) => {
    // Don't descend into nested function declarations — they may be event
    // handlers defined once, not per-frame work.
    if (ts.isFunctionDeclaration(n)) return;

    if (ts.isNewExpression(n)) {
      report(file, n, source, `\`new ${n.expression.getText(source)}\` inside useFrame allocates every frame. Hoist a module-scope scratch object prefixed \`_\` and .set() it.`);
    } else if (ts.isArrayLiteralExpression(n)) {
      report(file, n, source, 'Array literal inside useFrame allocates every frame. Hoist it.');
    } else if (ts.isObjectLiteralExpression(n)) {
      report(file, n, source, 'Object literal inside useFrame allocates every frame. Hoist it.');
    } else if (
      ts.isCallExpression(n) &&
      ts.isPropertyAccessExpression(n.expression) &&
      ALLOCATING_METHODS.has(n.expression.name.text)
    ) {
      report(file, n, source, `\`.${n.expression.name.text}()\` inside useFrame allocates a new array every frame. Use an indexed for-loop over a hoisted array.`);
    }
    ts.forEachChild(n, visit);
  };
  ts.forEachChild(node, visit);
}

function checkFile(file) {
  const text = readFileSync(file, 'utf8');
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const inSim = relative(SRC, file).replace(/\\/g, '/').startsWith('sim/');

  const visit = (node) => {
    if (inSim && ts.isImportDeclaration(node)) {
      const spec = node.moduleSpecifier.text;
      if (BANNED_IN_SIM.test(spec)) {
        report(file, node, source, `sim/ must not import "${spec}". It is pure TypeScript — that boundary is what keeps the framerate. See ARCHITECTURE.md.`);
      }
    }

    if (ts.isCallExpression(node) && node.expression.getText(source) === 'useFrame') {
      for (const arg of node.arguments) {
        if (ts.isArrowFunction(arg) || ts.isFunctionExpression(arg)) {
          checkFrameCallback(arg.body, file, source);
        }
      }
    }

    ts.forEachChild(node, visit);
  };
  visit(source);
}

for (const file of sourceFiles(SRC)) checkFile(file);

if (problems.length > 0) {
  console.error(`\nBoundary check failed — ${problems.length} problem(s):\n`);
  for (const p of problems) console.error(`  ${p}`);
  console.error('');
  process.exit(1);
}

console.log('Boundary check passed: no frame-loop allocations, sim/ is clean.');
