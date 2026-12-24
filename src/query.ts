/**
 * One query line in, one answer out: split the line, find the command and its form, make its one call, print.
 */

import { commands, formOf, messageOf, type Args, type Command, type Form } from './commands.js';
import type { Loaded } from './load.js';
import { table } from './print.js';

/** A line's words: split at the spaces outside double quotes, which are taken off. */
const wordsOf = (line: string) => (line.match(/(?:"[^"]*"|[^\s"])+/g) ?? []).map((word) => word.replaceAll('"', ''));

/**
 * The shell's words as one query line. The shell took the quotes off a name with a space, so they are put back. The
 * first word is left as it came: no command has a space, so it is one, or a whole query line given as one word.
 */
export const lineOf = ([first, ...words]: string[]): string =>
  [first, ...words.map((word) => (/^$|\s/.test(word) && !word.includes('"') ? `"${word}"` : word))].join(' ');

/** A query line as words. The first is the command, the first word that is not a pair is the path. */
export function parseQuery(line: string): { word: string; args: Args } {
  const [word = '', ...words] = wordsOf(line);
  const pairs = words.filter((w) => w.includes('='));
  const [path, ...rest] = words.filter((w) => !w.includes('='));
  return { word, args: { path, rest, pairs } };
}

/** The commands as a table, one line for each form: what `help` prints. */
export const helpLines = (): string[] =>
  table(commands.flatMap((c) => c.forms.map((f) => [f.usage, `questions ${c.questions.join(', ')}`, f.export])));

/** `help` alone. A word after it is a usage error, as it is after `system`. */
const isHelp = (line: string) => line.trim() === 'help';

export interface Answer {
  command?: Command;
  form?: Form;
  /** The lines of the answer, with no export line. */
  lines: string[];
  /** The answer in a shape for JSON, or the message of an error. */
  data?: unknown;
  kind: 'answer' | 'error' | 'usage' | 'unknown';
}

export function ask(loaded: Loaded, line: string): Answer {
  if (line.split('"').length % 2 === 0) {
    const open = 'The query has a double quote that is not closed.';
    return { lines: [`error: ${open}`], data: open, kind: 'error' };
  }
  const { word, args } = parseQuery(line);
  if (word === 'help') return { lines: isHelp(line) ? helpLines() : ['usage: help'], kind: 'usage' };
  const command = commands.find((c) => c.word === word);
  if (!command) return { lines: [`unknown command '${word}'. Try help.`], kind: 'unknown' };
  const form = formOf(command, args);
  const usage = command.forms.map((f) => `usage: ${f.usage}`);
  // Words the call would not use, which would otherwise be dropped in silence. No form reads two words after the path.
  const unused =
    args.rest.length > 1 || (command.path === false && args.path !== undefined) || (form?.pairs === false && args.pairs.length > 0);
  if (!form || (command.path && args.path === undefined) || unused) {
    return { command, lines: usage, kind: 'usage' };
  }
  try {
    const refused = form.refuses?.(loaded, args);
    if (refused) return { command, lines: [`error: ${refused}`], data: refused, kind: 'error' };
    const data = form.run(loaded, args);
    return { command, form, lines: form.print(data, loaded), data, kind: 'answer' };
  } catch (error) {
    return { command, form, lines: [`error: ${messageOf(error).join(' ')}`], data: messageOf(error).join(' '), kind: 'error' };
  }
}

/**
 * The exit code of a one-shot query: 1 when the core threw, the line was not a query it can ask, or the form says the
 * answer is a failure (`check` listing anything wrong); 0 otherwise, `help` included. It reads the kind of answer, nothing more.
 */
export const exitCodeOf = (answer: Answer, line: string): number =>
  answer.kind === 'answer' ? (answer.form?.fails?.(answer.data) ? 1 : 0) : isHelp(line) ? 0 : 1;

/** An answer as the lines a session or a terminal shows: the answer, then the export that gave it. */
export function render(answer: Answer, json: boolean): string[] {
  const { command, form } = answer;
  if (json) {
    if (!command || !form) return [JSON.stringify({ [answer.kind]: answer.data ?? answer.lines.join(' ') })];
    const body = answer.kind === 'error' ? { error: answer.data } : { answer: answer.data };
    return [JSON.stringify({ questions: command.questions, export: form.export, ...body })];
  }
  return form ? [...answer.lines, `— ${form.export}`] : answer.lines;
}
