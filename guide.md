# @toghen/query — Guide

`toghen-query` asks the core of Toghen a question and prints the answer. It is for a person who wants to see what the core says about a token, a mode or a component, and for a contributor who wants to pin that answer in a test. It does not compute anything itself. The reason is in [specs.md](./specs.md).

The examples use the [running example](https://codeberg.org/Toghen/lib/src/branch/main/model.md#the-running-example), the document `ds`, which lives in [lib's `example/` folder](https://codeberg.org/Toghen/lib/src/branch/main/example/). The words for tokens, modes and parts are in the model's [glossary](https://codeberg.org/Toghen/lib/src/branch/main/model.md#glossary).

## Contents

- [Run it](#run-it)
- [Three ways in](#three-ways-in): one query, a prompt, a session file, and the [exit codes](#exit-codes)
- [The query line](#the-query-line)
- [The commands](#the-commands): the table, [what `system` and `check` print](#what-system-and-check-print), and [what `check` sees under each build](#what-check-sees-under-each-build)
- [What an answer looks like](#what-an-answer-looks-like): plain text, a path that names nothing, and [JSON](#json-output)
- [Flags](#flags)
- [A session file](#a-session-file): the format, [pinning your own answers](#pin-your-own-answers), and [this repository's sessions](#the-sessions-of-this-repository)

## Run it

The package asks for Node 24. There are three places to run it from:

| Where | Set up | The command |
|---|---|---|
| In your project | `pnpm add -D @toghen/query @toghen/lib` | `pnpm toghen-query <arguments>` |
| Anywhere, without installing | nothing | `npx @toghen/query <arguments>` |
| In a clone of this repository | `pnpm install` | `pnpm query <arguments>` |

The examples below are written for a project. In the other two places, put that row's command where `pnpm toghen-query` stands. With npm in place of pnpm, it is `npx toghen-query`.

The examples read the running example from `node_modules/@toghen/lib/example/`, which is why the first row adds `@toghen/lib` by name: pnpm keeps a dependency of a dependency out of that folder. `npx` leaves no such folder behind, so there you name a document of your own.

`pnpm query` runs the source, and pnpm writes two lines of its own above the answer, and one beneath it when the exit code is not 0. `pnpm -s query` leaves them out.

## Three ways in

All three use the same loop: read one query, ask the core, print the answer.

**One query on the command line.**

```sh
pnpm toghen-query --doc node_modules/@toghen/lib/example/ds.resolver.json value button.backgroundColor
```

```text
{"colorSpace":"srgb","components":[1,1,1],"hex":"#ffffff"}
— resolveValue
```

The flags may stand before or after the query. From the query's first word on, a word starting `--` is the query's unless it is one of the [flags](#flags), so `css --surface-raised theme` is a query of three words. After `--`, every word is the query's.

**A prompt.** Give no query. The prompt is `query>`. It reads one query a line, and skips a blank line and a line starting `#`. Type `help` for the commands. Type `exit` or `quit`, or press Ctrl-D, to leave.

```sh
pnpm toghen-query --doc node_modules/@toghen/lib/example/ds.resolver.json
```

```text
query> type button.backgroundColor
color
— resolveToken
query> exit
```

Input that is piped in works the same way, without the prompt text.

**A session file, replayed.**

```sh
pnpm toghen-query --session node_modules/@toghen/query/sessions/parts.session
```

In a clone the file is `sessions/parts.session`. The command prints the transcript again with the answers the core gives now, always as plain text.

### Exit codes

| Code | When |
|---|---|
| 0 | An answer, or `help`. A prompt, whatever it answered. A session whose replay equals its file. |
| 1 | An `error:`, the core's or the command's own. A usage error. A word no command has. An `across` with a row the core threw for. A `check` that lists anything but notes: `mismatched-types`, `changing-types` and `collisions`. A session whose replay differs from its file. |
| 2 | Nothing could be asked: no document was given, a file could not be read, or the document, the overrides map, the build or a line of the session file was refused. |

So `pnpm toghen-query --doc <your document> check` can stop a CI step on its own. Add `--build product` to have it read every combination of contexts: with the default build, a fault that shows only where two contexts meet [can pass](#what-check-sees-under-each-build), and `check` prints a line that says so.

Types that differ do not fail `check`: the document loads, and CSS can write it if it can write each of the types, which a gradient is not. Collisions do not either: `load` reports them as advice, the last source still winning. A step that should stop on them too reads the output for a `mismatched-types:`, `changing-types:` or `collisions:` line with entries beneath it. `--json` exits as the plain text does.

A flag the command does not know, a flag without its value, `--doc` with `--tokens`, and a query with `--session` are usage errors. They print an `error:` line and the usage on stderr. Code 2 prints an `error:` line alone, on stderr too.

A reader that closes early, as in `toghen-query … | head`, changes no code. What it did not take is dropped.

## The query line

A query is one line: a question word, a path, perhaps a word that picks a form, and any `modifier=context` pairs.

```text
value button.hover.backgroundColor theme=dark
value button.hover.backgroundColor across
value button.hover.backgroundColor how theme=dark density=compact
```

- The **question word** picks the command. There are nine, one for each of the core's questions: [the commands](#the-commands). `help` lists every form.
- The **path** goes to the core as typed. Write it as it stands inside braces in a token file, without the collection: the document has one collection, and the core [puts its name in front](#a-path-written-with-its-collection).
- A **form word** after the path picks another way to ask: `across`, `how`, `depends`, `vocabulary`, `axes`, `group`, an attribute name starting `$`, and for `css` the name of a modifier or an axis.
- A **`modifier=context` pair** names a context. It splits at its first `=`: all that follows is the context's name, which the core checks. When a modifier or an axis is given twice, the last one counts, and each must name something. What the pairs are for depends on the form:
  - Where a form takes a mode, the pairs together name it: `theme=dark density=compact`. The core refuses a mode it does not know, or that was not built, whatever the path.
  - With `value … how`, they are the contexts of the late-bound value: the value worked out for the contexts you name, though no build made that mode.
  - With `applies`, an `axis=value` pair is the selection. A pair whose axis or value the component's vocabulary does not have is refused.
  - A form that reads no pair, `system`, `across`, `depends`, `check` or `css`, refuses one as a usage error.
- A **word the form would not use** is a usage error too: a second word after the path, as in `value button.backgroundColor across foo`, or any word after `system`, `check` or `help`.
- The core reads **`$root`**, the token a group holds for itself, as the last segment of a path: `value color.brand.$root`. In a shell, write it in single quotes. After a space, as in `paths color.brand $root`, it stands where an attribute does, and the core refuses it: it is a token.

### A name that holds a space

Words are split at spaces, so a name that holds one goes in double quotes, on the command line, at the prompt and in a session alike:

```text
value "brand colors.dark blue" "color scheme=high contrast"
```

- The quotes may stand around a whole word or a part of it (`"color scheme"="high contrast"`), and are taken off.
- On the command line the quotes you write for the shell are enough, single or double: a word after the first that reaches the command with a space in it is one word.
- A query given as one shell word is read as a line, with quotes of its own: `'value "brand colors.dark blue"'`.
- A quote that is not closed is an `error:`.
- There is no way to write a double quote itself, so a name that holds one cannot be asked for.

### A path written with its collection

A lookup path is the path with the collection's name in front, `ds.button.backgroundColor`. `refs` prints paths so, and so do some of the core's messages. The collection's name has a hyphen where the document's has a dot, `Kit 2-0` for `Kit 2.0`. Not every form reads such a path, because some take the collection's name for the path's first group:

| Form | What it answers for a lookup path |
|---|---|
| `value <path>`, `value … across`, `type`, `refs <path>`, `css <path>` | The same as without the collection |
| `value … how`, `refs … depends` | An `error:`, no such token |
| `paths`, `applies`, `parts … axes` | `(none)`, and `null` for an attribute. `applies` refuses a pair whose axis the component itself declares |
| `parts <path>`, `parts … group` | An answer that looks right, with the rest and the twins `(not there)` |
| `parts … vocabulary` | The vocabulary of the document's root, whatever the group's own is |

## The commands

`help` prints every form from the code. The nine commands are [the nine questions the core answers](https://codeberg.org/Toghen/lib/src/branch/main/specs.md#the-questions-the-core-answers). The numbers that `help` and `--json` show are those of an earlier, longer list of questions, which [lib's decisions](https://codeberg.org/Toghen/lib/src/branch/main/decisions.md#ruled-the-core-answers-nine-questions-21-october-2026) map to the nine.

| Command | Asks | Core export |
|---|---|---|
| `system` | The modifiers, their contexts and defaults, their declared order and the order they win in, the modes built, the default mode; with a map, its hash, its unused keys and the reads it changed | the document's plain getters, side by side, and `load` |
| `paths [group] [pairs]` | What lies under a group, each marked token or group | `childrenOf` |
| `paths <group> $attribute [pairs]` | What a group declares | `getGroupAttribute` |
| `value <path> [pairs]` | The value, or a member's | `resolveValue` |
| `value <path> across` | One row per mode, with the core's error on a row it throws for | `resolveValue`, for each mode of `getModes` |
| `value <path> how` | The chain: what each context says, and which definition applies | `contextsOf` |
| `value <path> how <pairs>` | The value under contexts no build made, late bound | `valueAt` |
| `type <path> [pairs]` | Its type | `resolveToken` |
| `refs <path> [pairs]` | What it refers to, member by member | `referencesOf` |
| `refs <path> depends` | Which modifiers it depends on, directly and through references | `dependsOn` |
| `parts <path> [pairs]` | The parts it passes through, its twins, its rest and its component | `partsOf` |
| `parts <group> vocabulary [pairs]` | The vocabulary in force | `vocabularyAt` |
| `parts <group> axes [pairs]` | The axes and values below it, in precedence order | `axesOf` |
| `parts <group> group [pairs]` | The part the group is | `partAt` |
| `applies <component> [axis=value …]` | Which token supplies each key under a selection | `applies` |
| `check` | What is wrong with the tokens, types that differ, and the collisions `load` found: [the lists](#what-system-and-check-print) | `check`, `resolveToken` for each token and mode, and `load` |
| `css <path>` | A token's custom property | `cssPropertyNameOf` |
| `css <--property> <modifier>` | A chain link's custom property | `cssLinkName` |

A token's value across contexts is a **chain**: one **link** for each modifier that has a say in it, and beneath them the value a set gives. `value <path> how` prints it, and an adapter may write each link as a custom property of its own. `css <--property> <modifier>` gives the name of that property. It takes the token's property as `css <path>` prints it, and a modifier the document has, or an axis of its parts, whose link is named in the same way. Any other is refused.

### What `system` and `check` print

`system` prints the modifiers twice more, by name: in the order the document declares them, and in the order they win in, a later one winning (`getModifiers('precedence')`). When a map was given, it adds the map's hash, its unused keys, and every read the map changed, as `<reference as written> in <document holding it> read from <file read>`:

```text
modifiers as declared: theme, density
modifiers in the order they win, the last winning: theme, density
…
overrides hash: 5784d4a9943c490c
overrides unused: (none)
overridden:
  roles.tokens.json in ds.resolver.json read from roles.warm.tokens.json
```

`check` prints nine lists, each with its entries beneath it or `(none)`. The first six say that something is wrong, and a `check` that lists any of them exits 1. The last three are notes:

| List | What is in it |
|---|---|
| `incomplete` | Tokens with no value in some mode |
| `holes` | Combinations of contexts in which nothing gives a token a property that it has in others, such as its `$value` or its `$description` |
| `non-factorable` | Tokens of whose `$extensions` a context gives only a part |
| `same-css-name` | Tokens whose paths give one custom-property name |
| `unresolvable` | Tokens whose references do not resolve in some mode |
| `uncomputable` | Tokens whose value cannot be computed in some mode |
| `mismatched-types` | Groups that state another type than the group they extend |
| `changing-types` | Tokens whose type changes between modes |
| `collisions` | Tokens that two sources of one set, or of one modifier context, both give a value |

`uncomputable` has a line for each value that cannot be computed, with the mode and the core's error:

```text
uncomputable:
  card.padding in low/light: Token "broken.card.padding" (mode "low/light"): '8px 12px' cannot be computed: …
```

The two notes on types give the types that differ. `changing-types` names the modes of each type, and writes `(none)` for no type. CSS can write such a token if it can write each of its types, which a gradient is not, and Figma cannot:

```text
mismatched-types:
  small (color) extends button (dimension)
changing-types:
  surface.fill: color in regular/light, compact/light; gradient in regular/dark
```

Only the modes that were built are compared, and a mode in which the token has no value or cannot be read is passed over: the lists above name it. `--json` gives the two as `mismatchedTypes` and `changingTypes`.

`collisions` holds what `load` reported. Each line names the path, the set or the `modifier=context`, the files in merge order (the last wins), and `(redundant)` when the values are equal as written:

```text
collisions:
  legacy.old in set base: defects.resolver.json, defects.legacy.tokens.json
```

Paths of files are printed relative to the folder of the document loaded, or of the first token file. A set copied from another document is named by its file too, as `defects.resolver.json#base`. `--json` keeps the absolute paths `load` returned.

A line `not-looked-at` follows the lists when the default build left combinations of contexts out. It is no list and fails nothing: see [what `check` sees under each build](#what-check-sees-under-each-build).

### What `check` sees under each build

`--build` says which modes are made, and `check` reads references, values and types in those modes only. Holes it finds over every combination, whatever the build. The default build makes the defaults and each context alone, so a fault that shows only where two contexts meet, such as dark and compact together, can pass:

- A reference that breaks only there, or a value that cannot be computed only there, is not listed, and `check` exits 0.
- A value that its type refuses only there, as when one context gives the type and the other the value, is not listed either. For some documents `check` exits 0, and for others it prints the core's `error:` and exits 1.

So where a document has two or more modifiers, a `check` that answers under the default build ends with a line that says what it did not look at. The exit code does not change, and `--json` gives the text as `notLookedAt`:

```text
not-looked-at: references, values and types where two contexts other than the defaults meet; --build product looks there
```

`--build product` makes every combination, and prints no such line. It lists the first kind, and refuses to load a document of the second, with exit code 2:

```sh
pnpm toghen-query --doc node_modules/@toghen/lib/example/ds.resolver.json --build product check
```

## What an answer looks like

Plain text, in the order the core gives. The last line names the core export that gave the answer. These are the shapes:

```text
color                                  an answer, then the export
— resolveToken

error: Mode 'theme=sepia' …            the core's own error, then the export
— resolveValue

error: Axis 'state' at 'button' has no value 'nope'. …   the command's own refusal of a word that names nothing, and no export

usage: value <path> [modifier=context …]   a word no form has: the command's forms, and no export
```

A string is printed as it is, unless it would break a transcript: a string that is blank, holds a line break, or starts with `#` or `>` is printed as JSON, quoted, on one line (`"First paragraph.\n\nSecond paragraph."`).

A path that names no token is not always an error:

| Command | For a path that names nothing | Exit code |
|---|---|---|
| `value`, `refs`, `css` | `error:` | 1 |
| `type`, `applies`, `paths`, `parts … axes` | `(none)`, and `null` for an attribute | 0 |
| `parts <path>`, `parts … group` | The rest and the twins `(not there)`, or `not a part` | 0 |
| `parts … vocabulary` | The vocabulary of the document's root | 0 |

So a script that must know whether a token exists asks `css <path>`, which fails for a path that names no token and for nothing else. `value` fails too for a token that has no value in the mode asked, or whose reference is broken.

### JSON output

`--json` prints one line of JSON for each answer instead: `{"questions":[12,13],"export":"resolveToken","answer":"color"}`, or `{"questions":[8,11,…],"export":"resolveValue","error":"…"}`. A refusal of the command's own is `{"error":"…"}`, a usage error is `{"usage":"…"}`, and a word no command has is `{"unknown":"…"}`.

`answer` holds what the core returned, as it is; for `type`, the token's type alone. It is missing when there is none, as for a path that names no token. Three forms put several calls together:

- `system`: an object with `name`, `version` when one is declared, `modifiers`, `precedence` (their names in the order they win), `modes`, `defaultMode`, `tokens` (how many the default mode has) and, with a map, `overrides`.
- `value … across`: a list with a row for each mode, `[mode, value]`, or `[mode, null, message]` for a mode the core threw for.
- `check`: [the core's `Check`](https://codeberg.org/Toghen/lib/src/branch/main/reference.md#check-check), with `changingTypes`, [`load`'s `collisions`](https://codeberg.org/Toghen/lib/src/branch/main/reference.md#load-entry-options-promise-loadresult) and, when there is that line to print, `notLookedAt` beside it.

The core answers every command. A question it cannot answer gets no command here until it can: the gap is filled in the core, and the package then asks.

## Flags

| Flag | What it does |
|---|---|
| `--doc <file>` | Loads a resolver document with the core's `load`, following every file it names. |
| `--tokens <file>` | Loads bare token files instead of a document. Repeat the flag for more files. See [below](#token-files-without-a-document). |
| `--overrides <file>` | Reads an overrides map, a JSON object, and hands it to the core's `load` as it is. See [below](#an-overrides-map). |
| `--build <how>` | `sum` (the default): the defaults and each context alone. `product`: every combination. `modifier=context,…`: one combination, as a one-mode system. Anything else is refused. [What `check` sees](#what-check-sees-under-each-build) depends on it. |
| `--json` | One line of JSON for each answer. |
| `--session <file>` | Replays a session file. |
| `--help` | Prints the usage. |

### Token files without a document

The core's `load` wraps the files of `--tokens` in a one-set resolver document, in the order given. The collection is named after the folder the files have in common. Files that share no folder but the root are refused: put them under one folder, or name them in a resolver document.

### An overrides map

A key of the map is a `$ref` as written in a document; its value is the file to read instead. The core resolves a relative value against the document that holds the reference, not against the folder you run the command in. A map that cannot be read, is not JSON or is not an object is refused by its name. See [Theme a system with a map](https://codeberg.org/Toghen/lib/src/branch/main/guide.md#theme-a-system-with-a-map).

## A session file

A session is a transcript. It is how the package is specified and how it is tested.

- A line starting `> ` is a query.
- The lines beneath it, until the next `>`, `#`, blank line or the end, are the expected answer.
- A line starting `# ` is a comment. A comment belongs to the query beneath it.
- A line starting `@` is a source line, unless it stands in an answer. There are four, and any other `@` word is refused. Each path is relative to the session file, or, when it starts with `@`, names a file inside a package, such as `@toghen/lib/example/ds.resolver.json`:
  - `@doc <path>`: the resolver document to ask.
  - `@tokens <path> …`: bare token files instead. Several on one line, or on several lines, are loaded in that order.
  - `@overrides <path>`: an overrides map, as `--overrides` reads it.
  - `@build <how>`: the build, as `--build` takes it.
- Source lines stand together, in a run, at the top of the session or between blocks. A run loads again, for the queries beneath it. With no source line before the first query, a session asks the document the command line gave with `--session`, or else the running example.
- A run that names a document or token files starts again: the document, the token files and the map before it are dropped, and only what the run says is loaded. To keep a map, write `@overrides` again in the run. The build is kept unless the run says another.
- A run of `@overrides` or `@build` alone changes that one thing, and keeps the document.
- A blank line separates blocks. A comment or a run of source lines followed by a blank line stands alone.

Replaying writes the source lines back where they stood, so a session on disk still equals its replay. This session asks a base document, then an overlay, then the base read with a map:

```text
@doc @toghen/lib/example/ds.resolver.json

> value surface.accent
{"colorSpace":"srgb","components":[0.102,0.4,0.902],"hex":"#1a66e6"}
— resolveValue

@doc @toghen/lib/example/ds.warm.resolver.json

> value surface.accent
{"colorSpace":"srgb","components":[0.902,0.4,0.102],"hex":"#e6661a"}
— resolveValue

@doc @toghen/lib/example/ds.resolver.json
@overrides @toghen/lib/example/warm.overrides.json

> value surface.accent
{"colorSpace":"srgb","components":[0.902,0.4,0.102],"hex":"#e6661a"}
— resolveValue
```

This is a whole session with no source line:

```text
# Two values of one axis in one path. The core refuses it, and the answer is its error as it gives it.
> parts button.hover.pressed.backgroundColor
error: Path 'button.hover.pressed.backgroundColor' nests two parts of axis 'state': 'hover' and 'pressed'. Give the group "com.toghen": { "css": { "parts": false } }, or rename a key.
— partsOf
```

### Pin your own answers

To hold what the core says of your own tokens, write a file with a `@doc` line and your queries, and leave the answers out:

```text
@doc tokens/kit.resolver.json

> value surface.accent
```

Then have the answers filled in. This first replay exits 1, since the file had none:

```sh
pnpm toghen-query --session my.session > filled.session
```

Read `filled.session`, and put it in place of `my.session`. From then on `pnpm toghen-query --session my.session` exits 1 when an answer changes. It prints the new transcript and does not say where it differs. `diff` does:

```sh
pnpm toghen-query --session my.session | diff my.session -
```

An answer changes too when a new version of this package prints something more, or in other words. After 0.4.1, two do:

- `check` under the default build ends with a line `not-looked-at` where the document has two or more modifiers.
- `value … how` says `read from <path>` where it said `falls through to <path>`.

So record a session that holds such an answer again: replay it into a new file as above, read the difference, and put the new file in its place.

### The sessions of this repository

`pnpm test` replays every file under [sessions/](./sessions/) and compares each with its replay, line for line. To write a new session here, write the queries and comments, then run:

```sh
UPDATE_SESSIONS=1 pnpm test
```

The answers are filled in, and the diff shows what the core said. Read the diff. A change in an answer is a change in the core.

The sessions that exist, with the synthetic documents they ask in `sessions/fixtures/`:

| Session | What it asks |
|---|---|
| [where-a-value-comes-from](./sessions/where-a-value-comes-from.session) | The button's background: its value, what it refers to, the chain of what it refers to, its dependencies, its type and its CSS names, and two links that name nothing |
| [across-contexts](./sessions/across-contexts.session) | One token in every mode, a combination the sum did not build, and the late-bound answer |
| [parts](./sessions/parts.session) | What lies under the button, the vocabulary of a group, a path's parts and twins, the button's axes, a group that is a part, and the error for two values of one axis |
| [applies](./sessions/applies.session) | Which token applies under a selection, and with none, and two pairs that name nothing |
| [defects](./sessions/defects.session) | Three behaviours the core review called defects, with the answers the core gives since they were fixed, and a collision in the check |
| [a-broken-document](./sessions/a-broken-document.session) | The document-wide check of a broken document, the error of a reference to no token, a token one context alone defines, in every mode, extensions a context overrides in part, and the error of a value that cannot be computed |
| [same-css-name](./sessions/same-css-name.session) | The document-wide check of two dimension tokens, `space.a.b` and `space.a-b`, whose paths give one custom-property name |
| [references-to-nothing](./sessions/references-to-nothing.session) | The document-wide check of references that do not resolve, a loop and one broken in one context only, and `css` for a path that names no token |
| [copied-set](./sessions/copied-set.session) | The document-wide check of an overlay, whose set copied from another document holds a collision |
| [strings](./sessions/strings.session) | Descriptions a transcript would misread if they were printed as they are, printed as JSON so that the session reads back |
| [overlay-and-map](./sessions/overlay-and-map.session) | The accent of a base, of an overlay in light and dark, and of the base read with a map; the map's hash and the read it changed. The one session that changes its source midway |
| [names-with-spaces](./sessions/names-with-spaces.session) | A group, a token, a modifier and a context whose names hold a space, in double quotes, and a quote that is not closed |
| [context-named-default](./sessions/context-named-default.session) | A context named `default` that is not its modifier's default one: `contrast=default` answers with that context's own value |
| [extends-root-and-ref](./sessions/extends-root-and-ref.session) | What a group inherits by `$extends`, each token a reference to the one it comes from; a group's own token `$root`, refused after a space; and a token and a group given by a `$ref` |
| [types-that-differ](./sessions/types-that-differ.session) | The document-wide check of a group of another type than the group it extends, and of tokens whose type changes with the theme, one of them through its reference: notes, on a document with nothing wrong |
