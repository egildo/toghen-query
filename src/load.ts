/**
 * Loading: a resolver document, or bare token files, through the core's `load`, then one build.
 * Nothing here reads a token. It hands the core a file reader and takes what the core builds.
 */

import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { load, Resolver, type Collection, type DesignSystem, type LoadResult } from '@toghen/lib';

export interface Source {
  /** A resolver document. */
  doc?: string;
  /** Bare token files, which the core wraps in a one-set resolver document named after their folder. */
  tokens?: string[];
  /** `sum`, `product`, or `modifier=context,…` for one context. */
  build?: string;
  /** An overrides map: a JSON file, handed to the core's `load` as it is. */
  overrides?: string;
}

export interface Loaded {
  resolver: Resolver;
  system: DesignSystem;
  /** The one collection the build makes. A query's path leaves its name out, and the core puts it back. */
  collection: Collection;
  /** What the core's `load` returned: the reads, the map's hash and unused keys, the collisions. */
  load: LoadResult;
  /** How the modes were made, as `Source` gives it: `sum` when it gave none. */
  build: string;
  /** The folder of the document or the first token file: the paths `load` returns are printed relative to it. */
  folder: string;
}

/** A file's text. Node's reason ends with the path (`…, open '<path>'`), which the core's message, and `readMap`'s, name already. */
const read = (location: string) =>
  readFile(location, 'utf8').catch((error: Error) => {
    const reason = error.message.replace(/, open '.*'$/s, '');
    throw reason === error.message ? error : new Error(reason);
  });

/** The overrides map. The core never sees its file, so what is wrong with the file is said here, in the core's words. */
async function readMap(file: string): Promise<Record<string, string>> {
  const what = `the overrides map "${file}"`;
  const text = await read(file).catch((error: Error) => {
    throw new Error(`${what} could not be read. ${error.message}`);
  });
  let map: unknown;
  try {
    map = JSON.parse(text);
  } catch (error) {
    throw new Error(`${what} is not JSON. ${(error as Error).message}`);
  }
  if (map === null || typeof map !== 'object' || Array.isArray(map)) throw new Error(`${what} is not an object.`);
  return map as Record<string, string>;
}

export async function loadSource({ doc, tokens, build = 'sum', overrides }: Source): Promise<Loaded> {
  const entry = doc ? resolve(doc) : tokens?.length ? tokens.map((file) => resolve(file)) : undefined;
  if (!entry) throw new Error('Give a resolver document with --doc, or token files with --tokens.');
  if (build !== 'sum' && build !== 'product' && !build.split(',').every((pair) => /^[^=]+=/.test(pair)))
    throw new Error(`The build (--build, or @build in a session) is sum, product or modifier=context,…, not "${build}".`);
  const map = overrides === undefined ? undefined : await readMap(resolve(overrides));
  const result = await load(entry, { read, overrides: map }).catch((error: Error) => {
    // This advice is for the core's caller. The command has no name to give, so it says what its user can do.
    error.message = error.message.replace(/give options\.name\.$/, 'put them under one folder, or name them in a resolver document.');
    throw error;
  });

  const resolver = new Resolver(result.document);
  const system =
    build === 'sum'
      ? resolver.resolveContextsToDesignSystem()
      : build === 'product'
        ? resolver.resolveAllToDesignSystem()
        : resolver.resolveToDesignSystem(pairsOf(build.split(',')));
  const [name] = system.getCollectionNames();
  return { resolver, system, collection: system.getCollection(name)!, load: result, build, folder: dirname([entry].flat()[0]) };
}

/** `['theme=dark', 'density=compact']` as `{ theme: 'dark', density: 'compact' }`. A pair splits at its first `=`. */
export function pairsOf(pairs: string[]): Record<string, string> {
  return Object.fromEntries(pairs.map((pair) => pair.split(/=(.*)/) as [string, string]));
}
