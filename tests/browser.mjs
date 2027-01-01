// Drives the running site in headless Edge/Chrome. Needs `npm install` once.
// Usage: node tests/browser.mjs [screenshot folder]   (BASE and BROWSER env vars override the defaults)
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildSync } from 'esbuild';

const bundle = buildSync({ stdin: { contents: "export * from './src/app/data/lessons'; export * from './src/app/data/missions'; export * from './src/app/data/defences'; export * from './src/app/data/scenarios';", resolveDir: '.' }, bundle: true, format: 'esm', write: false }).outputFiles[0].text;
const { lessons, missions, scenarios, defences } = await import('data:text/javascript;base64,' + Buffer.from(bundle).toString('base64'));

const base = process.env.BASE || 'http://localhost:8080', shots = process.argv.slice(2).find((a) => !a.startsWith('--'));
const exe = process.env.BROWSER || ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync);
if (!exe) throw new Error('No browser found. Set BROWSER to its path.');
const dir = mkdtempSync(join(tmpdir(), 'cl-browser-'));
const proc = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--inprivate', '--incognito', '--disable-sync', '--disable-features=msImplicitSignin,msEdgeAutoSignIn,PasswordManagerOnboarding', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const problems = [], check = (ok, msg) => { if (!ok) problems.push(msg); };
const part = process.argv.find((a) => a.startsWith('--part='))?.slice(7); // 'lessons' or 'pages'; without it, both
const giveUp = setTimeout(() => { console.error(['Timed out after 90 s; unfinished: ' + [...running], ...problems].join('\n')); proc.kill(); process.exit(1); }, 90000);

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
    const r = await t.run(`(async () => { const svg = document.querySelector('#scene'), b = svg.getBoundingClientRect();
      if (!svg.animationsPaused()) svg.setCurrentTime(20);
      if (${l === part[0] && s === 1}) await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); // a new tab has not drawn yet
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
  check(await t.run("'lesson:https' in JSON.parse(localStorage.getItem('cl:progress')).done"), 'progress not saved'); await t.shot('check');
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
  for (const p of ['labs', 'quiz', 'incidents', 'practice', 'defend', 'defend/session', 'mission/open-port', 'simulator/kind-invoice', 'paths', 'review', 'account', 'class', 'certificate/starter']) { await t.go('#/' + p); await sleep(800); await t.shot('phone-' + p.split('/')[0]); }
  t.end();
}

// Solve every mission by typing, and take the best route through every incident.
async function practise() {
  const t = await tab('practise', 1280, 900);
  await t.go('#/practice'); await sleep(900); await t.shot('practice');
  for (const m of missions) {
    await t.go('#/mission/' + m.id); await sleep(60);
    for (const g of m.goals) {
      const typed = g.command.includes('PID') ? "'sudo kill ' + [...document.querySelectorAll('.screen pre')].map(p => /www-data +(\\d+) 97/.exec(p.textContent)).filter(Boolean).at(-1)[1]" : JSON.stringify(g.command);
      await t.run(`(() => { const c = document.getElementById('cmd'); c.value = ${typed}; c.form.requestSubmit(); })()`);
      if (m.id === 'ssh-break-in' && g === m.goals[2]) { await sleep(1900); await t.shot('mission'); }
    }
    check(await t.run("document.querySelectorAll('.goals li.met').length") === m.goals.length && await t.run("!!document.querySelector('.solved')"), `mission ${m.id} not solved in the browser`);
  }
  await sleep(700); await t.shot('mission-done');
  for (const s of scenarios) {
    await t.go('#/simulator/' + s.id); await sleep(60);
    for (let at = s.first, n = 0; at; n++) {
      const c = s.stages[at].choices.find((x) => x.best); at = c.next;
      await t.run(`[...document.querySelectorAll('.options button')].find(b => b.textContent.trim() === ${JSON.stringify(c.text)}).click()`);
      if (s.id === 'noisy-server' && n === 1) { await sleep(1600); await t.shot('simulator'); }
      await t.run("document.getElementById('onward').click()");
    }
    check(+(await t.run("document.querySelector('.ring text').textContent")) >= 90, `incident ${s.id}: best route scores low`);
  }
  await sleep(1100); await t.shot('simulator-end');
  t.end();
}

// Progress made in one tab must survive a save from another.
async function twoTabs() {
  const [a, b] = [await tab('tab one', 900, 700), await tab('tab two', 900, 700)];
  const finish = async (t, id) => {
    await t.go('#/lesson/' + id + '/5');
    await t.run(`[...document.querySelectorAll('.options button')].find(b => b.textContent.trim() === ${JSON.stringify(lessons.find((l) => l.id === id).quiz[1])}).click()`); await sleep(200);
  };
  await finish(a, 'hashes'); await finish(b, 'layers');
  check(await b.run("['hashes', 'layers'].every(l => 'lesson:' + l in JSON.parse(localStorage.getItem('cl:progress')).done)"), 'one tab overwrote the progress of another');
  a.end(); b.end();
}

// Every defence topic, both sides, on a wide and a narrow screen.
async function defend() {
  const clipped = "[...document.querySelectorAll('#scene text')].filter(e => { const r = e.getBoundingClientRect(), b = document.querySelector('#scene').getBoundingClientRect(); return r.width && (r.left < b.left - 1 || r.right > b.right + 1 || r.top < b.top - 1 || r.bottom > b.bottom + 1); }).map(e => e.textContent).join()";
  for (const [name, width] of [['defend', 1280], ['defend-phone', 375]]) {
    const t = await tab(name, width, 950, false, width < 500);
    for (const d of defences) {
      await t.go('#/defend/' + d.id); await sleep(40);
      for (const side of ['attack', 'fix']) {
        await t.run(`document.querySelector('[data-side=${side}] button').click(); { const s = document.querySelector('#scene'); if (!s.animationsPaused()) s.setCurrentTime(20); }`); await sleep(60);
        const cut = await t.run(clipped); check(!cut, `${name} ${d.id}/${side}: clipped ${cut}`);
        check((await t.run("document.querySelector('.text p').textContent")) === d[side].summary, `${d.id}/${side}: wrong text`);
        check((await t.run('document.documentElement.scrollWidth - innerWidth')) <= 0, `${name} ${d.id}/${side}: page too wide`);
        check(await t.run("(() => { const l = [...document.querySelectorAll('.traffic > div')].map(e => e.getBoundingClientRect().top); return l.every((y, i) => !i || y > l[i - 1]); })()"), `${name} ${d.id}/${side}: traffic lines are not below each other`);
      }
      if (width > 500 && d.id === 'session') { await t.run("document.querySelector('[data-side=attack] button').click()"); await sleep(1500); await t.shot('defence'); await t.run("document.querySelector('[data-side=fix] button').click(); document.querySelector('.traffic').scrollIntoView()"); await sleep(500); await t.shot('defence-fix'); }
    }
    if (width > 500) {
      await t.run("document.querySelector('[data-language=plain] button').click()"); await sleep(60); check(/any language/.test(await t.run("document.querySelector('.code .caption').textContent")), 'language switch');
      await t.go('#/defend'); await sleep(900); await t.shot('defend');
      check((await t.run("document.querySelectorAll('.findings .bad').length")) === 2, 'checker: risky answer'); await t.run("document.getElementById('try-safe').click()"); await sleep(60);
      check((await t.run("document.querySelectorAll('.findings .bad, .findings .warn').length")) === 0, 'checker: safe answer'); await t.run("document.getElementById('try-request').click(); document.getElementById('checker').scrollIntoView()"); await sleep(300); await t.shot('checker');
    }
    t.end();
  }
}

// The loader and the error dialogs, with a pretend server so that every failure can be staged.
async function waiting() {
  const t = await tab('waiting', 1100, 850);
  const until = async (what, js, ms = 4000) => { for (let i = 0; i < ms / 50; i++) { if (await t.run(js)) return true; await sleep(50); } check(false, 'waiting: ' + what); return false; };
  const text = (sel) => t.run(`document.querySelector('${sel}')?.textContent.trim() ?? ''`);
  const press = (label) => t.run(`[...document.querySelectorAll('.problem-dialog button')].find(b => b.textContent.trim() === '${label}').click()`);
  const closed = () => until('dialog closes', "!document.querySelector('.problem-dialog')");
  await t.go('#/account'); await until('demo chips', "!!document.querySelector('.demo')");
  // __plan: what the next answers are. A number is a status, 'net' a broken connection, 'hang' never answers.
  await t.run(`window.__plan = []; window.__calls = 0; window.fetch = (u, o) => { __calls++; const p = __plan.shift() ?? 'hang';
    return p === 'net' ? Promise.reject(new TypeError('x')) : p === 'hang' ? new Promise((_, no) => o.signal.addEventListener('abort', () => no(o.signal.reason)))
      : Promise.resolve(new Response(JSON.stringify(p === 200 ? { user: null } : { error: p === 409 ? 'That email already has an account. Try signing in.' : 'x' }), { status: p })); }`);
  const signIn = (plan) => t.run(`__calls = 0; __plan = ${JSON.stringify(plan)}; (() => { for (const [id, v] of [['email', 'a@b.test'], ['password', 'wrong password']]) { const i = document.getElementById(id); i.value = v; i.dispatchEvent(new Event('input')); } document.getElementById('enter').click(); })()`);

  await signIn([401]); await until('wrong password', "/did not match/.test(document.querySelector('.problem-dialog')?.textContent)"); await sleep(600); await t.shot('problem-password');
  check((await t.run("document.querySelectorAll('.problem-dialog button').length")) === 1, 'a simple problem needs one button'); await press('OK'); await closed();

  await signIn(['net', 'net', 'net', 429]);
  await until('retry message', "/attempt 2 of 3/.test(document.querySelector('.loader-card .sub')?.textContent)"); await sleep(250); await t.shot('loader-retry');
  await until('dialog after three tries', "!!document.querySelector('.problem-dialog')", 6000); check((await t.run('__calls')) === 3, 'not tried three times'); await sleep(600); await t.shot('problem-network');
  await press('Try again'); await until('second dialog', "/Too many tries/.test(document.querySelector('.problem-dialog')?.textContent)"); await press('OK'); await closed();

  await signIn([503, 500]); await until('recovers from 503, then explains 500', "/our side/.test(document.querySelector('.problem-dialog')?.textContent)", 6000); await press('Close'); await closed();

  await signIn(['hang']); await until('loader', "!!document.querySelector('.loader-card')"); await sleep(700); await t.shot('loader');
  check(await t.run("(() => { scrollTo(0, 0); const r = document.querySelector('.me-link').getBoundingClientRect(); return !!document.elementFromPoint(r.x + 5, r.y + 5)?.closest('.shield'); })()"), 'the page can be clicked while waiting');
  await t.run("location.hash = '#/paths'"); await sleep(300); check(!(await t.run("!!document.querySelector('.journey-card')")), 'navigation is not held back');
  check(await t.run("!document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }))"), 'keys are not held back');
  await until('slow message', "/longer than usual/.test(document.querySelector('.loader-card .sub')?.textContent)", 6000);
  await until('very slow message', "/seems slow/.test(document.querySelector('.loader-card .title')?.textContent)", 8000); await t.shot('loader-slow');
  await t.run("__plan = [409]"); await until('gives up waiting and asks again', "/already/.test(document.querySelector('.problem-dialog')?.textContent)", 9000); await press('OK');
  await until('held navigation goes ahead', "!!document.querySelector('.journey-card')");

  await t.go('#/account'); await t.run("Object.defineProperty(navigator, 'onLine', { value: false, configurable: true })");
  await until('form', "!!document.getElementById('enter') && !document.querySelector('.shield')", 6000);
  await signIn(['net', 'net', 'net']); await until('offline', "/You are offline/.test(document.querySelector('.problem-dialog')?.textContent)", 6000); await press('Close'); await closed();
  t.end();
}

// Runs last and on its own: tabs share cookies. Storage is emptied first so nothing is added to the demo accounts.
async function accounts() {
  const t = await tab('accounts', 1280, 900);
  const open = async (email, name) => {
    await t.run("localStorage.clear(); location.hash = '#/account'; location.reload()"); await sleep(900);
    await t.run(`[...document.querySelectorAll('.demo mat-chip-option')].find(c => c.textContent.includes('${name}')).querySelector('button').click()`); await sleep(250);
    check(await t.run("document.getElementById('email').value") === email + '@demo.test' && await t.run("document.getElementById('password').value.length") > 9, 'chip does not fill the form');
    if (email === 'linux') await t.shot('chips');
    await t.run("document.getElementById('enter').click()");
    for (let i = 0; i < 60 && !(await t.run("/paths|class/.test(document.querySelector('main').dataset.url)")); i++) await sleep(100);
  };
  const leave = async () => {
    await t.go('#/account'); await t.run("document.getElementById('sign-out').click()");
    for (let i = 0; i < 50 && !(await t.run("!!document.getElementById('enter') && !document.querySelector('.shield')")); i++) await sleep(100);
    check(await t.run("JSON.stringify(JSON.parse(localStorage.getItem('cl:progress')).done)") === '{}', 'signing out leaves progress behind');
  };
  await open('linux', 'Lina');
  check(/Lina/.test(await t.run("document.querySelector('.me-link').textContent")), 'demo student is not signed in'); await sleep(900); await t.shot('paths');
  await t.go('#/certificate/linux-admin'); await sleep(200); check(/Lina Linux/.test(await t.run("document.querySelector('.holder')?.textContent")), 'certificate'); await t.shot('certificate');
  await t.go('#/review'); await sleep(200); check(await t.run("!!document.querySelector('.options button')"), 'no review question'); await t.shot('review');
  await t.go('#/account'); await sleep(200); await t.shot('account'); await leave(); await sleep(400);
  check(await t.run("document.getElementById('email').value + document.getElementById('password').value") === '', 'the test browser filled in a saved login: it must not see your own profile'); await t.shot('sign-in');
  await open('teacher', 'Tara'); await sleep(700);
  check(await t.run("document.querySelectorAll('tbody tr').length") === 3, 'teacher does not see three students'); await t.shot('class');
  // this time from the menu in the top bar, on a page other than the account page
  await t.go('#/practice'); await t.run("document.querySelector('.me-link').click()"); await sleep(500); await t.shot('account-menu');
  await t.run("document.getElementById('menu-sign-out').click()");
  for (let i = 0; i < 50 && !(await t.run("!!document.getElementById('enter') && !document.querySelector('.shield')")); i++) await sleep(100);
  check(/Sign in/.test(await t.run("document.querySelector('.me-link').textContent")), 'the menu does not sign out');
  t.end();
}

const half = Math.ceil(lessons.length / 2);
if (part !== 'pages') await Promise.all([walk('wide', lessons.slice(0, half), 1280, false), walk('wide-still', lessons.slice(half), 1280, true), walk('narrow-still', lessons.slice(0, half), 375, true), walk('narrow', lessons.slice(half), 375, false)]);
if (part !== 'lessons') { await Promise.all([interact(), small(), practise(), waiting(), defend()]); await twoTabs(); await accounts(); }
clearTimeout(giveUp);
const closed = new Promise((r) => { proc.once('exit', r); }); proc.kill(); await closed; await sleep(300);
try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* temp folder; the OS cleans it */ }
console.log(problems.length ? problems.join('\n') : 'Browser checks passed');
process.exit(problems.length ? 1 : 0);
