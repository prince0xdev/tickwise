/**
 * pnpm release            shows the link that opens the new version on GitHub, already filled in
 * node tools/release.mjs check <tag>          refuses a version that isn't ready
 * node tools/release.mjs collect <tag> <folder>   gathers the built extensions, with clear names
 *
 * The person publishes the version on GitHub. Then .github/workflows/release.yml builds the files and adds them.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fail, painter } from './terminal.mjs';

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const REPOSITORY = 'https://github.com/prince0xdev/tickwise';
const TAG = /^v(\d+\.\d+\.\d+)(-preview\.\d+)?$/;

/** Every place that states a version. */
export const versions = () => Object.fromEntries([
  ...['web', 'vscode', 'browser', 'neovim'].map((app) => [`apps/${app}/package.json`, JSON.parse(readFileSync(at(`apps/${app}/package.json`), 'utf8')).version]),
  ['packages/core/package.json', JSON.parse(readFileSync(at('packages/core/package.json'), 'utf8')).version],
  ['apps/jetbrains/gradle.properties', /^version = (.+)$/m.exec(readFileSync(at('apps/jetbrains/gradle.properties'), 'utf8'))?.[1]],
]);

/** The first version of the changelog, for example "v0.1.0-preview.1". `null` while lines wait under "Unreleased". */
export const latest = (changelog) => TAG.exec(/^## (.+)$/m.exec(changelog)?.[1] ?? '')?.[0] ?? null;

/** Who to thank for a version: each person the changelog names with "Thanks to @name.", and what they did. */
export function thanks(changelog, tag) {
  const [, section = ''] = changelog.split(/^## /m).map((part) => part.split(/\n([^]*)/)).find(([title]) => title === tag) ?? [], people = new Map();
  for (const [, work, names] of section.matchAll(/^- (.+?) Thanks to (@.+)\.$/gm)) for (const [name] of names.matchAll(/@[\w-]+/g)) people.set(name, [...(people.get(name) ?? []), work]);
  return people;
}

/** What stops this version from being published. */
export function problems(tag, { changelog, found }) {
  const number = TAG.exec(tag)?.[1];
  if (!number) return [`"${tag}" isn't a version. Write v1.2.3 or v1.2.3-preview.1.`];
  return [
    ...Object.entries(found).filter(([, version]) => version !== number).map(([file, version]) => `${file} says ${version}, not ${number}.`),
    ...(latest(changelog) === tag ? [] : [`CHANGELOG.md must start with "## ${tag}": rename "## Unreleased".`]),
  ];
}

/** File given to people → what the build made. */
export const files = (tag) => {
  const name = (tool, extension) => `tickwise-${tool}-${tag.slice(1)}.${extension}`;
  return [
    { name: name('vscode', 'vsix'), from: 'apps/vscode/dist/tickwise.vsix' },
    { name: name('jetbrains', 'zip'), from: 'apps/jetbrains/build/distributions' },
    { name: name('chrome', 'zip'), from: 'apps/browser/dist', zip: 'chrome' },
    { name: name('neovim', 'zip'), from: 'apps/neovim/dist', zip: 'tickwise.nvim' },
  ];
};

export function notes(tag, changelog) {
  const people = [...thanks(changelog, tag)];
  const [vscode, jetbrains, chrome, neovim] = files(tag).map(({ name }) => `\`${name}\``);
  return `The extensions, ready to install.
${tag.includes('-') ? "\n**This is a preview.** The server that keeps real data isn't written yet. You can try everything with sample data, but not track your own time.\n" : ''}
| Tool | File | How to install it |
| --- | --- | --- |
| VS Code, Cursor, Windsurf | ${vscode} | Extensions panel, "…" menu, "Install from VSIX…" |
| JetBrains IDEs, 2024.3 or later | ${jetbrains} | Settings, Plugins, gear, "Install Plugin from Disk…". Don't unzip it |
| Chrome, Edge, Brave, Opera | ${chrome} | Unzip it. In \`chrome://extensions\`, turn on "Developer mode", then "Load unpacked" |
| Neovim 0.9 or later, with Node.js 20 | ${neovim} | Unzip it, then add the \`tickwise.nvim\` folder to your runtime path |

The files appear below about ten minutes after the version is published, with their SHA-256 fingerprints.

To try them, [start the demo](${REPOSITORY}/blob/${tag}/README.md), then choose "Try the demo" in the extension.
${people.length ? `\n## Thank you\n\nThese people gave their time to this version:\n\n${people.map(([name, works]) => `- ${name}\n${works.map((work) => `  - ${work}`).join('\n')}`).join('\n')}\n` : ''}
[What's in this version](${REPOSITORY}/blob/${tag}/CHANGELOG.md) · [Where the project is](${REPOSITORY}/blob/${tag}/ROADMAP.md)`;
}

export const link = (tag, changelog) => `${REPOSITORY}/releases/new?${Object.entries({ tag, target: 'main', title: `Tickwise ${tag.slice(1)}`, body: notes(tag, changelog), ...(tag.includes('-') && { prerelease: '1' }) })
  .map(([key, value]) => `${key}=${encodeURIComponent(value).replace(/[()'*]/g, (mark) => `%${mark.charCodeAt(0).toString(16).toUpperCase()}`)}`).join('&')}`;

function collect(tag, folder) {
  const target = resolve(folder);
  mkdirSync(target, { recursive: true });
  const sums = files(tag).map(({ name, from, zip }) => {
    const source = at(from), file = join(target, name);
    if (zip) {
      if (!existsSync(join(source, zip))) throw new Error(`${from}/${zip} isn't built.`);
      execFileSync('zip', ['-qrX', file, zip], { cwd: source });
    } else if (from.endsWith('distributions')) {
      const made = readdirSync(source).filter((item) => item.endsWith('.zip'));
      if (made.length !== 1) throw new Error(`One file expected in ${from}, found ${made.length}.`);
      copyFileSync(join(source, made[0]), file);
    } else copyFileSync(source, file);
    return `${createHash('sha256').update(readFileSync(file)).digest('hex')}  ${name}`;
  });
  writeFileSync(join(target, 'SHA256SUMS.txt'), `${sums.join('\n')}\n`);
  console.log(sums.join('\n'));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [command, given, folder] = process.argv.slice(2), changelog = readFileSync(at('CHANGELOG.md'), 'utf8'), tag = given ?? latest(changelog);
  if (!tag) fail('CHANGELOG.md has lines under "Unreleased". Rename this title to the new version first, for example "## v0.1.0-preview.2".');
  const found = problems(tag, { changelog, found: versions() });
  if (found.length) fail(found.join('\n     '));
  if (command === 'collect') collect(tag, folder);
  else if (command !== 'check') console.log(`\n${painter().section(`Publish ${tag}`)}\n${painter().note('Open this link, read the page, then click "Publish release":')}\n\n${link(tag, changelog)}\n`);
}
