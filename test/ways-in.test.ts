/**
 * The three ways in, and the two ways to load, run as a person runs them: the command, as a process.
 */

import { describe, it, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const MAIN = fileURLToPath(new URL('../src/main.ts', import.meta.url));
const EXAMPLE = `${dirname(fileURLToPath(import.meta.resolve('@toghen/lib/example/ds.resolver.json')))}/`;
const SESSIONS = fileURLToPath(new URL('../sessions/', import.meta.url));

const run = (args: string[], input?: string) =>
  spawnSync(process.execPath, ['--import', 'tsx/esm', MAIN, ...args], { encoding: 'utf8', input });

/** A file for one test, in a folder of its own that goes when the test ends. */
const fileFor = (t: TestContext, name: string, text: string): string => {
  const folder = mkdtempSync(join(tmpdir(), 'toghen-query-'));
  t.after(() => rmSync(folder, { recursive: true }));
  writeFileSync(join(folder, name), text);
  return join(folder, name);
};

describe('the ways in', () => {
  it('one-shot: a query on the command line', () => {
    const { stdout, status } = run(['--doc', `${EXAMPLE}ds.resolver.json`, 'type', 'button.backgroundColor']);
    assert.equal(status, 0);
    assert.equal(stdout, 'color\n— resolveToken\n');
  });

  it('one-shot with --json: one line, with the questions and the export', () => {
    const { stdout } = run(['--doc', `${EXAMPLE}ds.resolver.json`, '--json', 'type', 'button.backgroundColor']);
    assert.deepEqual(JSON.parse(stdout), { questions: [12, 13], export: 'resolveToken', answer: 'color' });
  });

  it('one-shot: css takes a path without its collection, as the core reads one', () => {
    for (const path of ['button.backgroundColor', 'ds.button.backgroundColor']) {
      const { stdout, status } = run(['--doc', `${EXAMPLE}ds.resolver.json`, 'css', path]);
      assert.equal(status, 0);
      assert.equal(stdout, '--button-background-color\n— cssPropertyNameOf\n');
    }
  });

  it('one-shot: a custom property is a word of the query, not a flag', () => {
    const { stdout, status } = run(['--doc', `${EXAMPLE}ds.resolver.json`, 'css', '--surface-raised', 'theme']);
    assert.equal(status, 0);
    assert.equal(stdout, '--surface-raised--theme\n— cssLinkName\n');
  });

  it('one-shot: a flag after the query is still a flag', () => {
    const { stdout } = run(['--doc', `${EXAMPLE}ds.resolver.json`, 'type', 'button.backgroundColor', '--json']);
    assert.deepEqual(JSON.parse(stdout), { questions: [12, 13], export: 'resolveToken', answer: 'color' });
  });

  it('a name with a space: quoted for the shell, in a query given as one word, and at the prompt', () => {
    const doc = ['--doc', `${SESSIONS}fixtures/names-with-spaces.resolver.json`];
    const answer = '{"colorSpace":"srgb","components":[0,0,0.2],"hex":"#000033"}\n— resolveValue\n';
    const line = 'value "brand colors.dark blue" "color scheme"="high contrast"';
    for (const args of [
      ['value', 'brand colors.dark blue', 'color scheme=high contrast'],
      // Quotes that reach the command are read as they are.
      ['value', '"brand colors.dark blue"', '"color scheme"="high contrast"'],
      [line],
      // The first word is a command, which has no space, so what stands beside it is a query line of its own.
      ['value "brand colors.dark blue"', 'color scheme=high contrast'],
    ]) {
      const { stdout, status } = run([...doc, ...args]);
      assert.equal(stdout, answer, args.join(' | '));
      assert.equal(status, 0);
    }
    assert.equal(run(doc, `${line}\n`).stdout, answer);
    assert.equal(run([...doc, '--build', 'color scheme=high contrast', 'value', 'brand colors.dark blue']).stdout, answer);
    const link = run([...doc, 'css', '--brand-colors-dark-blue', 'color scheme']);
    assert.equal(link.stdout, '--brand-colors-dark-blue--color-scheme\n— cssLinkName\n');
    assert.equal(link.status, 0);
  });

  it('an empty shell word is a word, not a gap that the next one fills', () => {
    const { stdout, status } = run(['--doc', `${EXAMPLE}ds.resolver.json`, 'paths', '', '$description']);
    assert.equal(stdout, run(['--doc', `${EXAMPLE}ds.resolver.json`], 'paths "" $description\n').stdout);
    assert.match(stdout, /— getGroupAttribute\n$/);
    assert.equal(status, 0);
  });

  it('a word no form has prints the usage of the command, and no export', () => {
    const { stdout } = run(['--doc', `${EXAMPLE}ds.resolver.json`, 'value', 'button.backgroundColor', 'sideways']);
    assert.match(stdout, /^usage: value <path> \[modifier=context …\]\n/);
    assert.doesNotMatch(stdout, /— /);
  });

  it('the prompt: one query a line until exit', () => {
    const { stdout, status } = run(
      ['--doc', `${EXAMPLE}ds.resolver.json`],
      'type button.color\n# a comment\ntype button.font\nexit\ntype button.paddingBlock\n',
    );
    assert.equal(status, 0);
    assert.equal(stdout, 'color\n— resolveToken\ntypography\n— resolveToken\n');
  });

  it('the prompt: exit ends it while its input stays open', { timeout: 20_000 }, async (t) => {
    const prompt = spawn(process.execPath, ['--import', 'tsx/esm', MAIN, '--doc', `${EXAMPLE}ds.resolver.json`]);
    t.after(() => prompt.kill());
    prompt.stdin.write('exit\n');
    assert.deepEqual(await once(prompt, 'exit'), [0, null]);
  });

  it('the prompt: a last line without a newline is answered, and ends it as any other', () => {
    const { stdout, stderr, status } = run(['--doc', `${EXAMPLE}ds.resolver.json`], 'type button.backgroundColor');
    assert.equal(stdout, 'color\n— resolveToken\n');
    assert.equal(stderr, '');
    assert.equal(status, 0);
  });

  it('a reader that closes early ends it in silence, with the exit code it would have had', { timeout: 60_000 }, async (t) => {
    const untrue = fileFor(t, 'untrue.session', '> type button.backgroundColor\nnot this\n');
    for (const [args, code] of [
      [['--session', `${SESSIONS}parts.session`], 0],
      [['--session', untrue], 1],
      [['--doc', `${EXAMPLE}ds.resolver.json`], 0],
    ] as [string[], number][]) {
      const child = spawn(process.execPath, ['--import', 'tsx/esm', MAIN, ...args]);
      t.after(() => child.kill());
      child.stdout.destroy();
      let trace = '';
      child.stderr.on('data', (chunk) => (trace += chunk));
      child.stdin.write('help\n');
      assert.deepEqual([...(await once(child, 'close')), trace], [code, null, ''], args.join(' '));
    }
  });

  it('an answer larger than a pipe holds arrives whole, and keeps its exit code', (t) => {
    const broken = Array.from({ length: 1500 }, (_, i) => [`ink-${i}`, { $value: '{color.absent}' }]);
    const tokens = JSON.stringify({ color: { $type: 'color', ...Object.fromEntries(broken) } });
    const { stdout, status } = run(['--tokens', fileFor(t, 'big.tokens.json', tokens), '--json', 'check']);
    assert.ok(stdout.length > 65_536, `${stdout.length} characters arrived`);
    assert.equal(JSON.parse(stdout).answer.unresolvable.length, 1500);
    assert.equal(status, 1);
  });

  it('a session: replayed, and exit code 0 when it is true', () => {
    const { status } = run(['--session', `${SESSIONS}parts.session`]);
    assert.equal(status, 0);
  });

  it('bare token files: wrapped in a one-set document, in memory', () => {
    const { stdout } = run([
      '--tokens',
      `${EXAMPLE}roles.tokens.json`,
      '--tokens',
      `${EXAMPLE}button.tokens.json`,
      'refs',
      'button.backgroundColor',
    ]);
    assert.equal(stdout, '(whole value) -> example.surface.raised\n— referencesOf\n');
  });

  it('--help: the usage, with --tokens given once for each file', () => {
    const { stdout, status } = run(['--help']);
    assert.equal(status, 0);
    assert.match(stdout, /^usage: toghen-query \[--doc <resolver\.json> \| --tokens <file> \[--tokens <file> …\]\] /);
  });

  it('--build: one context as a one-mode system', () => {
    const { stdout } = run(['--doc', `${EXAMPLE}ds.resolver.json`, '--build', 'theme=dark', 'value', 'surface.raised']);
    assert.equal(stdout, '{"colorSpace":"srgb","components":[0.1686,0.1686,0.1686],"hex":"#2b2b2b"}\n— resolveValue\n');
  });

  it('--overrides: a map read as JSON and handed to load, its values resolved by the core', () => {
    const { stdout } = run([
      '--doc',
      `${EXAMPLE}ds.resolver.json`,
      '--overrides',
      `${EXAMPLE}warm.overrides.json`,
      'value',
      'surface.accent',
    ]);
    assert.equal(stdout, '{"colorSpace":"srgb","components":[0.902,0.4,0.102],"hex":"#e6661a"}\n— resolveValue\n');
  });

  it("check: a set of the document's own that starts with a slash keeps its name, and one copied is named by its file", (t) => {
    const ink = (red: number) => ({ ink: { $type: 'color', $value: { colorSpace: 'srgb', components: [red, 0, 0] } } });
    const own = { version: '2025-11-01', name: 'own', sets: { '/brand': { sources: [ink(0), ink(1)] } } };
    const file = fileFor(t, 'own.resolver.json', JSON.stringify({ ...own, resolutionOrder: [{ $ref: '#/sets/~1brand' }] }));
    assert.match(run(['--doc', file, 'check']).stdout, /^ {2}ink in set \/brand: own\.resolver\.json, own\.resolver\.json$/m);
    const overlay = join(dirname(file), 'overlay.resolver.json');
    const order = [{ $ref: 'own.resolver.json#/sets/~1brand' }];
    writeFileSync(overlay, JSON.stringify({ version: '2025-11-01', name: 'overlay', resolutionOrder: order }));
    assert.match(run(['--doc', overlay, 'check']).stdout, /^ {2}ink in set own\.resolver\.json#\/brand: /m);
  });

  it('no document: says what to give, exit code 2', () => {
    const { stderr, status } = run(['type', 'button.color']);
    assert.equal(status, 2);
    assert.match(stderr, /--doc/);
  });
});

describe('the exit code of a one-shot query', () => {
  const doc = ['--doc', `${EXAMPLE}ds.resolver.json`];
  const fixture = (name: string) => ['--doc', `${SESSIONS}fixtures/${name}`];

  it('0 for an answer', () => {
    assert.equal(run([...doc, 'type', 'button.backgroundColor']).status, 0);
  });

  it('0 for a check that lists nothing', () => {
    const { stdout, status } = run([...doc, 'check']);
    assert.match(stdout, /^incomplete: \(none\)\nholes: \(none\)\nnon-factorable: \(none\)\n/);
    assert.equal(status, 0);
  });

  it('1 for a check whose collection check lists anything', () => {
    const { stdout, status } = run([...fixture('broken.resolver.json'), 'check']);
    assert.match(stdout, /^incomplete:\n {2}card\.glow/);
    assert.equal(status, 1);
  });

  it('1 for a check that lists only two tokens with one custom-property name', () => {
    const { stdout, status } = run([...fixture('same-css-name.resolver.json'), 'check']);
    assert.match(stdout, /\nsame-css-name:\n {2}--space-a-b: space\.a\.b, space\.a-b\n/);
    assert.equal(status, 1);
  });

  it('1 for a check that lists only references that do not resolve', () => {
    const { stdout, status } = run([...fixture('references-to-nothing.resolver.json'), 'check']);
    assert.match(stdout, /\nunresolvable:\n {2}color\.accent in dark: \{color\.absent\} \(not-found\)\n/);
    assert.equal(status, 1);
  });

  it('1 for a check that lists only a value that cannot be computed', (t) => {
    const card = { inset: { $type: 'string', $value: '8px 12px' }, padding: { $type: 'dimension', $value: '{card.inset}' } };
    const tokens = ['--tokens', fileFor(t, 'card.tokens.json', JSON.stringify({ card }))];
    const { stdout, status } = run([...tokens, 'check']);
    assert.match(stdout, /\nunresolvable: \(none\)\nuncomputable:\n {2}card\.padding in \S+: .+\nmismatched-types: \(none\)\n/);
    assert.equal(status, 1);
    assert.equal(run([...tokens, '--json', 'check']).status, 1);
  });

  it('1 for a quote that is not closed, with no export line', () => {
    for (const line of ['type "button.backgroundColor', 'type button.backgroundColor"', '"', 'help "']) {
      const { stdout, status } = run([...doc, line]);
      assert.equal(stdout, 'error: The query has a double quote that is not closed.\n');
      assert.equal(status, 1);
    }
    assert.deepEqual(JSON.parse(run([...doc, '--json', 'type "button']).stdout), {
      error: 'The query has a double quote that is not closed.',
    });
  });

  it('1 for css of a path that names no token, with the core error', () => {
    const { stdout, status } = run([...doc, 'css', 'nope.nothing']);
    assert.match(stdout, /^error: Token 'nope\.nothing' not found/);
    assert.equal(status, 1);
  });

  it('1 for a check with --json, as for plain text', () => {
    assert.equal(run([...fixture('broken.resolver.json'), '--json', 'check']).status, 1);
  });

  it('0 for a check that lists only collisions, which load reports as advice', () => {
    const { stdout, status } = run([...fixture('defects.resolver.json'), 'check']);
    assert.match(stdout, /collisions:\n {2}legacy\.old in set base/);
    assert.equal(status, 0);
  });

  it('0 for a check that lists only types that differ, which are notes, also with --json', () => {
    const { stdout, status } = run([...fixture('types-that-differ.resolver.json'), 'check']);
    assert.match(stdout, /\nmismatched-types:\n {2}small .+\nchanging-types:\n {2}surface\.fill: /);
    assert.equal(status, 0);
    const json = run([...fixture('types-that-differ.resolver.json'), '--json', 'check']);
    assert.equal(json.status, 0);
    const { answer } = JSON.parse(json.stdout);
    assert.deepEqual(answer.mismatchedTypes, [{ path: 'small', type: 'color', extends: 'button', extendsType: 'dimension' }]);
    assert.deepEqual(answer.changingTypes[0], {
      path: 'surface.fill',
      types: [
        { type: 'color', modes: ['regular/light', 'compact/light'] },
        { type: 'gradient', modes: ['regular/dark'] },
      ],
    });
  });

  it('0 for a check of a token whose type the default context changes, named as a note', (t) => {
    const white = { $type: 'color', $value: { colorSpace: 'srgb', components: [1, 1, 1] } };
    const size = { $type: 'dimension', $value: { value: 8, unit: 'px' } };
    const file = fileFor(
      t,
      'default.resolver.json',
      JSON.stringify({
        version: '2025-11-01',
        name: 'ds',
        sets: { base: { sources: [{ surface: { fill: white } }] } },
        modifiers: { theme: { default: 'light', contexts: { light: [{ surface: { fill: size } }], dark: [] } } },
        resolutionOrder: [{ $ref: '#/sets/base' }, { $ref: '#/modifiers/theme' }],
      }),
    );
    for (const build of [[], ['--build', 'product']]) {
      const { stdout, status } = run(['--doc', file, ...build, 'check']);
      assert.match(stdout, /\nchanging-types:\n {2}surface\.fill: dimension in light; color in dark\n/);
      assert.equal(status, 0);
    }
  });

  it('check: a mode where a token has no type is named, and one where it has no value or cannot be read is not', (t) => {
    const size = { $type: 'dimension', $value: { value: 8, unit: 'px' } };
    const file = fileFor(
      t,
      'modes.resolver.json',
      JSON.stringify({
        version: '2025-11-01',
        name: 'modes',
        // A group named like the collection, whose tokens are found all the same.
        sets: { base: { sources: [{ modes: { bare: { $value: 'solid' } }, broken: size, whole: size }] } },
        modifiers: {
          theme: {
            default: 'light',
            contexts: {
              light: [],
              dark: [{ modes: { bare: size }, broken: { $type: 'color', $value: '{absent}' }, only: size }],
              // `only` has no value by default, and a type in each of the two others.
              dim: [{ only: { $type: 'number', $value: 1 } }],
            },
          },
        },
        resolutionOrder: [{ $ref: '#/sets/base' }, { $ref: '#/modifiers/theme' }],
      }),
    );
    const { stdout } = run(['--doc', file, 'check']);
    assert.match(stdout, /\nunresolvable:\n {2}broken in dark: /);
    assert.match(
      stdout,
      /\nchanging-types:\n {2}modes\.bare: \(none\) in light, dim; dimension in dark\n {2}only: dimension in dark; number in dim\ncollisions: \(none\)\n/,
    );
  });

  it('check: the default build says what it did not look at, where two modifiers can meet, and exits as before', (t) => {
    const line =
      '\nnot-looked-at: references, values and types where two contexts other than the defaults meet; --build product looks there\n— check,';
    const sum = run([...doc, 'check']);
    assert.ok(sum.stdout.includes(line), sum.stdout);
    assert.equal(sum.status, 0);
    assert.match(JSON.parse(run([...doc, '--json', 'check']).stdout).answer.notLookedAt, /--build product looks there$/);
    for (const build of ['product', 'theme=dark']) {
      const { stdout } = run([...doc, '--build', build, 'check']);
      assert.doesNotMatch(stdout, /not-looked-at/);
    }
    const size = { $type: 'dimension', $value: { value: 8, unit: 'px' } };
    const one = { version: '2025-11-01', name: 'one', sets: { base: { sources: [{ gap: size }] } } };
    const theme = { theme: { default: 'light', contexts: { light: [], dark: [] } } };
    const resolutionOrder = [{ $ref: '#/sets/base' }, { $ref: '#/modifiers/theme' }];
    const file = fileFor(t, 'one.resolver.json', JSON.stringify({ ...one, modifiers: theme, resolutionOrder }));
    assert.doesNotMatch(run(['--doc', file, 'check']).stdout, /not-looked-at/);
  });

  it('value … how: a context that defines nothing says where its value is read from', (t) => {
    const ink = (n: number) => [{ ink: { $type: 'color', $value: { colorSpace: 'srgb', components: [n, n, n] } } }];
    const file = fileFor(
      t,
      'links.resolver.json',
      JSON.stringify({
        version: '2025-11-01',
        name: 'links',
        sets: { base: { sources: ink(0) } },
        modifiers: {
          theme: { default: 'light', contexts: { light: [], dark: ink(1) } },
          tone: { default: 'quiet', contexts: { quiet: [], loud: ink(0.5) } },
        },
        resolutionOrder: [{ $ref: '#/sets/base' }, { $ref: '#/modifiers/theme' }, { $ref: '#/modifiers/tone' }],
      }),
    );
    assert.match(run(['--doc', file, 'value', 'ink', 'how']).stdout, /\n {4}link tone at ink\n {6}quiet: read from ink~theme\n/);
  });

  it("1 for the core's error", () => {
    const { stdout, status } = run([...fixture('broken.resolver.json'), 'value', 'card.border']);
    assert.match(stdout, /^error: Unresolvable reference/);
    assert.equal(status, 1);
  });

  it('1 for across when the core throws for any mode, every row still printed', () => {
    const { stdout, status } = run([...fixture('broken.resolver.json'), 'value', 'card.glow', 'across']);
    assert.match(stdout, /^low\/light +error: .*\nhigh\/light +error: .*\nlow\/dark +\{/);
    assert.equal(status, 1);
  });

  it('1 for a usage error, and for a word no command has', () => {
    assert.equal(run([...doc, 'value']).status, 1);
    assert.equal(run([...doc, 'value', 'button.backgroundColor', 'sideways']).status, 1);
    assert.equal(run([...doc, 'frobnicate']).status, 1);
  });

  it('1 for a flag the command does not know, or one without its value, with the usage', () => {
    for (const args of [
      ['--frobnicate', 'check'],
      ['check', '--doc'],
    ]) {
      const { stderr, status } = run([...doc, ...args]);
      assert.equal(status, 1);
      assert.match(stderr, /^error: .*\nusage: toghen-query /);
    }
  });

  it('1 for a query given with --session, which would not be asked', () => {
    const { stdout, stderr, status } = run(['--session', `${SESSIONS}parts.session`, 'type', 'button.color']);
    assert.equal(status, 1);
    assert.equal(stdout, '');
    assert.match(stderr, /^error: .*--session.*\nusage: toghen-query /);
  });

  it('1 for --doc with --tokens, one of which would not be read', () => {
    const { stdout, stderr, status } = run([...doc, '--tokens', `${EXAMPLE}roles.tokens.json`, 'type', 'surface.accent']);
    assert.equal(status, 1);
    assert.equal(stdout, '');
    assert.match(stderr, /^error: .*--doc.*--tokens.*\nusage: toghen-query /);
  });

  it('1 for a word no form reads, and for a path where the command asks about none', () => {
    for (const [query, usage] of [
      ['value button.backgroundColor across foo', 'value <path> [modifier=context …]'],
      ['type button.backgroundColor foo', 'type <path> [modifier=context …]'],
      ['paths button $description foo', 'paths [group] [modifier=context …]'],
      ['css --surface-raised theme foo', 'css <path>'],
      ['system foo', 'system'],
      ['check foo', 'check'],
      ['help foo', 'help'],
      ['help theme=dark', 'help'],
    ]) {
      const { stdout, status } = run([...doc, ...query.split(' ')]);
      assert.ok(stdout.startsWith(`usage: ${usage}\n`), `${query}: ${stdout}`);
      assert.equal(status, 1);
    }
    for (const query of ['paths', 'paths button', 'paths button $description', 'system']) {
      assert.equal(run([...doc, ...query.split(' ')]).status, 0, query);
    }
  });

  it('1 for an applies with a pair that names no axis, no value of its axis, or cannot be read', (t) => {
    const parts = (vocabulary: object) => ({ $extensions: { 'com.toghen': { css: { parts: vocabulary } } } });
    const ink = (red: number) => ({ ink: { $type: 'color', $value: { colorSpace: 'srgb', components: [red, 0, 0] } } });
    // The hover part declares an axis of its own, for the parts nested in it.
    const hover = { ...parts({ size: { small: '.small' } }), ...ink(0.5), small: ink(1) };
    const tokens = { ...parts({ state: { hover: ':hover', pressed: ':active' } }), tag: { ...ink(0), hover } };
    const tag = ['--tokens', fileFor(t, 'tag.tokens.json', JSON.stringify(tokens)), 'applies', 'tag'];
    const noAxis = (axis: string) => `The parts vocabulary at 'tag' has no axis '${axis}'. Axes: state, size.`;
    const noValue = (value: string) => `Axis 'state' at 'tag' has no value '${value}'. Values: hover, pressed.`;
    for (const [pairs, refusal] of [
      [['nope=x'], noAxis('nope')],
      [['constructor=x'], noAxis('constructor')],
      [['State=hover'], noAxis('State')],
      [['=hover'], noAxis('')],
      [['state=nope'], noValue('nope')],
      [['state='], noValue('')],
      [['state=hover,mood=alert'], noValue('hover,mood=alert')],
      // Each pair is read, also one that a later pair of its axis would replace.
      [['state=nope', 'state=hover'], noValue('nope')],
    ] as [string[], string][]) {
      const { stdout, status } = run([...tag, ...pairs]);
      assert.equal(stdout, `error: ${refusal}\n`);
      assert.equal(status, 1);
    }
    assert.deepEqual(JSON.parse(run([...tag, 'nope=x', '--json']).stdout), { error: noAxis('nope') });
    for (const [pairs, path] of [
      [[], 'tag.ink'],
      [['state=pressed'], 'tag.ink'],
      [['state=hover'], 'tag.hover.ink'],
      [['state=hover', 'size=small'], 'tag.hover.small.ink'],
    ] as [string[], string][]) {
      const { stdout, status } = run([...tag, ...pairs]);
      assert.equal(stdout, `ink  ${path}\n— applies\n`);
      assert.equal(status, 0);
    }
  });

  it('1 for a css link of no custom property, or of no modifier, that the document has', () => {
    const noProperty = (word: string) => `error: No token has the custom property '${word}'. Ask for a token's with css <path>.\n`;
    const noModifier = (word: string) =>
      `error: The document has no modifier or axis '${word}'. Modifiers: theme, density. Axes: variant, state, selection.\n`;
    for (const [query, expected] of [
      ['css surface.raised extra', noProperty('surface.raised')],
      ['css surface.raised theme', noProperty('surface.raised')],
      ['css --surface-rased theme', noProperty('--surface-rased')],
      ['css --surface theme', noProperty('--surface')],
      ['css --surface-raised extra', noModifier('extra')],
      ['css --surface-raised dark', noModifier('dark')],
      ['css --surface-raised Theme', noModifier('Theme')],
    ]) {
      const { stdout, status } = run([...doc, ...query.split(' ')]);
      assert.equal(stdout, expected);
      assert.equal(status, 1);
    }
  });

  it('1 for a mode the core refuses, with its error, also where the call would not read the mode', () => {
    const mode = (name: string, why: string) => `error: Mode '${name}': ${why}\n`;
    const noModifier = mode('nope=x', "collection 'ds' has no modifier 'nope'. Modifiers: theme, density.");
    const noContext = mode('theme=sepia', "modifier 'theme' has no context 'sepia'. Contexts: light, dark.");
    for (const [query, error, by] of [
      // A top-level group is never a part, so the core answers before it reads the mode.
      ['parts button group nope=x', noModifier, 'partAt'],
      ['parts button group theme=sepia', noContext, 'partAt'],
      // The collection's name alone leads to no token.
      ['type ds nope=x', noModifier, 'resolveToken'],
      ['parts button.hover group theme=sepia', noContext, 'partAt'],
    ]) {
      const { stdout, status } = run([...doc, ...query.split(' ')]);
      assert.equal(stdout, `${error}— ${by}\n`);
      assert.equal(status, 1);
    }
    assert.equal(run([...doc, 'parts', 'button', 'group', 'theme=dark']).stdout, 'not a part\n— partAt\n');
  });

  it('1 for a late-bound value with a wrong pair, also one that a later pair of its modifier would replace', () => {
    const how = [...doc, 'value', 'surface.raised', 'how'];
    for (const pairs of [['theme=sepia'], ['theme=sepia', 'theme=light'], ['theme=light', 'theme=sepia']]) {
      const { stdout, status } = run([...how, ...pairs]);
      assert.equal(
        stdout,
        'error: Input value "sepia" for modifier "theme" is not a valid context. Allowed values: light, dark.\n— valueAt\n',
      );
      assert.equal(status, 1);
    }
    // Of two that are right, the last counts.
    assert.equal(run([...how, 'theme=light', 'theme=dark']).stdout, run([...how, 'theme=dark']).stdout);
  });

  it('0 for a css link of a token one context alone defines, of an escaped name, and of an axis of the parts', (t) => {
    const ink = { $type: 'color', $value: { colorSpace: 'srgb', components: [0, 0, 0] } };
    // A group named like the document, whose name the core reads as the collection's when it comes first in a path.
    // And one whose parts vocabulary the core refuses, which a modifier's link does not need.
    const faulty = { $extensions: { 'com.toghen': { css: { parts: 'hover' } } }, ink };
    const base = { size: { '1/2': { $type: 'dimension', $value: { value: 4, unit: 'px' } } }, kit: { ink }, faulty };
    const kit = {
      version: '2025-11-01',
      name: 'kit',
      sets: { base: { sources: [base] } },
      modifiers: { theme: { default: 'light', contexts: { light: [], dark: [{ glow: { ink } }] } } },
      resolutionOrder: [{ $ref: '#/sets/base' }, { $ref: '#/modifiers/theme' }],
    };
    const file = ['--doc', fileFor(t, 'kit.resolver.json', JSON.stringify(kit))];
    for (const [source, query, name] of [
      [file, 'css --glow-ink theme', '--glow-ink--theme'],
      [file, 'css --size-1\\/2 theme', '--size-1\\/2--theme'],
      [file, 'css --kit-ink theme', '--kit-ink--theme'],
      [file, 'css --faulty-ink theme', '--faulty-ink--theme'],
      [doc, 'css --button-background-color variant', '--button-background-color--variant'],
    ] as [string[], string, string][]) {
      const { stdout, status } = run([...source, ...query.split(' ')]);
      assert.equal(stdout, `${name}\n— cssLinkName\n`);
      assert.equal(status, 0);
    }
  });

  it('2 for a --build that is no build, whether or not the document has modifiers', (t) => {
    const plain = ['--tokens', `${EXAMPLE}roles.tokens.json`];
    for (const build of ['prodcut', 'theme', '=dark', 'theme=dark,', '']) {
      for (const source of [doc, plain]) {
        const { stdout, stderr, status } = run([...source, '--build', build, 'type', 'surface.accent']);
        assert.equal(stdout, '');
        assert.equal(stderr, `error: The build (--build, or @build in a session) is sum, product or modifier=context,…, not "${build}".\n`);
        assert.equal(status, 2);
      }
    }
    assert.equal(run(['--session', fileFor(t, 'build.session', '@build prodcut\n\n> system\n')]).status, 2);
    assert.equal(run([...doc, '--build', 'theme=dark,density=compact', 'type', 'surface.accent']).status, 0);
  });

  it('0 for help, which is answered as a usage and is not one', () => {
    const { stdout, status } = run([...doc, 'help']);
    assert.match(stdout, /^value <path>/m);
    assert.equal(status, 0);
  });

  it('2 for a document that does not load, with the reason Node gives, not its copy of the path, and no usage', () => {
    const { stderr, status } = run(['--doc', `${SESSIONS}fixtures/missing.resolver.json`, 'check']);
    assert.equal(status, 2);
    assert.match(stderr, /could not be read\. ENOENT: no such file or directory\n/);
    assert.doesNotMatch(stderr, /, open '/);
    // The arguments were right: the usage would point at them.
    assert.doesNotMatch(stderr, /usage:/);
  });

  it('2 for token files that share no folder but the root, saying what the command can do about it', (t) => {
    const session = fileFor(t, 'apart.session', '@tokens /one/a.tokens.json /two/b.tokens.json\n\n> system\n');
    for (const args of [
      ['--tokens', '/one/a.tokens.json', '--tokens', '/two/b.tokens.json', 'system'],
      ['--session', session],
    ]) {
      const { stdout, stderr, status } = run(args);
      assert.equal(stdout, '');
      assert.equal(
        stderr,
        'error: the token files "/one/a.tokens.json", "/two/b.tokens.json" share no folder to take a name from; put them under one folder, or name them in a resolver document.\n',
      );
      assert.equal(status, 2);
    }
  });

  it('2 for an overrides map that is missing, is not JSON or is not an object, named in the words the core uses for a document', (t) => {
    const missing = `${SESSIONS}fixtures/missing.overrides.json`;
    const refused = (map: string) => {
      const { stdout, stderr, status } = run([...doc, '--overrides', map, 'system']);
      assert.equal(stdout, '');
      assert.equal(status, 2);
      return stderr;
    };
    assert.equal(refused(missing), `error: the overrides map "${missing}" could not be read. ENOENT: no such file or directory\n`);
    const words = fileFor(t, 'words.overrides.json', 'roles.tokens.json');
    assert.ok(refused(words).startsWith(`error: the overrides map "${words}" is not JSON. `));
    for (const text of ['null', '["roles.tokens.json"]', '"roles.tokens.json"', '3']) {
      const map = fileFor(t, 'map.overrides.json', text);
      assert.equal(refused(map), `error: the overrides map "${map}" is not an object.\n`);
    }
  });

  it('0 for the prompt, whatever it answered', () => {
    const { stdout, status } = run([...fixture('broken.resolver.json')], 'check\nvalue card.border\nfrobnicate\n');
    assert.match(stdout, /error: Unresolvable reference/);
    assert.equal(status, 0);
  });
});
