/**
 * The command table: nine commands, one entry each, the question set of the core (toghen-lib/specs.md,
 * "The questions the core answers").
 *
 * A command has forms, picked by the word after the path (`value <path> across`, `value <path> how`). Each form is
 * one call to one core export, then printing. Nothing in this file walks a value or slices a path, and only `check`
 * compares two modes: the types `resolveToken` gives in them. Three forms read more than one export, and say so in
 * their last line: `system`, which prints the document's plain getters side by side with what `load` said of the map;
 * `check`, which prints `load`'s collisions and the types that change beside the collection's check; and
 * `value … across`, which calls `resolveValue` once for each mode `getModes` lists.
 *
 * Where a form's call could pass over a word that names nothing, the form asks the core first whether the document has
 * what the word names (`refuses`), and makes its call when it has.
 */

import { isAbsolute, relative } from 'node:path';
import { cssLinkName, type Collection } from '@toghen/lib';
import type { Loaded } from './load.js';
import { pairsOf } from './load.js';
import { indent, linesOrNone, listLine, messageLines, table, valueLines } from './print.js';

/** A query line, split. Nothing is read out of the path. */
export interface Args {
  /** The first word that is not a `name=value` pair. */
  path?: string;
  /** The words after the path that are not pairs: the form, or an attribute's name. */
  rest: string[];
  /** The `name=value` pairs, as written. */
  pairs: string[];
}

/** One way to ask a command: the export that answers, its call, and its printer. */
export interface Form {
  /** The word after the path that picks this form; none for the plain form. */
  word?: string;
  usage: string;
  /** The core export, or exports for the two forms that read several, named in the answer's last line. */
  export: string;
  run: (loaded: Loaded, args: Args) => unknown;
  /** The loaded state comes along for the folder that the paths `load` returns are printed relative to. */
  print: (answer: any, loaded: Loaded) => string[];
  /** Whether the answer is the core saying something is wrong, which a one-shot query exits 1 for: `check`, and `across`. */
  fails?: (answer: any) => boolean;
  /** False for a form that reads no `name=value` pair, so a line with one is a usage error. */
  pairs?: false;
  /**
   * What is wrong with a word that the export would pass over, though the document has nothing of that name. It throws
   * instead where the core has an error for it.
   */
  refuses?: (loaded: Loaded, args: Args) => string | undefined;
}

export interface Command {
  word: string;
  /** The questions of section 5 of the core review it absorbs. */
  questions: number[];
  /** True: the command asks about a path, so a line without one is a usage error. False: it reads none, so a line with one is. */
  path?: boolean;
  forms: Form[];
}

/** The modifier-and-context words as the one mode name the core reads (`theme=dark density=compact`). */
const modeOf = ({ pairs }: Args) => (pairs.length ? pairs.join(' ') : undefined);

/** Has the core refuse a mode it does not know, by its own error, for an export that may answer without reading the mode. */
const wrongMode = ({ collection }: Loaded, args: Args): undefined => {
  const mode = modeOf(args);
  if (mode !== undefined) collection.modeNamed(mode);
};

/** Has the core refuse a wrong pair of an input, by its own error, also one that a later pair of its modifier replaces. */
const wrongInput = ({ resolver }: Loaded, { pairs }: Args): undefined => {
  for (const pair of pairs) resolver.getModeName(pairsOf([pair]));
};

/** Every token path under a group, whichever of the modes gives it a value. */
const pathsUnder = (collection: Collection, group?: string) => [
  ...new Set(collection.getModes().flatMap((mode) => collection.getAllPaths(mode, group))),
];

/** What is wrong with the first `axis=value` pair the component's vocabulary does not have. */
const wrongPair = ({ collection }: Loaded, { path, pairs }: Args) => {
  // A part may declare an axis of its own, for the parts nested in it, so the vocabulary is read at each token too.
  const vocabularies = [path!, ...pathsUnder(collection, path)].map((at) => collection.vocabularyAt(at));
  const axes = new Set(vocabularies.flatMap((vocabulary) => Object.keys(vocabulary)));
  for (const [axis, value] of pairs.flatMap((pair) => Object.entries(pairsOf([pair])))) {
    if (!axes.has(axis)) return `The parts vocabulary at '${path}' has no axis '${axis}'. Axes: ${listLine([...axes])}.`;
    const values = new Set(vocabularies.flatMap((vocabulary) => (Object.hasOwn(vocabulary, axis) ? Object.keys(vocabulary[axis]) : [])));
    if (!values.has(value)) return `Axis '${axis}' at '${path}' has no value '${value}'. Values: ${listLine([...values])}.`;
  }
};

