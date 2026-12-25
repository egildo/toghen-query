# @toghen/query — Decisions

> **Audience:** contributors and agents who ask why `toghen-query` is shaped as it is, or what is still undecided. For the present shape, see [specs.md](./specs.md).

This is the archive of the package's design. Each entry is dated. Entries are added to and never rewritten.

## Ruled: build the query tool before the core fixes what it shows (21 October 2026)

**Status:** ruled and built.

**The ruling.** `toghen-query` is built now, with the core as it is. The [core review](https://codeberg.org/Toghen/lib/src/branch/main/core-review.md) of the same date found questions the core cannot answer, and behaviours it answers wrongly. The review proposed fixing the quiet defects first (its section 7, steps 1 to 7) and building the playground at step 8. This ruling reverses the order.

**Why.** The sessions are the proof that a fix worked. A session that holds `missing: question 36` today fails the day the core answers it, and its diff shows the answer. A session that holds today's wrong answer fails the day the defect is fixed. Written after the fixes, the sessions would only record that the fixes happened. Written before, they show the state to fix from, in the same words the fix will change.

**The name.** The review called it `toghen-play`, a playground. It is `toghen-query`, `@toghen/query`, with the command `toghen-query` and the prompt `query>`. The tool asks questions and prints answers. It does not let anyone play with the core's API, and the name should not promise that. `toghen-ui` is already called Toghen's playground in the docs.

**The three things it must not do.**

1. Import an adapter, or write a CSS name, a selector, a Figma collection, mode or limit.
2. Write any file except a session it was asked to update.
3. Add anything to the core to make a question answerable. `missing` is the correct answer.

Beside them stands the one rule: every command is one call to one public export, then printing. The package computes no semantics.

**Considered and rejected.**

- **A script runner.** It would give a person the whole API and let them compute anything. A script re-derives semantics, which is the problem the review is about. A fixed set of commands cannot. A person who needs more than a command gives is asking for a new question in the core.
- **A small web page.** It needs a bundler, a browser and a screen to keep tidy, and its output is hard to compare in a test. The Figma plugin already has a token graph screen for people who want one.

**What the build found.**

- The three ways in cost one function. A prompt, a one-shot query and a session all call `ask` and `render`, so a session typed by hand and a session run in a test are the same text.
- The review's examples type a path with no collection. The core wants a lookup path, with the collection, for `resolveValue`, `resolveToken` and `referencesOf`, and a path without it for the others. The package adds the collection's name in front for the first kind. That is the one join it makes. A path starting with `:` is sent as typed, which is how the session for the one-collection shorthand asks the core and gets its refusal.
- `across` could not be one call. The core has no export that answers one token in every mode, so the command calls `resolveValue` for each mode `getModes` lists, and says so in its last line.
- The review's question 4, the token paths in a mode, has an export, and the review's `tokens` example is question 6, the tokens under a group, which has none. The first is the command `paths`, and the second is `tokens`, which prints `missing: question 6`.
- The running example moved to `toghen-lib/example/`, with the tutorial's two starting points, which read the example's files by relative path. The core's, the CSS adapter's and the Figma adapter's tests read it from there. This closes item 11 of section 4 of the review.

## Ruled: nine commands, one for each question (21 October 2026)

**Status:** ruled and built.

**The ruling.** The maintainer ruled the first command table too large: 23 commands, one for each export, so every
second way the core had to ask a thing became a second command. The core's question set is nine questions
([toghen-lib decisions](https://codeberg.org/Toghen/lib/src/branch/main/decisions.md#ruled-the-core-answers-nine-questions-21-october-2026)), and the
package has one command for each: `system`, `paths`, `value`, `type`, `refs`, `parts`, `applies`, `check`, `css`. A
command has forms, picked by the word after the path. Each form is still one call to one core export; `value …
across`, one call for each mode, stays the one admitted bend, and says so on its last line.

**What changed with it.**

- The core answers every command now, so none prints `missing`, and the code that printed it is gone. The
  `applies` session holds the token that applies; the `defects` session holds the fixed answers; a new session
  asks a broken document for its check.
- A path goes to the core as typed. The core reads a path without its collection (the one-collection shorthand),
  so the package no longer puts the collection's name in front, and a leading `:` means nothing.
- `--json` prints the questions a command absorbs, as a list, where it printed one question number.

**Considered and rejected.**

- *Keep the 23 commands and add the new answers.* The table would have grown with the core instead of naming its
  questions, and a reader would still ask which of three commands answers a thing.

## Ruled: token files are the core's to wrap (21 October 2026)

**Status:** ruled and built.

**The ruling.** The package wrapped `--tokens` files itself: a one-set resolver document named `tokens`, held at a
made-up entry, served by its own reader. The core's `load` now takes a list of token files and wraps them the same
way ([toghen-lib decisions](https://codeberg.org/Toghen/lib/src/branch/main/decisions.md#ruled-the-loading-chapter-21-october-2026)). The package's
wrapper is gone. It makes the files absolute and hands the list to `load`.

**What changed with it.** The collection is no longer named `tokens`. The core names it after the folder that holds
the files, so the example's files in `toghen-lib/example/` give a collection named `example`.

## Built: a map, a source mid-session, and what `system` and `check` now print (21 October 2026)

**Status:** built. The shapes are in [guide.md](./guide.md#flags) and [specs.md](./specs.md#the-session-format).
The core's side is [the loading chapter](https://codeberg.org/Toghen/lib/src/branch/main/decisions.md#ruled-the-loading-chapter-21-october-2026).

**What was built.**

- *`--overrides <file>`*, and the session line `@overrides <file>`. The file is read as JSON and handed to `load` as
  `options.overrides`. The package does nothing to the map: the core resolves each relative value against the
  document that holds the reference.
- *A source may change mid-session.* A run of source lines (`@doc`, `@tokens`, `@overrides`, `@build`) may stand
  between blocks, and loads again for the queries beneath it. A run that names a document or token files drops the
  document, the token files and the map before it, unless it restates them; the build is kept. A run of `@overrides`
  or `@build` alone changes that one thing. `replay` writes the lines back where they stood. This closes the first
  open question below: a session may ask more than one document, one after the other.
- *`@tokens <file> …`* in a session, which the header could not say before.
- *`system`* prints the modifiers' names in declared order and in the order they win in, and, with a map, the map's
  hash, its unused keys and every read it changed. The prompt is the **second consumer** of
  `getModifiers('precedence')`, after the CSS adapter, as [the ruling that kept it](https://codeberg.org/Toghen/lib/src/branch/main/decisions.md#ruled-the-order-modifiers-win-in-stays-21-october-2026)
  said it would be.
- *`check`* prints `load`'s collisions beside the collection's rows. The loaded state keeps `load`'s whole result
  for both.
- *A new session*, `overlay-and-map`, asks the running example's base, its overlay and the base read with a map.
  The `defects` fixture gains a token file, `defects.legacy.tokens.json`, whose `legacy.old` collides with the
  document's own, and the session gains a `check`.

**What changed in the sessions.** `system` gained two lines and `load` in its last line, in `defects`. `check`
gained a `collisions` line and `load` in its last line, in `a-broken-document`, which has none.

**Decided alone.**

- *A blank line ends an answer.* A source line is told from an answer line only by where it stands, so an `@` line
  right beneath an answer is still part of the answer. No printer writes a blank line, so nothing that was an answer
  before is cut.
- *File paths from `load` are printed relative to the folder of the entry*, the document or the first token file.
  `load` returns them absolute, and a session must print the same on every machine. `--json` keeps them as `load`
  gave them.
- *`system` and `check` name `load` in their last line* whether or not a map was given, so the last line of a form
  does not change with the input.
- *The precedence order is printed beside the declared order as two lines of names*, and the existing line for each
  modifier is kept as it was.

**Considered and rejected.**

- *Source lines anywhere, even under an answer.* An answer may begin with `@`, a string value for one, and a
  session could not tell it from a source line.
- *A new `@doc` keeping the map.* A map is written against one document's references. Kept across a change of
  document, it would apply to text it was not written for, and its unused keys would say so only in `system`.

## Ruled: a one-shot query exits 1 when the answer is not clean (23 October 2026)

**Status:** ruled and built. Planned in [toghen-figma's plan of the small defects](https://codeberg.org/Toghen/figma/src/branch/main/.reference/plans/plan-2026-10-23-small-defects.md), question 1, answered (a).

**The ruling.** A one-shot query exits 1 for the core's `error:`, a usage error, an unknown command, and a `check` whose collection check lists anything; 0 otherwise, `help` included. The prompt exits 0; sessions are unchanged. Collisions do not fail.

**Why.** Every one-shot exited 0, so `check` could not stop a CI step without its output being parsed (found by the skills' research, `toghen-skills/decisions.md`). An exit code that reads the kind of answer computes nothing: `ask` already sorts answers into `answer`, `error`, `usage` and `unknown`, and the core documents `check` as what is wrong with the tokens. A form says whether its answer is a failure (`fails`), so the rule is beside the export it reads.

**Considered and rejected.**

- *Non-redundant collisions failing too.* The plugin shows them as warnings, but the core calls the report advisory: failing on them would be this package's own ruling about a collision.
- *No code change, and a `--json` recipe with `jq -e` in the guide.* It works, and leaves every caller to write the same test.

**Found.** `help` is answered with the kind `usage`, so the code tells it apart by its word.

## Built: a session can name a file inside a package (25 October 2026)

**Status:** built. Planned in the workspace plan of 25 October 2026 (`.reference/plans/workspace/plan-2026-10-25-tooling-codeberg.md`), section 8.2, for the split into one repository per package.

**The change.** A source line's path that starts with `@` names a file inside a package and is resolved through it: `@doc @toghen/lib/example/ds.resolver.json`. Any other path is relative to the session file, as before. `@toghen/lib` ships the running example for this (`"./example/*"` in its exports). `overlay-and-map.session` and the command's default example read it this way.

**Why.** The sessions read the example by a path that climbed out of this package into lib's folder. Once each package lives in its own repository, that folder is not there; the installed package is.

**Considered and rejected.** *A copy of the example inside this package.* Two copies of the running example, which `model.md` says is lib's, would drift.

**Found.** A relative file whose name starts with `@` can no longer be named in a session. No session does.

## Moved: a repository of its own, numbered from 0.1.0 (25 October 2026)

**Status:** done.

**The change.** The package left the Toghen monorepo for its own repository, [`Toghen/query`](https://codeberg.org/Toghen/query) on Codeberg, in one first commit. Its history before the split is not carried over. Its version starts again at 0.1.0; the last version before the split was 0.2.0. Links that crossed into other packages now point at their repositories.

**Why.** Ruled by Egildo on 25 October 2026: one repository per package, and a [house](https://codeberg.org/Toghen/house) repository for what they share (the constitution, the speckit preset, the Biome config, the purity check). The plan is in house, `.reference/plans/workspace/plan-2026-10-25-tooling-codeberg.md`.

**With it.** Biome lints and formats the code, `pnpm check` runs every gate, and speckit with the house preset runs the rounds. A session's path that starts with `@` names a file inside a package; see the entry *a session can name a file inside a package*, above.

## Fixed: what the review of 23 November 2026 found (23 November 2026)

**Status:** done, in 0.1.1. Every existing session's answers are byte-identical.

**Where it comes from.** The review is house's `.reference/plans/workspace/review-2026-11-23.md`, with the round's plan beside it.

**Fixed:**

- A string printed as a blank line, or as a line a session reads as a comment or a query.
- `css <--property> <modifier>`, which could not run as a one-shot query, and a usage error that exited 2.
- `value … across`, which lost every row when one mode threw.
- Three silent cases, each now refused:
  - a pair given to a form that reads none;
  - a query given with `--session`;
  - `a=b=c` split at its last `=`.
- The guide's monorepo commands.
- A missing `prepare` script and README.

**What the build found:**

- **The escape is JSON,** following the rule that a value which is not a string prints as JSON. A leading `>` and the empty string were added beyond the plan: `> …` is read back as a query, and `""` printed a blank line.
- **Flags may follow the query.**
  - A known flag is a flag wherever it stands. An unknown `--word` after the first query word belongs to the query.
  - Rejected: options stopping at the first operand, as POSIX has it. It would break a flag added after the query, as `pnpm <script> --json` adds one.
  - The cost: a custom property spelled like one of the seven flags needs `--` before it.
- **`across` in `--json`.**
  - A row is `[mode, value]`, or `[mode, null, message]` when the core threw.
  - A one-shot query exits 1 when any row threw.
- **The collection form of a path, measured.**

  | Form | With the collection in the path |
  |---|---|
  | `value` (plain and `across`), `type`, plain `refs` | works |
  | `how`, `depends` | the core says "No token" |
  | `paths`, `parts`, `applies` | print `(none)` |

**Noticed, not fixed:**

- `value <path> how` cuts a long base to its first line.
- Table cells print as they are.
- Extra words after a form word are dropped.
- `--json` with `--session` is ignored.
- A repeated pair: the last one wins.

## Fixed and built: what the measurement of 25 November 2026 found (26 November 2026)

**Status:** done, in 0.1.2, on lib 0.2.1.

**Where it comes from.** On 25 November 2026 the `toghen` skills were measured against the released tools (skills' `decisions.md`, *Measured*). The round's plan is house's `.reference/plans/workspace/plan-2026-11-25-measurement-fixes.md`, ruled "1b 2a 3a 4a 5a" on 26 November 2026.

**Fixed:**

- **The usage says `--tokens` is given once for each file:** `--tokens <file> [--tokens <file> …]`, as the guide already said. Taking several files after one flag was not chosen: a file name and a command word cannot be told apart without guessing.
- **`check` prints `same-css-name:`,** between `non-factorable:` and `collisions:`, and fails on it. The core lists those tokens as wrong, and query printed only the other lists; only `--json` showed it. The two sessions that ask `check` gained the line, and a session of its own holds a document where it is the only failing list.
- **A read failure gives Node's reason without Node's copy of the path** (question 2a, which covers query's reader as figma's). lib's message already names the file.

**What the build found.** The `[x …]` notation was chosen for the usage over parentheses, which the usage text uses nowhere else.

**Ruled and built, once lib 0.2.1 was on npm:**

- **`css <path>` asks the core** (question 4a): `cssPropertyNameOf`, one export, with the one-collection shorthand every other form takes. `css surface.page` answers `--surface-page`, and a path that names no token gets lib's error and exits 1. Before, `css` called the pure `cssPropertyName`, which drops the first segment whatever it is.
- **`check` prints `unresolvable:`** (question 5a), between `same-css-name:` and `collisions:`, one line per token and mode, `<path> in <mode>: <reference> (<reason>)`, and fails on it. `a-broken-document.session`'s answer gains `card.border`'s reference to nothing in three modes: the session called its `check` everything wrong with the document, and left that out. A new session, `references-to-nothing`, holds a colour and a shadow member that refer to nothing, a two-token loop and a reference broken in one context only.

## Fixed: the usage after a document that does not load (26 November 2026)

**Status:** done, in 0.1.3.

**Where it comes from.** The skills were measured again on 26 November 2026 against 0.1.2 (skills' `decisions.md`, *Measured again*). The plan is house's `.reference/plans/workspace/plan-2026-11-26-leftovers.md`, ruled "1a 2a" the same day; neither question is this repository's.

**Fixed:** a `--doc` that does not load printed the usage after lib's line, though the arguments were right. The last handler appended the usage to all it caught, and usage errors never reach it: `main` prints them with the usage, exit 1. What reaches it is a load that threw, or no source given, which names `--doc` already. Both now print `error: <message>` alone, and still exit 2. The specs say so.

## Fixed: what the review of 23 December 2026 found (23 December 2026)

**Status:** done, in 0.3.0. Every existing session's answers are byte-identical.

**Where it comes from.** A review of every package on 23 December 2026. What no written rule settles waits in house's `.reference/plans/workspace/plan-2026-12-23-rulings.md`.

**Fixed:**

- **A long answer through a pipe arrives whole.** On macOS a write to a pipe is not finished when `process.exit` ends the process, so an answer over 64 KB was cut at 65,536 bytes and its JSON did not parse. The command sets `process.exitCode` instead. The exit codes are the same.
- **A reader that closes early ends the run in silence.** A session or a prompt read by `head` printed Node's `EPIPE` trace and exited 1. What the reader did not take is now dropped, the exit code stays the answer's, and a prompt ends. A write that fails for another reason is not silenced. It ends the command with exit 1, where a one-shot answer used to be lost with exit 0.
- **A prompt answers a last line without a newline, and exits 0.** It answered, then failed with `readline was closed` and exited 2. Node closes the interface at the end of the input, before that line is handled, and a closed interface cannot prompt.
- **An overrides map that does not load is named.** The package reads the map itself, so the core never names its file, and a missing map printed Node's reason alone. A map that cannot be read, is not JSON or is not an object is refused by its name, in the core's words. A map that held a string or a number used to be accepted in silence. Its keys and values are still the core's to check.
- **Token files that share no folder but the root are refused with advice a user can follow.** The message ended with the core's `give options.name.`, which is for its caller and which the command does not have. It now ends with `put them under one folder, or name them in a resolver document.`
- **Arguments that would not be used are refused.**
  - `--doc` with `--tokens`: a usage error, exit 1.
  - A second word after the path, and any word after `system`, `check` or `help`: a usage error, exit 1. This closes *Extra words after a form word are dropped*, noticed on 23 November 2026.
  - A build that is not `sum`, `product` or `modifier=context,…`: exit 2, before the document is read.
- **`check` prints the file of a copied set relative,** as it prints a collision's files. The core names such a set `<file>#<name>` by an absolute path, so a session over an overlay differed by machine. The core's name is unchanged, because it identifies the set. A set of the document's own may have a name that starts with a slash, and is printed as written: a copied set is told by the slash and the `#` together.

**What it breaks.** A command line with an argument that would not be used answered with exit 0, and now fails. A saved session with such a word in a query no longer equals its replay. Neither does one that holds the absolute path of a copied set.

**What the build found:**

- **The build is checked where the document is loaded,** not with the flags, because a session's `@build` had the same fault. So it exits 2, as a load that throws does, and not 1. The core read no input for a document without modifiers, which is why a misspelt `product` was answered. From 0.3.0 lib refuses such an input too, as a faulty modifier. The check stays here, because it names the build and its three forms.
- **A rule on extra words alone would have missed `system foo`:** `foo` is read as the path, which `system` and `check` never use. A command now says that it reads no path, as a form says that it reads no pair.
- **The handler for a closed reader is on `process.stdout`,** not in the session's print, because the prompt had the same fault. The prompt also closes itself then: with the error only ignored, an endless input would keep it running.
- **A new session, `copied-set`,** asks an overlay on the `defects` fixture. The `defects` session was not extended, because its opening speaks of its last answer.

**Noticed, not fixed:**

- `--build theme=dark,theme=light` keeps the last pair, as a repeated pair in a query does.
- A set of the document's own whose name starts with a slash and also holds a `#` is taken for a copied one, so `check` prints its name as a path.

## Fixed: words passed over in silence (24 December 2026)

**Status:** done, in 0.3.1. Every answer the existing sessions held is byte-identical.

**Where it comes from.** The round of 23 December 2026 refused the words that no form reads. It left the words that a form reads and that name nothing the document has.

**Fixed:**

- **`applies` refuses a pair that names no axis, no value of its axis, or cannot be read:** an `error:` that names the axes or the values there are, exit 1. `applies tag state=hover,mood=alert` answered as if nothing were selected, with exit 0.
- **`css <--property> <modifier>` refuses a first word that is no token's custom property, and a second that is no modifier of the document and no axis of the token's vocabulary:** an `error:`, exit 1. `css surface.page extra` answered `surface.page--extra`, with exit 0.
- **`parts <group> group` and `type` refuse a wrong mode whatever the path,** with the core's error, exit 1, as every form that takes a mode does. For a top-level group `partAt` answers before it reads the mode, so `parts button group theme=sepia` answered `not a part`, with exit 0. `resolveToken` does the same for the collection's name alone.
- **`value <path> how` refuses a wrong pair that a later one replaces,** with the core's error, exit 1. `how theme=sepia theme=light` answered for `light`, with exit 0. Of two right pairs with one name the last still counts.

**What it breaks.** A command line with such a word answered with exit 0, and now fails. A saved session with one no longer equals its replay.

**What the build found:**

- **The core's `applies` takes any selection,** so the command asks `vocabularyAt` first. The rule that an answer is one call holds, because a refusal is no answer. It prints no export line: `— applies` under it would say that the core refuses such a pair, and it does not.
- **The vocabulary at the component is not all of it.** A part may declare an axis of its own, for the parts nested in it, and the core's `applies` reads it. So the vocabulary is read at the component's tokens too.
- **A document may have a group named like itself,** and the core reads such a name at the start of a path as the collection's. So `css` asks for each token's custom property by its lookup path. By the path alone, one such group made every link of the document an error.
- **An axis stays a word of `css`.** The core names a folded axis's link with `cssLinkName` too, so `css --button-background-color variant` still answers. The vocabulary is read only for a word that is no modifier: a vocabulary the core refuses does not stop a modifier's link.

**Noticed, not fixed:**

- `--build theme=sepia,theme=light` builds `light`, though the theme has no `sepia`: of two pairs with one name only the last reaches the core.
- `type` prints `(none)` for a path that names no token, as for a token without a type.
- An axis that only a plain subgroup of the component declares is accepted, though it selects nothing there.
- `css` knows the names the core gives. A name that an adapter was told to give instead is refused as a property of no token.
- `css` answered for a modifier whose name holds a space when it was typed with the hyphen its link has: `css --surface-raised color-scheme`, for a modifier `color scheme`. That word names no modifier, so it is refused now, and such a modifier cannot be asked for: the open question below on names with a space covers it.

## Open questions

- **Closed:** [a source may change mid-session](#built-a-map-a-source-mid-session-and-what-system-and-check-now-print-21-october-2026). Whether a session may carry more than one document. Today a session asks one, named in its header. A question that compares two documents would need two.
- Whether `--json` should print a session. Today a session is plain text only.
- How a query asks for a name that holds a space, such as `brand colors.dark blue`. Today it cannot: words are split at spaces.

## Ruled: a name with a space, and what `check` prints of the core's rulings (24 December 2026)

**Status:** built, not released.

**Where it comes from.** Ruling 14a of house's `.reference/plans/workspace/plan-2026-12-23-rulings.md`, and what rulings 3c, 5a, 7a and 8a changed in the core (lib's `decisions.md`, *Ruled: what lib reads and what it refuses*). This package is released together with that lib: with an older one `check` has no `uncomputable` to read, and without this change a red `check` exits 0.

**The rulings:**

- **14a. A name that holds a space is asked for in double quotes,** on the command line, at the prompt and in a session. They may stand inside a word. A quote that is not closed is an `error:`, exit 1. The shell takes its own quotes off, so the command puts them back around a word with a space. This closes the open question *How a query asks for a name that holds a space*, and the last line of *Noticed, not fixed* in the entry before this one: `css --surface-raised "color scheme"` answers. Not chosen: quotes in the shell only, which a session could not test, and no support at all.
- **7a. `check` prints `uncomputable:`,** between `unresolvable:` and `collisions:`, one line per token and mode, `<path> in <mode>: <the core's error>`, and fails on it.
- **8a.** The core refuses a composite that a context gives in part, so `broken.resolver.json` no longer loaded. Its shadow is written whole. The `non-factorable` list stays, for `$extensions` only, and the fixture now overrides those in part. It gained a padding whose value cannot be computed.
- **3c and 5a** needed no code. Two sessions hold what the core answers: `extends-root-and-ref` and `context-named-default`.

**What it breaks:**

- A `check` that exited 0 may exit 1, for a value that cannot be computed.
- A saved session that holds a `check` lacks the line `uncomputable:`. Record it again.
- A query that held a double quote as a character of a name cannot be written any more. There is no escape.
- After the first word, a shell word with a space in it is one word, where it was split. `value ink 'theme=dark density=compact'` still names that mode, but `value ink how 'theme=dark density=compact'` is refused: write two words. A query given whole as one shell word is read as before.
- An empty shell word is a word. `value "" across` asked for a path named `across`; now it asks for the empty path. `paths "" '$description'` asks what the root declares, which no query could.

**Departure from the plan.** The plan took `$root` after a space out of the attribute form. The core now refuses it there with a better answer than the usage: `Attributes must start with '$', and $root is a token.` So the code is unchanged, and the session holds that line.

**What was measured.** The new tests and sessions failed before the code and pass with it. Of the sessions there were, only `a-broken-document` changed its answers. Four more gained the line `uncomputable: (none)`, and nothing else.

**What was not measured.** The tests hand the command its words and run no shell. The quoting was tried by hand in zsh only. No document from outside this repository was read.

**Noticed, not fixed:** a path that holds a `=` is read as a pair, quoted or not, so such a token cannot be asked for.

## Ruled: `check` names the types that differ (24 December 2026)

**Status:** built, not released.

**Where it comes from.** Answers 15a and 16a of house's `.reference/plans/workspace/plan-2026-12-24-questions.md`, and the list `mismatchedTypes` that 15a added to the core's `check()` (lib's `decisions.md`, *Types and `$extends`*). This package is released together with that lib: with an older one `check` has no `mismatchedTypes` to read, and fails.

- **15a. `check` prints `mismatched-types:`,** one line per group that states another `$type` than the group it extends: `small (color) extends button (dimension)`.
- **16a. `check` prints `changing-types:`,** one line per token whose type is not one in every mode, each type with its modes, and `(none)` for no type. With `--json` it is `changingTypes`.

Both stand between `uncomputable:` and `collisions:`. Both are notes: `check` exits 0 for them, also with `--json`.

**How the second is found.** The core has no question for it. `check` asks `resolveToken` for each token in each mode, as `type` does, and compares the type names. Nothing of the resolution is written again here. It is the one place in the package that compares two modes, which the specs said it never does; they name the exception now. If a second consumer asks the same, it is a question for the core.

**Limits.** Only the modes built are compared: with the sum, a type that changes only where two contexts other than the defaults meet is not seen, and `--build product` shows it. A mode the core throws for gives no type, so a token that is one type in light, and cannot be computed as another in dark, is listed as `uncomputable` and not here. That fails the check already.

**What it changes for a reader.** A saved session that holds a `check` lacks the two lines, and its last line reads `check, resolveToken, load`. Record it again. Six of the sessions there were gained this and nothing else.

**What was measured.** The new tests and the new session, `types-that-differ`, failed before the code and pass with it. On one synthetic document of 3,000 tokens in 8 modes, the core's `check()` took 153 ms, and then the whole command, with that `check()` in it, 226 ms, once on a busy machine. No document from outside this repository was read.

## Found in review: the types that differ (24 December 2026)

**Status:** built, not released. The code of the entry above stands as it was. Mended around it:

- The guide said that a document whose types differ is valid. The standard leans towards calling a group of another type than the one it extends an error, so the guide says that the document loads.
- No test held that a token with no value in the default mode is compared in the modes where it has one. One does now.

**What was measured.** 5,000 random documents, half with `$extends` and types at the roots, in both builds; lib refuses 3,246 of them. On 1,110 without either, `changing-types` against a second reading, which merges the sources and finds the type itself: no difference. On the documents without either, the other lines of `check` and its exit code against 0.4.0: no difference. On every answer, each mode that a listed token passes over is named by another list.

**Found, not fixed here: `check` can throw for a token whose type changes.** Where the default context gives another `$type` than the set beneath it, a dimension in `light` over a colour in the base, every mode resolves, and yet `check` prints `error: Token "ds.surface.fill": value must be a finite number.` and exits 1. The core's `contextsOf` throws: it reads the value of the base by the type of the default mode. 0.4.0 does the same. For such a document answer 16a does not hold until lib is mended.

## Mended in lib: `check` names a type the default context changes (24 December 2026)

**Status:** built, not released. It closes what the entry above found and left: for such a document answer 16a now holds.

lib reads the value of a base as the type it has where the base shows, and no longer as the type of the default mode (lib's `decisions.md`, *Found in review: the type a chain's value is read as*). A dimension in `light` over a colour in the base is `surface.fill: dimension in light; color in dark` under `changing-types:`, and `check` exits 0, in both builds. No code changed here. A test holds it, and fails with the lib before the mend.

**Limit.** With the build of one modifier at a time, a value that its type refuses only where two contexts other than the defaults meet can still make `check` print the core's error and exit 1. `--build product` refuses to load such a document.

## Released: 0.4.1 (25 December 2026)

The entries above marked *not released* since the last release are in this version.

## Ruled: `check` says what the default build does not look at (25 December 2026)

**Status:** built, not released.

**Where it comes from.** Answers 7a and 11a of house's `.reference/plans/workspace/plan-2026-12-25-questions.md`.

- **7a. `check` ends with a line `not-looked-at:`** under the default build, where the document has two or more modifiers: `references, values and types where two contexts other than the defaults meet; --build product looks there`. With one modifier the default build makes every mode, and with `product` nothing is left out, so neither prints it. A build of one combination prints none either: its user asked for that combination alone. Holes are not in the line, since the core finds them over every combination.
- The line stands beneath the lists and is none of them. The exit code does not change. With `--json` it is `notLookedAt`, absent where there is no line: a CI step that reads JSON would otherwise be told nothing.
- **11a. `value … how` prints `read from <path>`** where it printed `falls through to <path>`. *Fall-through* is no term of the glossary, and the plain words say what a reader needs: where the value comes from.

**What it changes for a reader.** A saved session that holds a `check` of a document with two or more modifiers, or a `how` whose chain has two links, must be recorded again. The guide says how, under *Pin your own answers*. Of the sessions here two gained the line, `a-broken-document` and `types-that-differ`, and nothing else changed.

**Limit.** The line is printed from the number of modifiers, whether or not anything can go wrong where they meet.

## Released: 0.4.2 (25 December 2026)

The entries of 25 December 2026 above that no earlier release holds are in this version.
