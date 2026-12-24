# @toghen/query — Specifications

> **Audience:** developers changing `toghen-query`. How to use it is in [guide.md](./guide.md). The rulings and what was rejected are in [decisions.md](./decisions.md). The questions it asks are the core's question set, in [lib's specs](https://codeberg.org/Toghen/lib/src/branch/main/specs.md#the-questions-the-core-answers).

---

## Purpose

`toghen-query` (`@toghen/query`) is a command line that asks the core a question and prints the answer. It is the playground of the core: the place where a person sees what `@toghen/lib` says, and where a test pins it.

It exists to show what the core answers, and where it is thin. It has one command for each of the core's nine questions, and the core answers every one. A question the core cannot answer gets no form here: filling a gap means adding to the core, never to this package.

## The one rule

**Every answer is exactly one call to one public `@toghen/lib` export, then printing.**

A command has forms, picked by the word after the path (`value <path> across`, `value <path> how`). Each form is one call. The package computes no semantics. It does not walk a value, slice a path beyond splitting the query line, or compare two modes, but for the types in `check` (below). If a command seems to need that, the core is missing a question, and the question goes to the core first.

Why: a consumer that re-derives what the core should answer hides the gap. The core review found the same derivation written twice in two adapters. A playground that computed would add a third copy, and its green output would say the core was complete. A playground that only asks cannot be wrong about the core. It can only show what the core says.

Three forms read more than one export. Each says so in its last line.

- `system` prints the loaded document's plain getters side by side: the name, the declared version, the modifiers with their contexts and defaults, the modifiers' names in declared order and in the order they win in, the modes, the default mode, the number of paths. With a map, it adds what `load` returned about it.
- `check` prints the collection's `check` and, beside it, the collisions `load` returned. The core's question set names `load` among the answerers of the `check` question. It also asks `resolveToken` for the type of each token in each mode, and lists a token that has more than one. This is the one place that compares two modes: the core has no export that says it, and the comparison reads type names the core gave and nothing else. A mode the core throws for gives no type and is passed over, since the core's `check` lists it already. So a token whose other type makes its value uncomputable is listed as `uncomputable` alone.
- `value <path> across` calls `resolveValue` once for each mode that `getModes` lists. It prints the rows and compares none. It is the one admitted bend: the core has no export for one token in every mode. A mode the core throws for gets a row with the core's error, and the other rows still print. With `--json`, a row is `[mode, value]`, or `[mode, null, message]` for a mode the core threw for.

Two exports take a word that names nothing. `applies` answers as if a wrong pair of the selection were not there, and `cssLinkName` joins any two strings. So the command first asks the core what the document has, and refuses a word that is not in the list:

- For `applies`, the axes and values of the vocabulary in force at the component (`vocabularyAt`), and at the tokens below it, because a part may declare an axis for the parts nested in it.
- For `css <--property> <modifier>`, the custom property of every token (`cssPropertyNameOf`), in whichever mode it has a value. Each is asked by its lookup path, because a document may have a group named like itself. Then the document's modifiers (`getModifiers`), and, for a word that is none of them, the axes in force at the token (`vocabularyAt`), because `cssLinkName` names a folded axis's link too.

Three more forms ask first whether the core knows the contexts named. The error is then the core's own, as in every form that takes a mode.

- `parts <group> group` and `type` ask `modeNamed`. `partAt` for a top-level group, which is never a part, and `resolveToken` for the collection's name alone answer before they read the mode.
- `value <path> how modifier=context …` asks `getModeName` for each pair. The input of `valueAt` holds one context for each modifier, so the first of two pairs with one name never reaches it.

The refusal is not an answer, so the rule holds: an answer is still one call. The check compares a word with the names the core gives, and nothing more.

### Exit codes

The [guide](./guide.md#exit-codes) lists the codes. These are the rules behind them.

- **0 and 1 say whether the question was answered.** 1 is for a query the core threw for, a word the command refuses, a usage error, and a word that is no command. `help` is answered as a usage and exits 0.
- **An answer can be a failure.** A form says so, and two do. `check` fails when the collection's `check` lists any `incomplete`, `holes`, `nonFactorable`, `sameCssName`, `unresolvable` or `uncomputable` entry. `value … across` fails when the core threw for any mode, as a query the core threw for does. The two lists of types that differ, `mismatchedTypes` and `changingTypes`, are notes and do not fail it. Collisions do not fail `check` either, because `load` reports them as advice, the last source still winning ([lib's reference](https://codeberg.org/Toghen/lib/src/branch/main/reference.md#loadentry-options-promiseloadresult)).
- **What would not be read is refused.** A session would not ask a query given with `--session`, and only one of `--doc` and `--tokens` is read. Both are usage errors, as a flag the command does not know is.
- **2 says that nothing could be asked.** No document was given, or a load threw. The line that says why is the core's, or, for the overrides map and the build, this package's. For token files that share no folder, only the advice that ends it is this package's ([Loading](#loading)). No usage follows it, since the arguments were read.
- **The prompt exits 0, whatever it answered.** A session exits by whether its replay equals the file.
- **A reader that closes early, as `head` does, changes none of this.** What it did not take is dropped in silence, and a prompt ends. Any other failed write ends the command with exit 1.

The command sets `process.exitCode` and never calls `process.exit`, which drops what a pipe has not taken yet: an answer over 64 KB would arrive cut on macOS.

The exit codes compute no semantics. The code reads the kind of answer `ask` already sorts every answer into, and, for `check`, whether those six lists of the core are empty, and, for `across`, whether the core threw for a row. A session holds no exit code, so the codes are held by `test/ways-in.test.ts`, which runs the command as a process.

The query's words are those from the first word that is not a flag on, except the command's own flags, which may follow the query. So a custom property, which starts `--`, is a word of a `css` query. A `name=value` pair, in a query or in `--build`, splits at its first `=`, and the core is handed the rest as written. Splitting the command line is parsing, as splitting the query line is.

The query line is split at the spaces outside double quotes, and the quotes are taken off, so a name that holds a space is one word. A quote left open is refused before a command is looked for, with exit 1. There is no escape: a name that holds a double quote cannot be asked for. The shell takes its own quotes off, so the command puts them back around a word that holds a space, or is empty, and has no quote in it. The first word is left as it came: no command holds a space, so a first word with one is a query line, or the start of one.

A path goes to the core as typed. The core's one-collection shorthand reads a path without its collection, so the package adds nothing to a path.

## What it must not do

1. **Import an adapter, or know a target.** No CSS name, selector or custom property. No Figma collection, mode or limit. The core's `cssPropertyNameOf` is a core export and is asked like any other.
2. **Write any file** except a session it was asked to update, and only when `UPDATE_SESSIONS=1` is set in the test. The command line reads the paths it is given and writes nothing.
3. **Answer what the core does not.** A question without a core export has no form here.

`test/purity.test.ts` guards the first by checking that `@toghen/lib` is the only dependency and that `src/` never says `postcss`, `figma` or `culori`.

## Loading

- `--doc <file>`: the core's `load`, with a reader that reads files. File references are followed as the core follows them. A file the reader cannot read fails with Node's reason, without the path Node appends to it: the core's message names the file already.
- `--tokens <file> [--tokens <file> …]`: bare token files, the flag once for each file, made absolute and handed to the core's `load` as a list. A word after a file starts the query, because a file name and a command word cannot be told apart without guessing. The core wraps them in a one-set resolver document. The core names the collection after the folder the files have in common. When they share none but the root, it asks its caller for `options.name`. The command has no such option, so in place of that advice it says what its user can do: put the files under one folder, or name them in a resolver document.
- `--overrides <file>`: a JSON file, parsed and handed to `load` as `options.overrides`. A file that cannot be read, is not JSON or does not hold an object is refused here, by its name, in the words the core uses for a document: the core never sees the file. The package does nothing to its keys or values. The core resolves a relative value against the document that holds the reference.
- `--build sum`: `resolveContextsToDesignSystem`. The default.
- `--build product`: `resolveAllToDesignSystem`.
- `--build modifier=context,…`: `resolveToDesignSystem`, one combination as a one-mode system.
- Any other build is refused before the document is read, in `--build` as in a session's `@build`. The core would take a misspelt `product` for the name of a modifier, so this package names the build, and the three forms it may have.

The loaded document gives one collection. Its name is the first of `getCollectionNames`.

The loaded state keeps `load`'s whole result beside the resolver, the system and the collection, because `system` and `check` print parts of it. It also keeps the folder of the entry, the document or the first token file: `load` returns absolute paths, and the printers write them relative to that folder, so a session prints the same on every machine.

## The commands

The table is in `src/commands.ts`, one entry for each command: the word, the questions it absorbs (by the numbers of section 5 of the [core review](https://codeberg.org/Toghen/lib/src/branch/main/core-review.md)), and its forms. Each form has the word that picks it, the export, the call and the printer. `help` prints every form.

| Command | Form | Core export |
|---|---|---|
| `system` | `system` | `name`, `getDeclaredVersion`, `getModifiers`, `getModes`, `getDefaultMode`, `getAllPaths`, `load` |
| `paths` | `paths [group] [modifier=context …]` | `childrenOf` |
| | `paths <group> <$attribute> [modifier=context …]` | `getGroupAttribute` |
| `value` | `value <path> [modifier=context …]` | `resolveValue` |
| | `value <path> across` | `resolveValue`, for each mode of `getModes` |
| | `value <path> how` | `contextsOf` |
| | `value <path> how modifier=context …` | `valueAt` |
| `type` | `type <path> [modifier=context …]` | `resolveToken` |
| `refs` | `refs <path> [modifier=context …]` | `referencesOf` |
| | `refs <path> depends` | `dependsOn` |
| `parts` | `parts <path> [modifier=context …]` | `partsOf` |
| | `parts <group> vocabulary [modifier=context …]` | `vocabularyAt` |
| | `parts <group> axes [modifier=context …]` | `axesOf` |
| | `parts <group> group [modifier=context …]` | `partAt` |
| `applies` | `applies <component> [axis=value …]` | `applies` |
| `check` | `check` | `check`, `resolveToken` for each token and mode, `load` |
| `css` | `css <path>` | `cssPropertyNameOf` |
| | `css <--property> <modifier>` | `cssLinkName` |

A word after the path that no form has is a usage error, which prints the command's forms. So is a `name=value` pair given to a form that reads none: `system`, `value … across`, `refs … depends`, `check` and both forms of `css`. So is a word the call would not use: a second word after the path, which no form reads, and a path given to `system` or `check`, or to `help`. An answer that dropped it would read as an answer to it.

## Printing

A command's printer turns what the core returned into lines of text. It decides nothing. A value is one line of JSON when it is short, and indented lines when it is not. A string is printed as it is, unless a session would misread it: when it is blank, holds a line break, or starts with `#` or `>`, it is printed as JSON, on one line. A list is one item a line, or `(none)`. An error prints its message as the core gave it, on one line, after `error: `. The order is the order the core gives, so an answer is the same every time. No printer emits a blank line, because a session reads a blank line as the gap between two answers.

Every answer ends with a line `— <export>`, the export the form called. A usage error has no such line, because no export gave it, and neither has a refusal of the command's own ([The one rule](#the-one-rule)).

### Where the lines of `system` and `check` come from

The table leaves out two kinds of line: in `system`, the answer of one plain getter, and in `check`, the list of the collection's `check` that has the line's name.

| Line | Core answer |
|---|---|
| `modifiers as declared` | `getModifiers()`, the names in declared order |
| `modifiers in the order they win, the last winning` | `getModifiers('precedence')`, the names |
| `overrides hash` | `load(…).overrides.hash` |
| `overrides unused` | `load(…).overrides.unused` |
| `overridden`, one line per read | each entry of `load(…).reads` whose `overridden` is true: its `ref`, `holder` and `location` |
| `same-css-name`, one line per name | each entry of `check().sameCssName`: its `name` and its `paths`, in document order |
| `unresolvable`, one line per token and mode | each entry of `check().unresolvable`: its `path`, its `mode`, the `reference` that failed and the `reason`, in the core's order |
| `uncomputable`, one line per token and mode | each entry of `check().uncomputable`: its `path`, its `mode` and the `reason`, the core's error, in the core's order |
| `mismatched-types`, one line per group | each entry of `check().mismatchedTypes`: its `path` and `type`, and the group it `extends` with its `extendsType`, in the core's order |
| `changing-types`, one line per token | each token for which `resolveToken(…).$type` is not one in every mode of `getModes()`: its path, and each type with its modes |
| `collisions`, one line per collision | each entry of `load(…).collisions`: its `path`, its `set` or `modifier` and `context`, its `files`, and `redundant`. The core names a set copied from another document `<file>#<name>`, and the file is written relative, as the `files` are. A set of the document's own is written as it is named |

The lines about the map are printed only when one was given, which is when `load` returns `overrides`.

## The session format

A session is read line by line.

- `> ` starts a query. The lines beneath it, up to the next `>`, `#`, blank line or the end, are its answer. A printer never writes a blank line, so a blank line always ends an answer.
- `# ` is a comment, kept with what follows it.
- `@` starts a source line when no answer is open: `@doc <path>`, `@tokens <path> …`, `@overrides <path>`, `@build <how>`. A path is relative to the session file, unless it starts with `@`: then it names a file inside a package, such as `@toghen/lib/example/ds.resolver.json`, and is resolved through that package. Any other `@` word is an error.
- Consecutive source lines are one run. A run, before the first query or between blocks, sets the source for the queries beneath it, and the next query loads again. A run that names `@doc` or `@tokens` starts from the build alone: the document, the token files and the map are dropped unless the run restates them. A run of `@overrides` or `@build` alone changes that one thing.
- Before any run, the source is what the command line gave with `--session`, and with no document at all the running example.

`replay` writes every item back in one form: blocks separated by a blank line, and the source lines where they stood. A comment, or a run of source lines, followed by a blank line is a block of its own; one followed by a query belongs to the query's block.

## How sessions serve the docs

A session is the spec, and its answers are the golden files.

- It is a transcript, so a reader sees a question and the core's answer together. The [guide](./guide.md) quotes real sessions, and a change in the core shows in a session before it shows in a doc.
- `test/sessions.test.ts` replays every file under `sessions/` against the running example, or the documents its source lines name, and compares exactly. `UPDATE_SESSIONS=1` rewrites the answers in place, as the core's example test does with `UPDATE_EXAMPLE=1`.
- The `applies` session holds the token that applies under a selection, as the core rules it, and the refusal of a pair that names no value or no axis.
- The `defects` session asks the three behaviours the core review called defects, and holds the answers the core gives since the fixes. The synthetic document it asks is in `sessions/fixtures/`.
- The `a-broken-document` session asks a synthetic document with a reference to no token, extensions overridden in part, a token one context alone defines and a dimension that refers to a text no dimension can hold: the document-wide check, which lists the dangling reference and the value that cannot be computed in each mode, the errors of the two, and the token one context defines, across every mode, with the core's error on the rows it throws for.
- The `defects` session's fixture also has a token two sources of one set give a `$value`, so its `check` shows a collision.
- The `same-css-name` session asks a synthetic document with two dimension tokens, `space.a.b` and `space.a-b`, whose paths give one custom-property name: its `check` lists the name and both paths.
- The `references-to-nothing` session asks a synthetic document whose only faults are references that do not resolve: a colour, a shadow's colour, a loop of two tokens, and an accent broken in the dark context only. Its `check` lists each in every mode it fails in, and `css` refuses a path that names no token.
- The `copied-set` session asks a synthetic overlay that copies the set of the `defects` fixture holding that collision: its `check` names the set by its file, relative to the overlay's folder.
- The `strings` session asks a synthetic document whose descriptions hold a paragraph break, a line break, a first `#` or `>`, and nothing at all: each is printed as JSON, so the session still reads back.
- The `overlay-and-map` session asks the running example three ways: the base, the overlay `ds.warm.resolver.json`, and the base read with `warm.overrides.json`. It is the one session that changes its source mid-way.
- The `names-with-spaces` session asks a synthetic document in which a group, a token, a modifier and a context have a space in their names, and holds the refusal of a quote that is not closed.
- The `context-named-default` session asks a synthetic document whose modifier `contrast` has the contexts `high`, the default one, and `default`: `contrast=default` answers with that context's own value.
- The `extends-root-and-ref` session asks a synthetic document in which a group extends another, a group holds a `$root`, and a token and a group are given by a `$ref`. It holds that an inherited token is a reference to the one it comes from, and that `$root` after a space is refused as an attribute.
- The `types-that-differ` session asks a synthetic document with nothing wrong, in which a group of colours extends a group of dimensions, and a fill is a colour in light and a gradient in dark: its `check` prints both notes, and lists a token that takes its type from that fill too.

The running example is in [lib's `example/` folder](https://codeberg.org/Toghen/lib/src/branch/main/example/). The core cannot depend on this package, so the core keeps its own unit tests and its own example test.

## Not designed

- A script runner, or any way to run the core's API with the user's own code. See [decisions.md](./decisions.md).
- A page in a browser. See [decisions.md](./decisions.md).
- Commands beyond the nine. A new question enters the core first, then gets a form here.
