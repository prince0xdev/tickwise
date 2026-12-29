import { createInterface } from 'node:readline';
import { addEnglish, pickLocale, readLocaleFrom } from '@tickwise/core';
import { ENGLISH } from './english.ts';
import { type FromEditor, Helper } from './helper.ts';

/** The first line. It travels like the others, because other people on the computer can see a program's arguments. */
interface Start { type: 'start'; folder: string; machine: string; exclude: string[] | Record<string, never>; locale: string }

addEnglish(ENGLISH);
process.stdout.on('error', () => process.exit(0)); // Neovim is gone.

let helper: Helper | undefined;
const input = createInterface({ input: process.stdin });
input.on('line', (line) => {
  const message = JSON.parse(line) as FromEditor | Start;
  if (message.type === 'start') {
    const { folder, machine, exclude, locale } = message;
    readLocaleFrom(() => pickLocale(locale));
    // Lua writes an empty list as {}.
    helper = new Helper({ folder, machine, exclude: Object.values(exclude), emit: (answer) => process.stdout.write(`${JSON.stringify(answer)}\n`) });
    void helper.start();
  } else void helper?.receive(message).then(() => { if (message.type === 'bye') process.exit(0); });
});
// Neovim closed without a word, after a crash for example.
input.on('close', () => void (helper?.stop() ?? Promise.resolve()).finally(() => process.exit(0)));
