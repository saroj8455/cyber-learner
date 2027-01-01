// Drives the running site in headless Edge/Chrome. Needs `npm install` once.
// Usage: node tests/browser.mjs [screenshot folder]   (BASE and BROWSER env vars override the defaults)
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildSync } from 'esbuild';

const bundle = buildSync({ entryPoints: ['src/app/data/lessons.ts'], bundle: true, format: 'esm', write: false }).outputFiles[0].text;
const { lessons } = await import('data:text/javascript;base64,' + Buffer.from(bundle).toString('base64'));

const base = process.env.BASE || 'http://localhost:8080', shots = process.argv[2];
const exe = process.env.BROWSER || ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync);
if (!exe) throw new Error('No browser found. Set BROWSER to its path.');
const dir = mkdtempSync(join(tmpdir(), 'cl-browser-'));
const proc = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const problems = [], check = (ok, msg) => { if (!ok) problems.push(msg); };
const giveUp = setTimeout(() => { console.error(['Timed out after 60 s; unfinished: ' + [...running], ...problems].join('\n')); proc.kill(); process.exit(1); }, 60000);

const running = new Set();

const portFile = join(dir, 'DevToolsActivePort');
for (let i = 0; i < 100 && !existsSync(portFile); i++) await sleep(100);
await sleep(100);
const port = readFileSync(portFile, 'utf8').split('\n')[0];

const root = new WebSocket((await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()).webSocketDebuggerUrl);
await new Promise((r) => { root.onopen = r; });
let asked = 0;
const newWindow = () => new Promise((r) => {
  const id = ++asked;
  root.addEventListener('message', ({ data }) => { const m = JSON.parse(data); if (m.id === id) r(m.result.targetId); });
  root.send(JSON.stringify({ id, method: 'Target.createTarget', params: { url: 'about:blank', newWindow: true } }));
});