/** What is wrong with the words of a link's name: a property of no token, or a word that names no link. */
const wrongLink = ({ resolver, system, collection }: Loaded, { path, rest: [word] }: Args) => {
  // By the lookup path: without its collection, a path whose first group is named like it would lose that group.
  const tokens = pathsUnder(collection).filter((token) => system.cssPropertyNameOf(`${collection.name}.${token}`) === path);
  if (tokens.length === 0) return `No token has the custom property '${path}'. Ask for a token's with css <path>.`;
  const modifiers = resolver.getModifiers().map((modifier) => modifier.name);
  if (modifiers.includes(word)) return;
  // The core names the link of a folded axis as it names a modifier's.
  const axes = [...new Set(tokens.flatMap((token) => Object.keys(collection.vocabularyAt(token))))];
  if (!axes.includes(word))
    return `The document has no modifier or axis '${word}'. Modifiers: ${listLine(modifiers)}. Axes: ${listLine(axes)}.`;
};

/** The tokens whose type, as the core gives it, is not one in every mode: each type with its modes. */
const changingTypes = ({ system, collection }: Loaded) =>
  pathsUnder(collection).flatMap((path) => {
    const types = new Map<string, string[]>();
    for (const mode of collection.getModes()) {
      try {
        // By the lookup path, as in `wrongLink`.
        const type = system.resolveToken(`${collection.name}.${path}`, mode)?.$type;
        if (type !== undefined) types.set(type, [...(types.get(type) ?? []), mode]);
      } catch {
        // A mode the core throws for gives no type. The core's check lists it, as unresolvable or uncomputable.
      }
    }
    return types.size > 1 ? [{ path, types: [...types].map(([type, modes]) => ({ type, modes })) }] : [];
  });

/** What one context of a link says: its own value, the base it carries, the next link, where it is read, or a hole. */
const stepLines = (step: any): string[] => {
  if ('fallThrough' in step) return [`read from ${step.fallThrough}`];
  if ('hole' in step) return ['hole'];
  const [first, ...more] = valueLines(step.value);
  return [step.base ? `${first} (the base)` : first, ...more];
};

/** What a check of the default build passes over, where the document has two modifiers whose contexts can meet. */
const notLookedAt = ({ resolver, build }: Loaded) =>
  build === 'sum' && resolver.getModifiers().length > 1
    ? 'references, values and types where two contexts other than the defaults meet; --build product looks there'
    : undefined;

