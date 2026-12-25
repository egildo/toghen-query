# @toghen/query

A command line that asks the core of [Toghen](https://codeberg.org/Toghen/house), [`@toghen/lib`](https://codeberg.org/Toghen/lib), its questions and prints the answers. An answer is one call to one export of the core, then printing. Three forms, `system`, `check` and `value … across`, put the answers of several calls side by side. The package computes no value itself, so what it prints is what the core says.

```sh
pnpm add -D @toghen/query @toghen/lib
pnpm toghen-query --doc node_modules/@toghen/lib/example/ds.resolver.json value button.backgroundColor theme=dark
```

```text
{"colorSpace":"srgb","components":[0.1686,0.1686,0.1686],"hex":"#2b2b2b"}
— resolveValue
```

The document is lib's [running example](https://codeberg.org/Toghen/lib/src/branch/main/model.md#the-running-example), which the package carries. Put your own resolver document in its place, or name your token files with `--tokens`. Without installing, `npx @toghen/query --doc <your document> …` asks the same. The package asks for Node 24.

The last line of an answer names the export that gave it. Give a query on the command line, give none for a prompt, or replay a session: a transcript of queries and answers that is also a test.

A one-shot `check` exits 1 when it lists anything but notes, so `pnpm toghen-query --doc <your document> check` can stop a CI step. The notes are types that differ, and collisions, tokens that two files both give a value.

## Documentation

- **[guide.md](https://codeberg.org/Toghen/query/src/branch/main/guide.md)**: the three ways in, the exit codes, the query line, every command, the flags and the session format
- **[specs.md](https://codeberg.org/Toghen/query/src/branch/main/specs.md)**: the one rule, loading, printing, and how sessions serve as the spec
- **[sessions/](https://codeberg.org/Toghen/query/src/branch/main/sessions/)**: the transcripts, against the running example of the [model](https://codeberg.org/Toghen/lib/src/branch/main/model.md#the-running-example)

## License

MIT. See [LICENSE](https://codeberg.org/Toghen/query/src/branch/main/LICENSE).
