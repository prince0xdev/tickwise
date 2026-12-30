/** The look of our terminal tools: a pixel art banner, colors, sections and steps. Always in English. */
import { WriteStream } from 'node:tty';

/** o = orange (people), b = blue (agents), w = the terminal's own text color. */
const MARK = [
  '..........oo............',
  '..........oo............',
  '..........oo............',
  '..........oo........bbb.',
  '..........oo........bbb.',
  '..........oo........bbb.',
  '..oo..oo..oo..oo....bbb.',
  '..oo..oo..oo..oo....bbb.',
  '..oo..oo..oo..oo....bbb.',
  '..oo..oo..oo..oo....bbb.',
  '..oo..oo..oo..oo....bbb.',
  '..oo..oo..oo..oo....bbb.',
  'oooooooooooooooooooooooo',
  'oooooooooooooooooooooooo',
];
const LETTERS = {
  t: ['.ww..', '.ww..', 'wwwww', '.ww..', '.ww..', '.ww..', '.ww..', '.ww..', '.wwww', '..www'],
  i: ['ww', 'ww', '..', 'ww', 'ww', 'ww', 'ww', 'ww', 'ww', 'ww'],
  c: ['......', '......', '......', '.wwww.', 'wwwwww', 'ww....', 'ww....', 'ww....', 'wwwwww', '.wwww.'],
  k: ['ww....', 'ww....', 'ww....', 'ww..ww', 'ww.ww.', 'wwww..', 'wwww..', 'ww.ww.', 'ww..ww', 'ww..ww'],
  w: ['........', '........', '........', 'ww....ww', 'ww....ww', 'ww.ww.ww', 'ww.ww.ww', 'ww.ww.ww', 'wwwwwwww', '.ww..ww.'],
  s: ['......', '......', '......', '.wwwww', 'ww....', 'wwww..', '.wwwww', '....ww', 'wwwwww', 'wwwww.'],
  e: ['......', '......', '......', '.wwww.', 'ww..ww', 'wwwwww', 'wwwwww', 'ww....', 'wwwwww', '.wwww.'],
};
const WORD = Array.from({ length: 10 }, (_, row) => [...'tickwise'].map((letter) => LETTERS[letter][row]).join('.'));
// l is a deeper blue for text: it stays readable on a light terminal.
const RGB = { o: [255, 90, 31], b: [143, 227, 255], l: [15, 138, 196] };
const NEAREST = { o: 202, b: 117, l: 32 };
const BASIC = { o: 33, b: 36, l: 36 };

/** 1 (none), 4, 8 or 24 bits of color. NO_COLOR and FORCE_COLOR are respected. */
export function colorDepth(stream = process.stdout, env = process.env) {
  if (env.NO_COLOR) return 1;
  return stream.isTTY || env.FORCE_COLOR ? WriteStream.prototype.getColorDepth.call(stream, env) : 1;
}

const code = (ink, depth) => (depth >= 24 ? `38;2;${RGB[ink].join(';')}` : depth >= 8 ? `38;5;${NEAREST[ink]}` : BASIC[ink]);

/** Two pixels per character: half blocks keep them square. */
export function pixels(rows, depth = 1) {
  const lines = [];
  for (let row = 0; row < rows.length; row += 2) {
    let line = '';
    for (let column = 0; column < rows[row].length; column += 1) {
      const top = rows[row][column], bottom = rows[row + 1]?.[column] ?? '.';
      if (top === '.' && bottom === '.') line += ' ';
      else {
        const block = top === '.' ? '▄' : bottom === '.' ? '▀' : '█', ink = top === '.' ? bottom : top;
        line += depth > 1 && ink !== 'w' ? `\x1b[${code(ink, depth)}m${block}\x1b[39m` : block;
      }
    }
    lines.push(line.trimEnd());
  }
  return lines;
}

const beside = (left, right, gap) => left.map((row, index) => row + '.'.repeat(gap) + right[index]);
const blank = (width) => '.'.repeat(width);
/** The bars at `height` pixels at most, on their base. */
const grown = (height) => MARK.map((row, index) => (index >= 12 - height ? row : blank(row.length)));

/** The logo and the name. A narrow terminal stacks them, a very narrow one shows plain text. */
export function banner({ depth = 1, columns = 80, height = 12 } = {}) {
  const word = [blank(WORD[0].length), blank(WORD[0].length), ...WORD, blank(WORD[0].length), blank(WORD[0].length)];
  const wide = beside(grown(height), word, 4);
  if (columns >= wide[0].length + 4) return pixels(wide, depth);
  return columns >= WORD[0].length + 4 ? [...pixels(grown(height), depth), '', ...pixels(WORD, depth)] : ['tickwise'];
}

/** Colors and layout for one output. Without colors, the text stays the same. */
export function painter(depth = colorDepth()) {
  const paint = (open, close) => (text) => (depth > 1 ? `\x1b[${open}m${text}\x1b[${close}m` : String(text));
  const orange = paint(code('o', depth), 39), blue = paint(code('b', depth), 39), link = paint(code('l', depth), 39), bold = paint(1, 22), dim = paint(2, 22);
  return {
    orange, blue, link, bold, dim,
    section: (title) => `  ${orange('▄█')} ${bold(title.toUpperCase())}`,
    row: (label, value) => `     ${dim(label.padEnd(10))} ${value}`,
    step: (number, text) => `     ${orange(number)}  ${text}`,
    note: (text) => `     ${dim(text)}`,
    /** The base line of the logo: mostly orange, with the blue bar at the end. */
    line: (width = 72) => `  ${orange('▀'.repeat(width - 8))}${blue('▀'.repeat(8))}`,
  };
}

/** A section with its numbered steps. */
export const guide = (paint, title, steps, notes = []) => [paint.section(title), ...steps.map((text, index) => paint.step(index + 1, text)), ...notes.map(paint.note), ''].join('\n');

/** Shows the banner. In a real terminal, the bars grow for a third of a second. */
export async function hello(tagline, stream = process.stdout) {
  const depth = colorDepth(stream), columns = stream.columns ?? 80, paint = painter(depth);
  const show = (height) => banner({ depth, columns, height }).map((line) => `  ${line}`.trimEnd());
  const full = show(12);
  stream.write('\n');
  if (stream.isTTY && depth > 1 && !process.env.CI && (stream.rows ?? 0) > full.length + 2) {
    for (const height of [0, 2, 4, 6, 8, 10]) {
      stream.write(`${show(height).map((line) => `\x1b[2K${line}`).join('\n')}\n`);
      await new Promise((resolve) => setTimeout(resolve, 50));
      stream.write(`\x1b[${full.length}A`);
    }
  }
  stream.write(`${full.map((line) => (depth > 1 ? `\x1b[2K${line}` : line)).join('\n')}\n\n  ${paint.dim(tagline)}\n\n`);
}

const status = (mark) => (text) => `  ${mark}  ${text}`;
export const working = (text) => console.log(status(painter().blue('▄█'))(text));
export const done = (text) => console.log(`${status(painter().orange('██'))(text)}\n`);
/** Shows what went wrong and stops. */
export function fail(text) { console.error(`\n${status(painter(colorDepth(process.stderr)).bold('!!'))(text)}\n`); process.exit(1); }