export const commands: Command[] = [
  {
    word: 'system',
    questions: [1, 2, 3, 21, 22, 23],
    path: false,
    forms: [
      {
        usage: 'system',
        pairs: false,
        export: 'name, getDeclaredVersion, getModifiers, getModes, getDefaultMode, getAllPaths, load',
        run: ({ resolver, collection, load }) => ({
          name: resolver.name,
          version: resolver.getDeclaredVersion(),
          modifiers: resolver.getModifiers(),
          precedence: resolver.getModifiers('precedence').map((m) => m.name),
          modes: collection.getModes(),
          defaultMode: collection.getDefaultMode(),
          tokens: collection.getAllPaths().length,
          overrides: load.overrides && { ...load.overrides, reads: load.reads.filter((r) => r.overridden) },
        }),
        print: (a, { folder }) => [
          `name: ${a.name}`,
          `version: ${a.version ?? '(none declared)'}`,
          ...a.modifiers.map((m: any) => `modifier ${m.name}: ${m.contexts.join(', ')} (default ${m.default ?? 'none'})`),
          `modifiers as declared: ${listLine(a.modifiers.map((m: any) => m.name))}`,
          `modifiers in the order they win, the last winning: ${listLine(a.precedence)}`,
          `modes: ${a.modes.join(', ')}`,
          `default mode: ${a.defaultMode}`,
          `tokens in the default mode: ${a.tokens}`,
          ...(a.overrides
            ? [
                `overrides hash: ${a.overrides.hash}`,
                `overrides unused: ${listLine(a.overrides.unused)}`,
                `overridden: ${a.overrides.reads.length ? '' : '(none)'}`.trimEnd(),
                ...a.overrides.reads.map(
                  (r: any) => `  ${r.ref} in ${relative(folder, r.holder)} read from ${relative(folder, r.location)}`,
                ),
              ]
            : []),
        ],
      },
    ],
  },
  {
    word: 'paths',
    questions: [4, 5, 6, 7, 9, 10],
    forms: [
      {
        usage: 'paths [group] [modifier=context …]',
        export: 'childrenOf',
        run: ({ collection }, args) => collection.childrenOf(args.path ?? '', modeOf(args)),
        print: (children) => linesOrNone(table(children.map((c: any) => [c.kind, c.path]))),
      },
      {
        word: '$',
        usage: 'paths <group> <$attribute> [modifier=context …]',
        export: 'getGroupAttribute',
        run: ({ collection }, args) => collection.getGroupAttribute(args.path ?? '', args.rest[0], modeOf(args)),
        print: (answer) => (answer === null ? ['null'] : valueLines(answer)),
      },
    ],
  },
  {
    word: 'value',
    questions: [8, 11, 14, 15, 25, 26, 27, 28],
    path: true,
    forms: [
      {
        usage: 'value <path> [modifier=context …]',
        export: 'resolveValue',
        run: ({ system }, args) => system.resolveValue(args.path!, modeOf(args)),
        print: valueLines,
      },
      {
        word: 'across',
        usage: 'value <path> across',
        pairs: false,
        export: 'getModes, resolveValue',
        // A mode the core throws for gives a row with its error third, so the other modes still print.
        run: ({ system, collection }, args) =>
          collection.getModes().map((mode) => {
            try {
              return [mode, system.resolveValue(args.path!, mode)];
            } catch (error) {
              return [mode, undefined, messageOf(error).join(' ')];
            }
          }),
        print: (rows) =>
          table(
            rows.map(([mode, value, error]: [string, unknown, string?]) => [
              mode,
              error === undefined ? JSON.stringify(value) : `error: ${error}`,
            ]),
          ),
        fails: (rows) => rows.some((row: unknown[]) => row.length === 3),
      },
      {
        word: 'how',
        usage: 'value <path> how',
        export: 'contextsOf',
        run: ({ resolver }, args) => resolver.contextsOf(args.path!),
        print: (a) => [
          a.path,
          ...Object.entries(a.chains).flatMap(([property, chain]: [string, any]) => [
            `  ${property}`,
            ...chain.links.flatMap((link: any) => [
              `    link ${link.modifier} at ${link.path}`,
              ...Object.entries(link.steps).flatMap(([context, step]) => {
                const [first, ...more] = stepLines(step);
                return [`      ${context}: ${first}`, ...indent(more, '        ')];
              }),
            ]),
            ...(chain.links.length === 0 ? ['    (no links)'] : []),
            `    base: ${valueLines(chain.base)[0]}`,
            `    holes: ${chain.holes.length ? JSON.stringify(chain.holes) : '(none)'}`,
          ]),
          `  generated: ${listLine(a.generated.map((g: any) => g.path))}`,
          `  non-factorable: ${listLine(a.nonFactorable.map((n: any) => `${n.path} ${n.property}`))}`,
        ],
      },
      {
        word: 'how=',
        usage: 'value <path> how modifier=context …',
        export: 'valueAt',
        refuses: wrongInput,
        run: ({ resolver }, args) => resolver.valueAt(args.path!, pairsOf(args.pairs)),
        print: valueLines,
      },
    ],
  },
  {
    word: 'type',
    questions: [12, 13],
    path: true,
    forms: [
      {
        usage: 'type <path> [modifier=context …]',
        export: 'resolveToken',
        refuses: wrongMode, // `resolveToken` reads no mode for the collection's name alone
        run: ({ system }, args) => system.resolveToken(args.path!, modeOf(args))?.$type,
        print: (answer) => [answer || '(none)'],
      },
    ],
  },
  {
    word: 'refs',
    questions: [16, 17, 18, 19, 20, 24],
    path: true,
    forms: [
      {
        usage: 'refs <path> [modifier=context …]',
        export: 'referencesOf',
        run: ({ system }, args) => system.referencesOf(args.path!, modeOf(args)),
        print: (refs) =>
          linesOrNone(refs.map((r: any) => `${r.at === '' ? '(whole value)' : r.at} -> ${r.to}${r.interpolated ? ' (interpolated)' : ''}`)),
      },
      {
        word: 'depends',
        usage: 'refs <path> depends',
        pairs: false,
        export: 'dependsOn',
        run: ({ resolver }, args) => resolver.dependsOn(args.path!),
        print: (a) => [`direct: ${listLine(a.direct)}`, `through: ${listLine(a.through)}`],
      },
    ],
  },
  {
    word: 'parts',
    questions: [30, 31, 32, 33, 34, 35],
    path: true,
    forms: [
      {
        usage: 'parts <path> [modifier=context …]',
        export: 'partsOf',
        run: ({ collection }, args) => collection.partsOf(args.path!, modeOf(args)),
        print: ({ parts, rest, restExists, component }) => [
          ...table(parts.map((p: any) => ['part', p.at, `${p.key} (${p.axis})`, p.spelling])),
          ...parts.map((p: any) => `twin along ${p.axis}: ${p.twin}${p.twinExists ? '' : ' (not there)'}`),
          `rest: ${rest}${restExists ? '' : ' (not there)'}`,
          `component: ${component ?? '(none)'}`,
        ],
      },
      {
        word: 'vocabulary',
        usage: 'parts <group> vocabulary [modifier=context …]',
        export: 'vocabularyAt',
        run: ({ collection }, args) => collection.vocabularyAt(args.path!, modeOf(args)),
        print: (vocabulary) =>
          linesOrNone(
            Object.entries(vocabulary).flatMap(([axis, values]: [string, any]) => [
              axis,
              ...indent(table(Object.entries(values).map(([key, spelling]) => [key, String(spelling)]))),
            ]),
          ),
      },
      {
        word: 'axes',
        usage: 'parts <group> axes [modifier=context …]',
        export: 'axesOf',
        run: ({ collection }, args) => collection.axesOf(args.path!, modeOf(args)),
        print: (axes) => linesOrNone(axes.map((a: any) => `${a.axis}: ${a.values.join(', ')}`)),
      },
      {
        word: 'group',
        usage: 'parts <group> group [modifier=context …]',
        export: 'partAt',
        refuses: wrongMode, // `partAt` reads no mode for a top-level group, which is never a part
        run: ({ collection }, args) => collection.partAt(args.path!, modeOf(args)),
        print: (part) =>
          part === null
            ? ['not a part']
            : [`${part.key} (${part.axis})  ${part.spelling}`, `twin: ${part.twin}${part.twinExists ? '' : ' (not there)'}`],
      },
    ],
  },
  {
    word: 'applies',
    questions: [36],
    path: true,
    forms: [
      {
        usage: 'applies <component> [axis=value …]',
        export: 'applies',
        refuses: wrongPair,
        run: ({ collection }, args) => collection.applies(args.path!, pairsOf(args.pairs)),
        print: (answer) => linesOrNone(table(Object.entries(answer).map(([key, path]) => [key, String(path)]))),
      },
    ],
  },
  {
    word: 'check',
    questions: [29],
    path: false,
    forms: [
      {
        usage: 'check',
        pairs: false,
        export: 'check, resolveToken, load',
        run: (loaded) => ({
          ...loaded.collection.check(),
          changingTypes: changingTypes(loaded),
          collisions: loaded.load.collisions,
          notLookedAt: notLookedAt(loaded),
        }),
        // These lists say what is wrong with the tokens. The two of types that differ are notes, and collisions are
        // load's advisory report: none of the three fails, and neither does the line on what was not looked at.
        fails: ({ incomplete, holes, nonFactorable, sameCssName, unresolvable, uncomputable }) =>
          incomplete.length + holes.length + nonFactorable.length + sameCssName.length + unresolvable.length + uncomputable.length > 0,
        print: (
          {
            incomplete,
            holes,
            nonFactorable,
            sameCssName,
            unresolvable,
            uncomputable,
            mismatchedTypes,
            changingTypes,
            collisions,
            notLookedAt,
          },
          { folder },
        ) => [
          `incomplete: ${incomplete.length ? '' : '(none)'}`.trimEnd(),
          ...incomplete.map((t: any) => `  ${t.path}: no value in ${t.missingModes.join(', ')}`),
          `holes: ${holes.length ? '' : '(none)'}`.trimEnd(),
          ...holes.map(
            (h: any) =>
              `  ${h.path} ${h.property}: ${h.holes
                .map((c: any) =>
                  Object.entries(c)
                    .map(([m, v]) => `${m}=${v}`)
                    .join(' '),
                )
                .join(', ')}`,
          ),
          `non-factorable: ${nonFactorable.length ? '' : '(none)'}`.trimEnd(),
          ...nonFactorable.map((n: any) => `  ${n.path} ${n.property}: ${n.detail}`),
          `same-css-name: ${sameCssName.length ? '' : '(none)'}`.trimEnd(),
          ...sameCssName.map((s: any) => `  ${s.name}: ${s.paths.join(', ')}`),
          `unresolvable: ${unresolvable.length ? '' : '(none)'}`.trimEnd(),
          ...unresolvable.map((u: any) => `  ${u.path} in ${u.mode}: ${u.reference} (${u.reason})`),
          `uncomputable: ${uncomputable.length ? '' : '(none)'}`.trimEnd(),
          ...uncomputable.map((u: any) => `  ${u.path} in ${u.mode}: ${messageLines(u.reason).join(' ')}`),
          `mismatched-types: ${mismatchedTypes.length ? '' : '(none)'}`.trimEnd(),
          ...mismatchedTypes.map((m: any) => `  ${m.path} (${m.type}) extends ${m.extends} (${m.extendsType})`),
          `changing-types: ${changingTypes.length ? '' : '(none)'}`.trimEnd(),
          ...changingTypes.map(
            (c: any) => `  ${c.path}: ${c.types.map((t: any) => `${t.type || '(none)'} in ${t.modes.join(', ')}`).join('; ')}`,
          ),
          `collisions: ${collisions.length ? '' : '(none)'}`.trimEnd(),
          // A set copied from another document is named `<file>#<name>`, by the file's absolute path. One of the document's
          // own is named as written, which may start with a slash too.
          ...collisions.map(
            (c: any) =>
              `  ${c.path} in ${c.set === undefined ? `${c.modifier}=${c.context}` : `set ${isAbsolute(c.set) && c.set.includes('#') ? relative(folder, c.set) : c.set}`}: ` +
              `${c.files.map((f: string) => relative(folder, f)).join(', ')}${c.redundant ? ' (redundant)' : ''}`,
          ),
          ...(notLookedAt ? [`not-looked-at: ${notLookedAt}`] : []),
        ],
      },
    ],
  },
  {
    word: 'css',
    questions: [37, 38, 39],
    path: true,
    forms: [
      {
        usage: 'css <path>',
        pairs: false,
        export: 'cssPropertyNameOf',
        run: ({ system }, args) => system.cssPropertyNameOf(args.path!),
        print: (answer) => [answer],
      },
      {
        word: '--',
        usage: 'css <--property> <modifier>',
        pairs: false,
        export: 'cssLinkName',
        refuses: wrongLink,
        run: (_, args) => cssLinkName(args.path!, args.rest[0]),
        print: (answer) => [answer],
      },
    ],
  },
];

/**
 * The form a query line asks for: the plain form, or the one the word after the path names (`across`, `how`,
 * `depends`, `vocabulary`, `axes`, `group`), `how` with pairs for the late-bound value, an attribute name starting
 * `$` for `paths`, a modifier for `css`. None, for a word no form has.
 */
export function formOf(command: Command, args: Args): Form | undefined {
  const [word] = args.rest;
  const key =
    word === undefined
      ? undefined
      : word.startsWith('$')
        ? '$'
        : command.word === 'css'
          ? '--'
          : word === 'how' && args.pairs.length > 0
            ? 'how='
            : word;
  return command.forms.find((form) => form.word === key);
}

export const messageOf = (error: unknown): string[] => messageLines(error instanceof Error ? error.message : String(error));
