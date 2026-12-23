// Collects the current game into mobile/www and adds the phone layer to it.
//   node build-web.mjs              the game in the folder above
//   node build-web.mjs --game DIR   a game folder somewhere else
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), www = join(here, 'www');
const at = process.argv.indexOf('--game'), game = resolve(at > 0 ? process.argv[at + 1] : join(here, '..'));
const fail = msg => { console.error('build-web: ' + msg); process.exit(1); };
if (!existsSync(join(game, 'index.html'))) fail('no index.html in ' + game);

// Every file of the game ships, so a new level or language file never has to be listed here. Left out: hidden files and
// what only the website, the Windows app or GitHub uses. (The apps carry all files themselves, so no service worker.)
const SKIP = new Set(['mobile', 'desktop', 'node_modules', 'store', 'promo', 'drop', 'sw.js', 'manifest.webmanifest', 'README.md', 'package.json', 'package-lock.json']);
const TEXT = new Set(['.js', '.html', '.css']);

rmSync(www, { recursive: true, force: true });
let files = 0, bytes = 0;
(function copy(dir) {
  for (const name of readdirSync(dir)) {
    if (name.startsWith('.') || name.endsWith('.zip') || (dir === game && SKIP.has(name))) continue;
    const from = join(dir, name);
    if (statSync(from).isDirectory()) { copy(from); continue; }
    let to = join(www, relative(game, from));
    mkdirSync(dirname(to), { recursive: true });
    // iPhones do not recognise .mjs as JavaScript and would refuse to run it: those files ship as .mjs.js
    if (extname(name) === '.mjs') to += '.js';
    if (TEXT.has(extname(to))) {
      const src = readFileSync(from, 'utf8'), out = src.replace(/(['"`][^'"`\s]+\.mjs)(?=['"`])/g, '$1.js');
      writeFileSync(to, out);
    } else copyFileSync(from, to);
    files++; bytes += statSync(to).size;
  }
})(game);

// the phone layer goes last in the page: its styles win, and its script still runs before the game's modules
for (const f of ['pk-mobile.js', 'pk-mobile.css']) copyFileSync(join(here, 'layer', f), join(www, f));
const page = join(www, 'index.html'), tags = '<link rel="stylesheet" href="pk-mobile.css">\n<script src="pk-mobile.js"></script>\n';
let html = readFileSync(page, 'utf8').replace(/<link\b[^>]*rel="manifest"[^>]*>\s*/i, '');
const end = html.lastIndexOf('</body>');
html = end < 0 ? html + tags : html.slice(0, end) + tags + html.slice(end);
writeFileSync(page, html);

// the apps carry the game's own version number: 12.0.1 becomes version code 120001
const read = f => existsSync(join(game, f)) ? readFileSync(join(game, f), 'utf8') : '';
const found = /\bVERSION\s*=\s*['"](\d+(?:\.\d+){1,2})['"]/.exec(read('main.js')) || /"version"\s*:\s*"(\d+(?:\.\d+){1,2})"/.exec(read('desktop/package.json'));
if (!found) fail('no version number in main.js or desktop/package.json');
const [a, b = 0, c = 0] = found[1].split('.').map(Number), name = [a, b, c].join('.'), code = a * 10000 + b * 100 + c;
writeFileSync(join(here, 'app-version.json'), JSON.stringify({ name, code }) + '\n');
console.log(`Paytak ${name} (${code}): ${files} files, ${(bytes / 1048576).toFixed(1)} MB in mobile/www`);
