import { writeFileSync } from 'node:fs';

const COUNT = 6000;
const SOURCE = 'https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/en/en_50k.txt';
const BLOCK = 'https://raw.githubusercontent.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words/master/en';
const JOIN = { don: "don't", didn: "didn't", doesn: "doesn't", isn: "isn't", wasn: "wasn't", aren: "aren't",
  weren: "weren't", haven: "haven't", hasn: "hasn't", couldn: "couldn't", wouldn: "wouldn't", shouldn: "shouldn't" };

const text = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.text(); };
const blocked = new Set((await text(BLOCK)).split('\n').map((w) => w.trim()).filter(Boolean));
const words = [];
for (const line of (await text(SOURCE)).split('\n')) {
  let w = line.split(' ')[0];
  if (!/^[a-z]+$/.test(w) || (w.length === 1 && w !== 'a' && w !== 'i') || blocked.has(w)) continue;
  w = JOIN[w] ?? w;
  if (!words.includes(w)) words.push(w);
  if (words.length === COUNT) break;
}
writeFileSync(new URL('../src/words.js', import.meta.url), `export default ${JSON.stringify(words.join(' '))};
`);
console.log(words.length, 'words;', words.slice(0, 30).join(' '));