async function tab(name, width, height, dark = false, still = false) {
  running.add(name);
  const id = await newWindow(); // separate windows: a background tab neither paints nor takes screenshots
  const ws = new WebSocket(`ws://127.0.0.1:${port}/devtools/page/${id}`); await new Promise((r) => { ws.onopen = r; });
  let n = 0; const waiting = {};
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) waiting[m.id](m);
    else if (m.method === 'Runtime.exceptionThrown') problems.push(`${name}: ${m.params.exceptionDetails.exception?.description}`);
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') problems.push(`${name}: ${m.params.args.map((a) => a.description || a.value).join(' ')}`); // Angular reports errors here
    else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') problems.push(`${name}: ${m.params.entry.text}`);
  };
  const cmd = (method, params = {}) => new Promise((r) => { waiting[++n] = r; ws.send(JSON.stringify({ id: n, method, params })); });
  const run = async (expression) => { const r = (await cmd('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result; if (r.exceptionDetails) problems.push(`${name}: ${expression}: ${r.exceptionDetails.exception?.description}`); return r.result?.value; };
  await cmd('Runtime.enable'); await cmd('Log.enable'); await cmd('Page.enable');
  await cmd('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await cmd('Emulation.setFocusEmulationEnabled', { enabled: true });
  await cmd('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }, { name: 'prefers-reduced-motion', value: still ? 'reduce' : 'no-preference' }] });
  await cmd('Page.navigate', { url: base });
  for (let i = 0; i < 100 && !(await run("!!document.querySelector('main h1')")); i++) await sleep(100);
  const go = async (hash) => {
    // <main> carries the address of the page that is on screen
    const shown = await run(`new Promise(r => { location.hash = '${hash}'; const end = Date.now() + 5000; (function look() { if (document.querySelector('main').dataset.url === '${hash.slice(1)}') r(true); else if (Date.now() > end) r(false); else setTimeout(look, 10); })(); })`);
    check(shown, `${name} ${hash}: page did not open`);
    const wide = await run('document.documentElement.scrollWidth - innerWidth');
    check(wide <= 0, `${name} ${hash}: page is ${wide}px too wide`);
  };
  const shot = async (file) => { if (shots) writeFileSync(join(shots, `${file}.png`), Buffer.from((await cmd('Page.captureScreenshot')).result.data, 'base64')); };
  return { run, go, shot, end: () => running.delete(name) };
}

// Every step of every lesson; labels must stay inside the drawing.
async function walk(name, part, width, still) {
  const t = await tab(name, width, 900, false, still);
  for (const l of part) for (let s = 1; s <= l.steps.length + 1; s++) {
    await t.go(`#/lesson/${l.id}/${s}`);
    const r = await t.run(`(() => { const svg = document.querySelector('#scene'), b = svg.getBoundingClientRect();
      if (!svg.animationsPaused()) svg.setCurrentTime(20);
      return { h: document.querySelector('.text h2')?.textContent, out: [...svg.querySelectorAll('text,.note rect,.packet rect')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < b.left - 1 || r.right > b.right + 1 || r.top < b.top - 1 || r.bottom > b.bottom + 1); }).map(e => e.textContent || e.parentNode.textContent.trim()) }; })()`);
    check(r?.h === (l.steps[s - 1]?.title ?? l.quiz[0]), `${name} ${l.id}/${s}: wrong heading ${r?.h}`);
    check(!r?.out.length, `${name} ${l.id}/${s}: clipped ${r?.out}`);
  }
  t.end();
}

async function interact() {
  const t = await tab('interact', 1280, 860);
  check(await t.run("document.querySelectorAll('#map a').length") === lessons.length, 'map: station count');
  await t.run("const f = document.getElementById('find'); f.value = 'backup'; f.dispatchEvent(new Event('input'))");
  check(await t.run("document.querySelector('#map').textContent.includes('hostage')"), 'search misses ransomware');
  await t.shot('search');
  await t.run("const g = document.getElementById('find'); g.value = ''; g.dispatchEvent(new Event('input')); document.querySelector('[data-level=Advanced] button').click()");
  check(await t.run("document.querySelectorAll('#map a').length") === lessons.filter((l) => l.level === 'Advanced').length, 'level filter');
  await t.go('#/lesson/vm-privesc/4'); await sleep(300); await t.shot('code');
  check(await t.run("fetch(document.querySelector('.code a').href).then(r => r.text()).then(x => x.startsWith('#!/usr/bin/env bash\\n'))"), 'script download');
  await t.go('#/'); await t.run("document.querySelector('[data-level=All] button').click()");
  await t.go('#/lesson/https/1'); await sleep(1700); await t.shot('lesson');
  await t.run("document.querySelector('[data-id=tap]').dispatchEvent(new MouseEvent('click', { bubbles: true }))");
  check(await t.run("document.querySelectorAll('.node.dim').length") === 1, 'selecting a part does not dim the unconnected one');
  check(/connects to Browser/.test(await t.run("document.querySelector('.hint').textContent")), 'selected part is not described'); await t.shot('trace');
  await t.run("document.querySelector('#pause').click()");
  check(await t.run("document.querySelector('#scene').animationsPaused()"), 'pause does not pause');
  await t.run("document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}))"); await sleep(80);
  check((await t.run('location.hash')).endsWith('https/2'), 'arrow key does not advance');
  await t.go('#/lesson/https/5');
  await t.run(`[...document.querySelectorAll('.options button')].find(b => b.textContent.trim() === ${JSON.stringify(lessons.find((l) => l.id === 'https').quiz[1])}).click()`);
  check(await t.run("localStorage.getItem('cl:done')") === '["https"]', 'progress not saved'); await t.shot('check');
  await t.go('#/'); check(await t.run("document.querySelectorAll('a.done').length") === 1, 'map does not show progress'); await sleep(2200); await t.shot('home');
  await t.go('#/quiz');
  for (let i = 0; i < 10; i++) await t.run("document.querySelector('.options button').click(); document.querySelector('.after button').click()");
  check(/out of 10/.test(await t.run("document.querySelector('h1').textContent")), 'quiz does not finish'); await sleep(1200); await t.shot('quiz-result'); await t.run("document.querySelector('#again').click()"); await t.shot('quiz');
  await t.go('#/labs'); await t.run("document.querySelector('#c-crack').click()");
  check(await t.run("document.querySelectorAll('#c-all li')[2].textContent") === 'Meet me by the old clock', 'cipher lab wrong'); await t.shot('labs');
  for (let i = 1; i < 4; i++) { await t.run(`document.querySelectorAll('[role=tab]')[${i}].click()`); await sleep(700); await t.shot('labs-' + (i + 1)); }
  await t.go('#/incidents'); await sleep(900); await t.shot('incidents');
  await t.go('#/nope'); check(await t.run("document.querySelector('h1').textContent") === 'No such stop', 'missing page');
  await t.run("document.querySelector('#theme').click()"); await t.shot('not-found'); check(await t.run('document.documentElement.dataset.theme') === 'dark', 'theme toggle');
  t.end();
}

async function small() {
  const t = await tab('phone', 375, 800, true);
  await sleep(1800); await t.shot('phone-home'); await t.go('#/lesson/open-wifi/3'); await sleep(5200); await t.shot('phone-lesson');
  await t.go('#/lesson/vm-privesc/2'); await sleep(4000); await t.run('scrollTo(0, 420)'); await t.shot('phone-code');
  for (const p of ['labs', 'quiz', 'incidents']) { await t.go('#/' + p); await sleep(800); await t.shot('phone-' + p); }
  t.end();
}

const half = Math.ceil(lessons.length / 2);
await Promise.all([walk('wide', lessons.slice(0, half), 1280, false), walk('wide-still', lessons.slice(half), 1280, true), walk('narrow-still', lessons.slice(0, half), 375, true), walk('narrow', lessons.slice(half), 375, false), interact(), small()]);
clearTimeout(giveUp);
const closed = new Promise((r) => { proc.once('exit', r); }); proc.kill(); await closed; await sleep(300);
try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* temp folder; the OS cleans it */ }
console.log(problems.length ? problems.join('\n') : 'Browser checks passed');
process.exit(problems.length ? 1 : 0);
