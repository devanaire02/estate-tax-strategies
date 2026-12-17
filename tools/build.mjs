/* Joins the source files into one page that opens with a double-click: "Estate Tax Strategies.html".
   Run it after a change: node tools/build.mjs */
import { readFileSync as rd, writeFileSync } from 'node:fs'; import { dirname, join, resolve } from 'node:path'; import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..'), seen = new Map(), out = []; let n = 0;
/* the other names on that line: the ones after a comma that isn't inside brackets or quotes */
function more(rest) { const found = []; let deep = 0, quote = ''; for (let i = 0; i < rest.length; i++) { const c = rest[i]; if (quote) { if (c === '\\') i++; else if (c === quote) quote = ''; continue; } if (`'"\``.includes(c)) quote = c; else if ('([{'.includes(c)) deep++; else if (')]}'.includes(c)) deep--; else if (c === ';' && !deep) break; else if (c === ',' && !deep) { const m = rest.slice(i + 1).match(/^\s*([\w$]+)\s*=(?![=>])/); if (m) found.push(m[1]); } } return found; }
function load(f) {
  if (seen.has(f)) return seen.get(f); const id = '$m' + n++; seen.set(f, id); let s = rd(f, 'utf8'), head = ''; const names = new Set();
  s = s.replace(/^import\s+(?:\*\s+as\s+(\w+)|\{([^}]*)\})\s+from\s+'([^']+)';?[ \t]*$/gm, (_, star, list, from) => { const d = load(resolve(dirname(f), from)); head += star ? `const ${star}=${d};` : `const {${list.replace(/\s+as\s+/g, ':')}}=${d};`; return ''; });
  /* a line can export several names at once: export const exact = …, exactS = … */
  s = s.replace(/^export\s+(const|let|class|function|async function)\s+([\w$]+)(.*)$/gm, (_, kind, name, rest) => { names.add(name); if (/const|let/.test(kind)) more(rest).forEach(v => names.add(v)); return `${kind} ${name}${rest}`; });
  s = s.replace(/^export\s+\{([^}]*)\};?/gm, (_, list) => { list.split(',').forEach(v => v.trim() && names.add(v.trim())); return ''; });
  if (/^\s*(import|export)\s/m.test(s)) throw new Error(`${f}: an import or export this script doesn't know how to join`);
  out.push(`/* ${f.slice(root.length + 1)} */\nconst ${id}=(()=>{${head}\n${s}\nreturn {${[...names].join(',')}}})();`); return id;
}
load(join(root, 'js/app.js'));
const put = (page, was, now) => { if (!page.includes(was)) throw new Error('index.html no longer has ' + was); return page.replace(was, () => now); };
let page = rd(join(root, 'index.html'), 'utf8');
for (const f of ['fonts', 'site']) page = put(page, `<link rel="stylesheet" href="css/${f}.css">`, `<style>\n${rd(join(root, `css/${f}.css`), 'utf8')}</style>`);
page = put(page, '<script type="module" src="js/app.js"></script>', `<script>\n${out.join('\n').replace(/<\/script/g, '<\\/script')}\n</script>`);
page = put(page, "['data/rates.json', ", '[');       // a file opened by itself has no data folder: it reads the published rates
const to = join(root, 'Estate Tax Strategies.html'); writeFileSync(to, page); console.log(to, Math.round(page.length / 1024) + ' KB');
