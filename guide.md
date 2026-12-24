# @toghen/query — Guide

`toghen-query` asks the core of Toghen a question and prints the answer. It is for a person who wants to see what the core says about a token, a mode or a component, and for a contributor who wants to pin that answer in a test. It does not compute anything itself. The reason is in [specs.md](./specs.md).

The examples use the [running example](https://codeberg.org/Toghen/lib/src/branch/main/model.md#the-running-example), the document `ds`, which lives in [lib's `example/` folder](https://codeberg.org/Toghen/lib/src/branch/main/example/).

## Run it

From npm, without a checkout:

```sh
npx @toghen/query <arguments>
```

Or from a clone of this repository, after `pnpm install`:

```sh
pnpm build
```

The command is `toghen-query`, built to `dist/main.js`. In the repository you can also run the source with `pnpm query <arguments>`.

## Three ways in

All three use the same loop: read one query, ask the core, print the answer.

**One query on the command line.**

```sh
toghen-query --doc node_modules/@toghen/lib/example/ds.resolver.json value button.backgroundColor
```

```text
{"colorSpace":"srgb","components":[1,1,1],"hex":"#ffffff"}
— resolveValue
```

The flags may stand before or after the query. From the query's first word on, a word starting `--` is the query's unless it is one of the flags below, so `toghen-query --doc ds.resolver.json css --surface-raised theme` asks for a link's custom property. After `--`, every word is the query's.

**A prompt.** Give no query. The prompt is `query>`. It reads one query a line, and skips a blank line and a line starting `#`. Type `help` for the commands. Type `exit` or `quit`, or press Ctrl-D, to leave.

```sh
toghen-query --doc node_modules/@toghen/lib/example/ds.resolver.json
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
toghen-query --session sessions/parts.session
```

It prints the transcript again with the answers the core gives now, always as plain text.

### Exit codes

| Code | When |
|---|---|
| 0 | An answer, or `help`. A prompt, whatever it answered. A session whose replay equals its file. |
| 1 | An `error:`, the core's or the command's own. A usage error. A word no command has. An `across` with a row the core threw for. A `check` that lists anything but notes: `mismatched-types`, `changing-types` and `collisions`. A session whose replay differs from its file. |
| 2 | Nothing could be asked: no document was given, a file could not be read, or the document, the overrides map or the build was refused. |

So `toghen-query --doc ds.resolver.json check` can stop a CI step on its own. Types that differ do not fail `check`: the document is valid, and CSS can write it. Collisions do not either: `load` reports them as advice, the last source still winning. A step that should stop on them too reads the output for a `mismatched-types:`, `changing-types:` or `collisions:` line with entries beneath it. `--json` exits as the plain text does.

A flag the command does not know, a flag without its value, `--doc` with `--tokens`, and a query with `--session` are usage errors. They print an `error:` line and the usage on stderr. Code 2 prints an `error:` line alone, on stderr too.

A reader that closes early, as in `toghen-query … | head`, changes no code. What it did not take is dropped.

## The query line

A query is one line: a question word, a path, perhaps a word that picks a form, and any `modifier=context` pairs.

```text
value button.hover.backgroundColor theme=dark
value button.hover.backgroundColor across
value button.hover.backgroundColor how theme=dark density=compact
```

- The **question word** picks the command. There are nine, one for each of the core's questions. `help` lists every form.
- The **path** goes to the core as typed. A reference path, the form written inside braces in a token file, is enough: the document has one collection, and the core puts its name in front. A lookup path, with the collection (its name has a hyphen where the document's has a dot, `Kit 2-0` for `Kit 2.0`), works for `value`, `type` and `refs` only, not for their `how` and `depends` forms: the other forms read the collection's name as the path's first group and find nothing there, so an answer of `(none)` may mean the path was written with its collection. `css <path>` takes either: the core puts the collection in front of a path without it, and refuses a path that names no token.
- A **form word** after the path picks another way to ask: `across`, `how`, `depends`, `vocabulary`, `axes`, `group`, an attribute name starting `$`, and for `css` a modifier's name, or an axis's: the core names a folded axis's link as it names a modifier's. The property before it must be a token's, as `css <path>` prints it, and the document must have the modifier or the axis. Any other is refused.
- A **`modifier=context` pair** names a context. It splits at its first `=`: all that follows is the context's name, which the core checks. Where a form takes a mode, the pairs together name it: `theme=dark density=compact`. The core refuses a mode it does not know, or that was not built, whatever the path. With `value … how`, they are the input of the late-bound value. With `applies`, an `axis=value` pair is the selection, and a pair whose axis or value the component's vocabulary does not have is refused. A form that reads no pair, `system`, `across`, `depends`, `check` or `css`, refuses one as a usage error. When a modifier or an axis is given twice, the last one counts, and each must name something.
- A **word the form would not use** is a usage error too: a second word after the path, as in `value button.backgroundColor across foo`, or any word after `system`, `check` or `help`.
- Words are split at spaces. **A name that holds a space goes in double quotes**: `value "brand colors.dark blue" "color scheme=high contrast"`. The quotes may stand around a whole word or a part of it (`"color scheme"="high contrast"`), and are taken off. It is the same on the command line, at the prompt and in a session. On the command line the quotes you write for the shell are enough, single or double: a word after the first that reaches the command with a space in it is one word. A query given as one shell word is read as a line, with quotes of its own: `'value "brand colors.dark blue"'`. A quote that is not closed is an `error:`. There is no way to write a double quote itself, so a name that holds one cannot be asked for.
- The core reads **`$root`**, the token a group holds for itself, as the last segment of a path: `value color.brand.$root`. In a shell, write it in single quotes. After a space, as in `paths color.brand $root`, it stands where an attribute does, and the core refuses it: it is a token.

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

`--json` prints one line of JSON for each answer instead: `{"questions":[12,13],"export":"resolveToken","answer":"color"}`, or `{"questions":[8,11,…],"export":"resolveValue","error":"…"}`. A refusal of the command's own is `{"error":"…"}`, a usage error is `{"usage":"…"}`, and a word no command has is `{"unknown":"…"}`.

The core answers every command. A question it cannot answer gets no command here until it can: the gap is filled in the core, and the package then asks.

## Flags

| Flag | What it does |
|---|---|
| `--doc <file>` | Loads a resolver document with the core's `load`, following every file it names. |
| `--tokens <file>` | Loads bare token files instead of a document. Repeat the flag for more files. The core's `load` wraps them in a one-set resolver document, in the order given. The collection is named after the folder the files have in common. Files that share no folder but the root are refused: put them under one folder, or name them in a resolver document. |
| `--overrides <file>` | Reads an overrides map, a JSON object, and hands it to the core's `load` as it is. A file that cannot be read, is not JSON or is not an object is refused by its name. A key is a `$ref` as written in a document; its value is the file to read instead. The core resolves a relative value against the document that holds the reference, not against the folder you run the command in. See [Theme a system with a map](https://codeberg.org/Toghen/lib/src/branch/main/guide.md#theme-a-system-with-a-map). |
| `--build <how>` | `sum` (the default): the defaults and each context alone. `product`: every combination. `modifier=context,…`: one combination, as a one-mode system. Anything else is refused. |
| `--json` | One line of JSON for each answer. |
| `--session <file>` | Replays a session file. |
| `--help` | Prints the usage. |

## A session file

A session is a transcript. It is how the package is specified and how it is tested.

- A line starting `> ` is a query.
- The lines beneath it, until the next `>`, `#`, blank line or the end, are the expected answer.
- A line starting `# ` is a comment. A comment belongs to the query beneath it.
- A line starting `@` is a source line. There are four. Each path is relative to the session file, or, when it starts with `@`, names a file inside a package, such as `@toghen/lib/example/ds.resolver.json`:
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

`pnpm test` replays every file under [sessions/](./sessions/) and compares each with its replay, line for line. To write a new session, write the queries and comments, then run:

```sh
UPDATE_SESSIONS=1 pnpm test
```

The answers are filled in, and the diff shows what the core said. Read the diff. A change in an answer is a change in the core.

The sessions that exist:

| Session | What it asks |
|---|---|
| [where-a-value-comes-from](./sessions/where-a-value-comes-from.session) | The button's background: its value, what it refers to, the chain of what it refers to, its dependencies, its type and its CSS names, and two links that name nothing |
| [across-contexts](./sessions/across-contexts.session) | One token in every mode, a combination the sum did not build, and the late-bound answer |
| [parts](./sessions/parts.session) | What lies under the button, the vocabulary of a group, a path's parts and twins, the button's axes, a group that is a part, and the error for two values of one axis |
| [applies](./sessions/applies.session) | Which token applies under a selection, and with none, and two pairs that name nothing |
| [defects](./sessions/defects.session) | Three behaviours the core review called defects, with the answers the core gives since they were fixed, and a collision in the check |
| [a-broken-document](./sessions/a-broken-document.session) | The document-wide check of a broken document, the error of a reference to no token, a token one context alone defines, in every mode, and the error of a value that cannot be computed |
| [same-css-name](./sessions/same-css-name.session) | The document-wide check of two dimension tokens whose paths give one custom-property name |
| [references-to-nothing](./sessions/references-to-nothing.session) | The document-wide check of references that do not resolve, a loop and one broken in one context only, and `css` for a path that names no token |
| [copied-set](./sessions/copied-set.session) | The document-wide check of an overlay, whose set copied from another document holds a collision |
| [strings](./sessions/strings.session) | Descriptions a transcript would misread if they were printed as they are, printed as JSON |
| [overlay-and-map](./sessions/overlay-and-map.session) | The accent of a base, of an overlay in light and dark, and of the base read with a map; the map's hash and the read it changed |
| [names-with-spaces](./sessions/names-with-spaces.session) | A group, a token, a modifier and a context whose names hold a space, in double quotes, and a quote that is not closed |
| [context-named-default](./sessions/context-named-default.session) | A context named `default` that is not its modifier's default one |
| [extends-root-and-ref](./sessions/extends-root-and-ref.session) | What a group inherits by `$extends`, a group's own token `$root`, and a token and a group given by a `$ref` |
| [types-that-differ](./sessions/types-that-differ.session) | The document-wide check of a group of another type than the group it extends, and of tokens whose type changes with the theme: notes, on a document with nothing wrong |

## The commands

`help` prints every form from the code. Each command absorbs questions of section 5 of the [core review](https://codeberg.org/Toghen/lib/src/branch/main/core-review.md); the list is in [lib's decisions](https://codeberg.org/Toghen/lib/src/branch/main/decisions.md#ruled-the-core-answers-nine-questions-21-october-2026).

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
| `check` | Holes, non-factorable tokens (a context gives part of their `$extensions`), tokens incomplete in some mode, tokens whose paths give one custom-property name, tokens whose references do not resolve in some mode, tokens whose value cannot be computed in some mode, groups of another type than the group they extend, tokens whose type changes between modes, and the collisions `load` found | `check`, `resolveToken` for each token and mode, and `load` |
| `css <path>` | A token's custom property | `cssPropertyNameOf` |
| `css <--property> <modifier>` | A chain link's custom property | `cssLinkName` |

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

`check` prints a line for each value that cannot be computed, with the mode and the core's error:

```text
uncomputable:
  card.padding in low/light: Token "broken.card.padding" (mode "low/light"): '8px 12px' cannot be computed: …
```

It prints two notes on types. `mismatched-types` has a line for each group that states another `$type` than the group it extends. `changing-types` has a line for each token whose type is not the same in every mode, with the modes of each type, and `(none)` for no type. CSS can write such a token, and Figma cannot:

```text
mismatched-types:
  small (color) extends button (dimension)
changing-types:
  surface.fill: color in regular/light, compact/light; gradient in regular/dark
```

Only the modes that were built are compared, and a mode in which the token has no value or cannot be read is passed over: the lists above name it. `--json` gives the two as `mismatchedTypes` and `changingTypes`.

It adds the collisions `load` reported: a token path that two sources of one set, or of one modifier context, both give a `$value`. Each line names the path, the set or the `modifier=context`, the files in merge order (the last wins), and `(redundant)` when the values are equal as written:

```text
collisions:
  legacy.old in set base: defects.resolver.json, defects.legacy.tokens.json
```

Paths of files are printed relative to the folder of the document loaded, or of the first token file. A set copied from another document is named by its file too, as `defects.resolver.json#base`. `--json` keeps the absolute paths `load` returned.

A one-shot `check` exits 1 for `incomplete`, `holes`, `non-factorable`, `same-css-name`, `unresolvable` or `uncomputable` entries, and not for `mismatched-types`, `changing-types` or `collisions` ([Exit codes](#exit-codes)).
