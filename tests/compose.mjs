// Flatten a desk file's Ford imports into one Hoon expression for `vere eval`.
//   node compose.mjs <desk> <file> [--wrap ok|none] [--tail '<hoon>']
// /- and /+ become =/ (face) or =+ (star) over the imported file; /* becomes a
// placeholder cord. Ford compiles each import against zuse alone; here they
// see earlier imports too, which only matters if names collide.
import fs from 'node:fs';
import path from 'node:path';

const [desk, file, ...rest] = process.argv.slice(2);
const opt = {}; for (let i = 0; i < rest.length; i += 2) opt[rest[i].replace(/^--/, '')] = rest[i + 1];

function find(kind, name) {
  const direct = path.join(desk, kind, name + '.hoon');
  if (fs.existsSync(direct)) return direct;
  const parts = name.split('-');
  for (let i = parts.length - 1; i > 0; i--) {
    const p = path.join(desk, kind, ...parts.slice(0, i), parts.slice(i).join('-') + '.hoon');
    if (fs.existsSync(p)) return p;
  }
  const deep = path.join(desk, kind, ...parts) + '.hoon';
  if (fs.existsSync(deep)) return deep;
  throw Error(`cannot find ${kind}/${name}`);
}

const memo = new Map();
function compose(f) {
  if (memo.has(f)) return memo.get(f);
  const src = fs.readFileSync(f, 'utf8').split('\n');
  const head = [];
  let i = 0;
  // ford runes may be preceded by comments/blank lines
  for (; i < src.length; i++) {
    const l = src[i];
    if (/^\s*(::.*)?$/.test(l)) { head.push(l); continue }
    const m = l.match(/^\/([-+*=])\s+(.*)$/);
    if (!m) break;
    const [, rune, body] = m;
    if (rune === '-' || rune === '+') {
      const kind = rune === '-' ? 'sur' : 'lib';
      for (let item of body.split(',').map(s => s.trim()).filter(Boolean)) {
        let face = item, name = item, star = false;
        if (item.startsWith('*')) { star = true; name = item.slice(1) }
        else if (item.includes('=')) { [face, name] = item.split('=') }
        const inner = compose(find(kind, name));
        head.push(star ? `=+  ${inner}` : `=/  ${face}\n${inner}`);
      }
    } else if (rune === '*') {
      const face = body.trim().split(/\s+/)[0];
      head.push(`=/  ${face}  *@t`);
    } else throw Error('unsupported rune /' + rune + ' in ' + f);
  }
  // Ford chains several top-level expressions with =>; this handles the usual
  // agent shape: a |% core closed by -- at column 0, then the agent itself
  let body = src.slice(i);
  const code = body.map((l, k) => [l, k]).filter(([l]) => !/^\s*(::.*)?$/.test(l));
  const close = code.findIndex(([l]) => l === '--');
  if (close >= 0 && close < code.length - 1) body = ['=>', ...body];
  const out = head.join('\n') + '\n' + body.join('\n');
  memo.set(f, out);
  return out;
}

let text = compose(path.resolve(desk, file));
if (opt.tail) text = `=>  ${text}\n${opt.tail}`;
else if ((opt.wrap || 'ok') === 'ok') text = `=<  %ok\n${text}`;
process.stdout.write(text + '\n');
