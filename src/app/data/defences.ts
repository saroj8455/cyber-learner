// The Defend section: how requests, cookies and traffic are abused, and how to stop it in any language.
// Each topic shows the attack only as far as needed to recognise and fix it. In template strings write \${ for ${.
import { Diagram, Step } from './model';

/** A line of traffic. `mark` colours it; `note` explains it. */
export interface Wire { text: string; mark?: 'bad' | 'good'; note?: string }
export interface Side { summary: string; scene: Partial<Step>; wire: Wire[]; node: string }
export interface Defence extends Diagram {
  title: string;
  icon: string;
  blurb: string;
  attack: Side;
  fix: Side;
  /** The same logic without a language. */
  plain: string;
  /** Optional setting for the server in front. */
  proxy?: string;
  rules: string[];
  test: { code: string; out?: string };
  lessons: string[];
}

export const defences: Defence[] = [
  {
    id: 'host', title: 'The Host header lies', icon: 'globe', blurb: 'The server asks the visitor for its own name, and builds a password link from the answer.',
    nodes: { crook: [110, 110, 'bug', 'Attacker'], app: [400, 110, 'server', 'Your app'], mail: [400, 320, 'mail', 'Reset email'], user: [690, 320, 'person', 'Real user'], evil: [690, 110, 'globe', 'evil.example'] },
    links: [['crook', 'app'], ['app', 'mail'], ['mail', 'user'], ['user', 'evil']],
    attack: {
      summary: 'The attacker asks for a password reset for somebody else, and writes their own domain into the Host header. Your app puts that domain into the link. The victim gets a genuine email from you, clicks, and hands over the reset token.',
      scene: { bad: ['app', 'mail', 'evil'], send: [['crook', 'app', 'Host: evil', 'bad'], ['app', 'mail', 'evil link', 'bad'], ['user', 'evil', 'reset token', 'bad']] },
      wire: [{ text: 'POST /forgot HTTP/1.1' }, { text: 'Host: evil.example', mark: 'bad', note: 'Chosen by the sender, like every header.' }, { text: 'Content-Type: application/json' }, { text: '' }, { text: '{ "email": "victim@example.com" }' }],
      node: `app.post('/forgot', async (req, res) => {
  const token = await createResetToken(req.body.email);
  // the visitor decides where this link points
  const link = \`https://\${req.headers.host}/reset?token=\${token}\`;
  await sendMail(req.body.email, link);
  res.sendStatus(204);
});`,
    },
    fix: {
      summary: 'The app knows its own address from its settings. Requests for any other name are refused before they reach your code.',
      scene: { ok: ['app', 'mail', 'user'], send: [['crook', 'app', 'Host: evil', 'bad'], ['app', 'mail', 'your link', 'safe'], ['mail', 'user', 'safe to open', 'safe']], note: { app: 'knows its name' } },
      wire: [{ text: 'POST /forgot HTTP/1.1' }, { text: 'Host: evil.example', mark: 'bad' }, { text: '' }, { text: 'HTTP/1.1 421 Misdirected Request', mark: 'good', note: 'This server does not answer to that name.' }],
      node: `const SITE = new URL(process.env.SITE_URL);   // https://shop.example

app.use((req, res, next) =>
  req.headers.host === SITE.host ? next() : res.status(421).end());

app.post('/forgot', async (req, res) => {
  const token = await createResetToken(req.body.email);
  const link = new URL('/reset', SITE);
  link.searchParams.set('token', token);
  await sendMail(req.body.email, link.href);
  res.sendStatus(204);
});`,
    },
    plain: `SITE = address from configuration, never from the request

for every request:
    if request.host is not SITE.host:
        answer 421 and stop

link = SITE + "/reset?token=" + url_encode(token)`,
    proxy: `# Requests for unknown names end here
server {
  listen 80 default_server;
  server_name _;
  return 444;
}`,
    rules: ['Your own address is a setting, not a question for the visitor.', 'Refuse unknown host names at the first server.', 'Treat X-Forwarded-Host with the same suspicion.'],
    test: { code: "curl -si -H 'Host: evil.example' http://localhost:3000/ | head -n 1", out: 'HTTP/1.1 421 Misdirected Request' }, lessons: ['phishing', 'certificates'],
  },
  {
    id: 'forwarded', title: 'A borrowed address', icon: 'route', blurb: 'X-Forwarded-For says where a request came from. Unfortunately, it says whatever the sender likes.',
    nodes: { crook: [110, 200, 'bug', 'Attacker'], proxy: [390, 200, 'router', 'Your proxy'], app: [680, 110, 'server', 'Your app'], limit: [680, 320, 'shield', 'Login limit'] },
    links: [['crook', 'proxy'], ['proxy', 'app'], ['app', 'limit']],
    attack: {
      summary: 'The app limits logins per address, and reads the address from X-Forwarded-For. The attacker invents a new address for each guess, so the limit never triggers. The same trick gets past lists such as “only from the office”.',
      scene: { bad: ['limit', 'app'], send: [['crook', 'proxy', 'I am 10.0.0.1', 'bad'], ['proxy', 'app', 'passed on', 'bad'], ['app', 'limit', 'new visitor!', 'bad']] },
      wire: [{ text: 'POST /login HTTP/1.1' }, { text: 'Host: shop.example' }, { text: 'X-Forwarded-For: 10.0.0.1', mark: 'bad', note: 'Invented. The next request will say 10.0.0.2.' }],
      node: `function clientIp(req) {
  // believes the sender
  return req.headers['x-forwarded-for'] ?? req.socket.remoteAddress;
}
if (await tooManyLogins(clientIp(req))) return res.sendStatus(429);`,
    },
    fix: {
      summary: 'Your own proxy writes the header from the real connection and discards what the client sent. The app is told exactly how many proxies are yours, and it cannot be reached around them.',
      scene: { ok: ['proxy', 'app', 'limit'], send: [['crook', 'proxy', 'I am 10.0.0.1', 'bad'], ['proxy', 'app', '203.0.113.77', 'safe'], ['app', 'limit', 'guess 6: stop', 'safe']], note: { proxy: 'writes the truth' } },
      wire: [{ text: 'POST /login HTTP/1.1' }, { text: 'Host: shop.example' }, { text: 'X-Forwarded-For: 203.0.113.77', mark: 'good', note: 'Written by your proxy, from the real connection.' }],
      node: `app.set('trust proxy', 1);      // exactly one proxy in front, and it is ours

app.post('/login', async (req, res) => {
  // count by account as well: many addresses can attack one account
  if (await tooManyLogins(req.ip) || await tooManyLogins(req.body.email))
    return res.sendStatus(429);
  // ...
});`,
    },
    plain: `PROXIES = how many of our own proxies are in front

if connection does not come from one of our proxies:
    ip = address of the connection
else:
    ip = entry number PROXIES, counted from the RIGHT of X-Forwarded-For

limit by ip, and also by account`,
    proxy: `location / {
  proxy_pass http://app:3000;
  proxy_set_header X-Forwarded-For $remote_addr;   # replace, do not append
}`,
    rules: ['Only the part your own proxy wrote can be trusted.', 'Close the app’s port to everybody except the proxy.', 'An address is a hint for limits, never proof of identity.'],
    test: { code: "for i in 1 2 3 4 5 6 7 8 9 10; do\n  curl -s -o /dev/null -w '%{http_code}\\n' -H \"X-Forwarded-For: 10.0.0.$i\" \\\n    -H 'Content-Type: application/json' -d '{\"email\":\"test@example.com\",\"password\":\"x\"}' \\\n    http://localhost:3000/login\ndone", out: '401\n401\n401\n401\n401\n429\n429\n429\n429\n429' }, lessons: ['script-ssh', 'segmentation'],
  },
  {
    id: 'identity', title: '“I am the admin”', icon: 'person', blurb: 'Headers such as X-User-Id and X-Role are handy between your own services. Visitors can write them too.',
    nodes: { crook: [110, 200, 'bug', 'Attacker'], gate: [380, 200, 'shield', 'Gateway'], api: [660, 110, 'server', 'Orders API'], sess: [660, 320, 'key', 'Sessions'] },
    links: [['crook', 'gate'], ['gate', 'api'], ['gate', 'sess'], ['api', 'sess']],
    attack: {
      summary: 'The gateway signs people in and tells the API who they are in a header. But it passes on headers it did not write. The attacker adds X-Role: admin and the API believes it.',
      scene: { bad: ['api'], send: [['crook', 'gate', 'X-Role: admin', 'bad'], ['gate', 'api', 'X-Role: admin', 'bad'], ['api', 'gate', 'all orders', 'bad']] },
      wire: [{ text: 'GET /orders HTTP/1.1' }, { text: 'Host: api.shop.example' }, { text: 'X-User-Id: 1', mark: 'bad', note: 'A claim, not a proof.' }, { text: 'X-Role: admin', mark: 'bad', note: 'Typed by the visitor.' }],
      node: `app.get('/orders', async (req, res) => {
  if (req.headers['x-role'] !== 'admin') return res.sendStatus(403);
  res.json(await allOrders());
});`,
    },
    fix: {
      summary: 'Identity comes from something the visitor cannot invent: a random session looked up on the server, or a token with a checked signature. The gateway deletes identity headers that arrive from outside.',
      scene: { ok: ['gate', 'api', 'sess'], send: [['crook', 'gate', 'X-Role: admin', 'bad'], ['gate', 'sess', 'who is this?', 'safe'], ['gate', 'api', 'nobody', 'safe']], note: { gate: 'header removed' } },
      wire: [{ text: 'GET /orders HTTP/1.1' }, { text: 'Host: api.shop.example' }, { text: 'Cookie: __Host-sid=9fK2…', mark: 'good', note: 'Random. The server looks up whose it is.' }, { text: '' }, { text: 'HTTP/1.1 403 Forbidden', mark: 'good', note: 'That session belongs to a customer.' }],
      node: `async function signedIn(req, res, next) {
  req.user = await findUserBySession(req.cookies['__Host-sid']);
  return req.user ? next() : res.sendStatus(401);
}
const only = (role) => (req, res, next) =>
  req.user.role === role ? next() : res.sendStatus(403);

app.get('/orders', signedIn, only('admin'), async (req, res) => {
  res.json(await allOrders());
});

app.get('/orders/:id', signedIn, async (req, res) => {
  const order = await findOrder(req.params.id);
  // also check whose order it is, not only that someone is signed in
  if (order?.userId !== req.user.id) return res.sendStatus(404);
  res.json(order);
});`,
    },
    plain: `user = look up session(cookie)  or  verify signature(token)
if no user:                       answer 401
if user.role may not do this:     answer 403
if the record is not the user's:  answer 404

ignore every header that merely claims an identity`,
    proxy: `location / {
  proxy_pass http://orders:3000;
  proxy_set_header X-User-Id "";   # an empty value removes the header
  proxy_set_header X-Role    "";
}`,
    rules: ['A header is a claim. A session or a signature is proof.', 'Check the role and the owner of the record, on every route.', 'For tokens, fix the accepted algorithm in your code. Do not take it from the token.'],
    test: { code: "curl -s -o /dev/null -w '%{http_code}\\n' -H 'X-Role: admin' http://localhost:3000/orders", out: '401' }, lessons: ['linux-sudo', 'vm-metadata'],
  },
  {
    id: 'session', title: 'Session hijacking', icon: 'key', blurb: 'After you sign in, one small cookie is you. Whoever holds it does not need your password.',
    nodes: { user: [110, 110, 'person', 'Maya'], site: [400, 110, 'server', 'Your site'], crook: [400, 320, 'bug', 'Attacker'], acc: [690, 110, 'lock', 'Her account'] },
    links: [['user', 'site'], ['user', 'crook'], ['crook', 'site'], ['site', 'acc']],
    attack: {
      summary: 'The cookie can leak in three ways: a script injected into the page reads it, it travels over plain http, or it is so predictable that it can be guessed. A fourth trick, session fixation, plants a known cookie before the login and uses it afterwards.',
      scene: { bad: ['site', 'acc'], send: [['user', 'site', 'sid=1042', 'plain'], ['user', 'crook', 'sid=1042', 'bad'], ['crook', 'site', 'sid=1042', 'bad'], ['site', 'acc', 'hello Maya', 'bad']] },
      wire: [{ text: 'HTTP/1.1 200 OK' }, { text: 'Set-Cookie: sid=1042', mark: 'bad', note: 'Guessable, readable by scripts, and sent over plain http.' }],
      node: `app.post('/login', async (req, res) => {
  const user = await checkPassword(req.body);
  if (!user) return res.sendStatus(401);
  res.cookie('sid', String(user.id));     // next person: 1043
  res.sendStatus(204);
});`,
    },
    fix: {
      summary: 'The cookie is long and random, hidden from scripts, sent only over https, and replaced at every login. The server stores only its hash, and can end the session at any time.',
      scene: { ok: ['site', 'acc', 'user'], off: ['crook'], send: [['user', 'site', 'random cookie', 'safe'], ['site', 'acc', 'hello Maya', 'safe']], note: { crook: 'nothing to read' } },
      wire: [{ text: 'HTTP/1.1 204 No Content' }, { text: 'Set-Cookie: __Host-sid=9fK2xQ…; Path=/;', mark: 'good', note: '__Host- makes the browser insist on Secure, on Path=/, and on no other domain.' }, { text: '    HttpOnly; Secure; SameSite=Lax; Max-Age=1209600', mark: 'good', note: 'No scripts, no plain http, no requests from other sites except normal links.' }],
      node: `import { createHash, randomBytes } from 'node:crypto';
const hash = (token) => createHash('sha256').update(token).digest('hex');
const COOKIE = { httpOnly: true, secure: true, sameSite: 'lax', path: '/' };

app.post('/login', async (req, res) => {
  const user = await checkPassword(req.body);
  if (!user) return res.sendStatus(401);
  const old = req.cookies['__Host-sid'];
  if (old) await deleteSession(hash(old));              // no fixation
  const token = randomBytes(32).toString('base64url');  // 256 random bits
  await saveSession({ id: hash(token), userId: user.id, days: 14 });
  res.cookie('__Host-sid', token, { ...COOKIE, maxAge: 14 * 86400 * 1000 });
  res.sendStatus(204);
});

app.post('/logout', async (req, res) => {
  const token = req.cookies['__Host-sid'];
  if (token) await deleteSession(hash(token));          // really over
  res.clearCookie('__Host-sid', COOKIE).sendStatus(204);
});`,
    },
    plain: `at login:
    delete the session that came with the request, if any
    token = 32 bytes from a cryptographic random source
    store hash(token), user, expiry date
    send cookie: HttpOnly, Secure, SameSite=Lax, Path=/

at each request:   look up hash(cookie), refuse if missing or expired
at logout:         delete it on the server, then clear the cookie
at password change: delete all sessions of this user`,
    rules: ['Random, never counted or calculated from the user.', 'New cookie at login, end of session on the server at logout.', 'Keep the cookie away from scripts, and do not put session tokens in localStorage.', 'Ask for the password again before a change of email, password or bank details.'],
    test: { code: "curl -si -d 'email=test@example.com&password=correct' https://staging.shop.example/login |\n  grep -i set-cookie", out: 'Set-Cookie: __Host-sid=9fK2…; Path=/; HttpOnly; Secure; SameSite=Lax' }, lessons: ['passwords', 'open-wifi'],
  },
  {
    id: 'csrf', title: 'A click you did not mean', icon: 'pointer', blurb: 'Browsers attach cookies by themselves, even when another website causes the request.',
    nodes: { user: [110, 200, 'person', 'Maya, signed in'], evil: [390, 90, 'bug', 'Funny cats page'], bank: [680, 200, 'coin', 'Her bank'], br: [390, 320, 'laptop', 'Her browser'] },
    links: [['user', 'evil'], ['evil', 'br'], ['br', 'bank'], ['user', 'br']],
    attack: {
      summary: 'Maya is signed in to her bank and opens another page. That page quietly submits a form to the bank. Her browser adds the bank’s cookie, and the bank sees a proper request from Maya. This is cross-site request forgery, or CSRF.',
      scene: { bad: ['evil', 'bank'], send: [['user', 'evil', 'opens page', 'plain'], ['evil', 'br', 'hidden form', 'bad'], ['br', 'bank', 'pay + cookie', 'bad']] },
      wire: [{ text: 'POST /transfer HTTP/1.1' }, { text: 'Host: bank.example' }, { text: 'Origin: https://cats.example', mark: 'bad', note: 'The browser tells you where it came from. Nobody looked.' }, { text: 'Sec-Fetch-Site: cross-site', mark: 'bad' }, { text: 'Cookie: sid=9fK2…', note: 'Added automatically.' }],
      node: `app.post('/transfer', signedIn, async (req, res) => {
  // a valid cookie does not show that Maya meant it
  await transfer(req.user, req.body.to, req.body.amount);
  res.sendStatus(204);
});`,
    },
    fix: {
      summary: 'SameSite keeps the cookie at home for most requests from other sites. The server also checks the Origin header, which page scripts cannot change.',
      scene: { ok: ['bank', 'br'], bad: ['evil'], send: [['evil', 'br', 'hidden form', 'bad'], ['br', 'bank', 'no cookie', 'safe']], note: { bank: '403: wrong origin' } },
      wire: [{ text: 'POST /transfer HTTP/1.1' }, { text: 'Host: bank.example' }, { text: 'Origin: https://cats.example', mark: 'bad' }, { text: '' }, { text: 'HTTP/1.1 403 Forbidden', mark: 'good', note: 'Not from our own pages.' }],
      node: `const SITE = new URL(process.env.SITE_URL);
const READ_ONLY = new Set(['GET', 'HEAD', 'OPTIONS']);

// for every route that relies on the session cookie
app.use((req, res, next) => {
  if (READ_ONLY.has(req.method)) return next();   // these must never change data
  return req.headers.origin === SITE.origin ? next() : res.sendStatus(403);
});`,
    },
    plain: `GET, HEAD and OPTIONS never change anything

for every other request that uses a cookie:
    if header Origin is missing or is not our own origin:
        answer 403

cookie has SameSite=Lax or Strict
for payments: ask for the password or passkey again`,
    rules: ['A cookie proves who, not whether they meant it.', 'Never change data in a GET request.', 'If you must support very old browsers, add a CSRF token to each form.'],
    test: { code: "curl -s -o /dev/null -w '%{http_code}\\n' -X POST \\\n  -H 'Origin: https://cats.example' http://localhost:3000/transfer", out: '403' }, lessons: ['phishing', 'email-invoice'],
  },
  {
    id: 'cors', title: 'CORS: too polite', icon: 'handshake', blurb: 'One copied header line lets any website read your users’ private data.',
    nodes: { user: [110, 200, 'laptop', 'Maya’s browser'], evil: [390, 320, 'bug', 'evil.example'], api: [390, 90, 'server', 'Your API'], data: [680, 90, 'doc', 'Her data'] },
    links: [['user', 'api'], ['user', 'evil'], ['api', 'data']],
    attack: {
      summary: 'Browsers normally stop one site from reading another site’s answers. CORS headers relax that. Copying the caller’s Origin back, with credentials allowed, relaxes it for everyone: a hostile page can now read Maya’s data with her own cookie.',
      scene: { bad: ['api', 'evil'], send: [['user', 'api', 'from evil page', 'bad'], ['api', 'user', 'sure, read it', 'bad'], ['user', 'evil', 'her data', 'bad']] },
      wire: [{ text: 'GET /api/me HTTP/1.1' }, { text: 'Origin: https://evil.example' }, { text: '' }, { text: 'HTTP/1.1 200 OK' }, { text: 'Access-Control-Allow-Origin: https://evil.example', mark: 'bad', note: 'Copied from the request, so the answer is always yes.' }, { text: 'Access-Control-Allow-Credentials: true', mark: 'bad', note: 'And her cookie may be used.' }],
      node: `app.use((req, res, next) => {
  // "fixes" every CORS error, and removes the protection
  res.set('Access-Control-Allow-Origin', req.headers.origin);
  res.set('Access-Control-Allow-Credentials', 'true');
  next();
});`,
    },
    fix: {
      summary: 'A short, exact list of your own front ends. Everyone else gets no CORS headers at all, and the browser keeps the answer to itself.',
      scene: { ok: ['api', 'data', 'user'], send: [['user', 'api', 'from evil page', 'bad'], ['api', 'user', 'no permission', 'safe']], off: ['evil'], note: { api: 'exact list' } },
      wire: [{ text: 'GET /api/me HTTP/1.1' }, { text: 'Origin: https://evil.example' }, { text: '' }, { text: 'HTTP/1.1 200 OK' }, { text: 'Vary: Origin', mark: 'good', note: 'No Allow-Origin line, so the browser hides the answer from that page.' }],
      node: `const FRIENDS = new Set(['https://shop.example', 'https://admin.shop.example']);

app.use((req, res, next) => {
  res.vary('Origin');                       // caches must keep answers apart
  const origin = req.headers.origin;
  if (FRIENDS.has(origin)) {                // whole value, not endsWith or a regex
    res.set('Access-Control-Allow-Origin', origin);
    res.set('Access-Control-Allow-Credentials', 'true');
  }
  if (req.method !== 'OPTIONS') return next();
  res.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE');
  res.set('Access-Control-Allow-Headers', 'Content-Type');
  res.sendStatus(204);
});`,
    },
    plain: `FRIENDS = exact list of origins: scheme + name + port

always send  Vary: Origin
if request.origin is in FRIENDS:
    send Access-Control-Allow-Origin: that origin
    send Access-Control-Allow-Credentials: true   (only if needed)
else:
    send no CORS headers`,
    rules: ['Compare whole origins. “Ends with shop.example” also matches evilshop.example.', 'If front end and API share one address, you need no CORS at all.', 'CORS guides browsers. It is not a firewall, and every route still needs a login check.'],
    test: { code: "curl -si -H 'Origin: https://evil.example' http://localhost:3000/api/me |\n  grep -i access-control || echo 'no permission given'", out: 'no permission given' }, lessons: ['injection', 'https'],
  },
  {
    id: 'injection', title: 'A line break too many', icon: 'form', blurb: 'Headers end at a line break. So what happens when a visitor’s text contains one?',
    nodes: { crook: [110, 200, 'bug', 'Attacker'], app: [380, 200, 'server', 'Your app'], res: [670, 90, 'laptop', 'Visitor'], log: [670, 320, 'log', 'Log file'] },
    links: [['crook', 'app'], ['app', 'res'], ['app', 'log']],
    attack: {
      summary: 'If visitor text is copied into a header or a log line, an encoded line break (%0d%0a) starts a new line that the attacker writes. That can add a cookie, or forge a log entry. Node and most modern frameworks refuse such headers, but logs and hand-built responses have no such guard. Redirects have a related flaw: they follow any address they are given.',
      scene: { bad: ['app', 'log', 'res'], send: [['crook', 'app', 'text + break', 'bad'], ['app', 'res', 'extra header', 'bad'], ['app', 'log', 'forged line', 'bad']] },
      wire: [{ text: 'GET /go?next=https://evil.example HTTP/1.1', mark: 'bad', note: 'Your own trusted link, leading somewhere else.' }, { text: '' }, { text: 'POST /login   user=bob%0a2027-01-02 admin logged in', mark: 'bad', note: 'The log now contains a login that never happened.' }],
      node: `app.get('/go', (req, res) => res.redirect(req.query.next));

app.post('/login', (req, res) => {
  console.log('failed login for ' + req.body.user);   // may hold line breaks
  res.sendStatus(401);
});`,
    },
    fix: {
      summary: 'Redirects stay on your own site. Log entries are written as structured data, so a line break is stored as two harmless characters.',
      scene: { ok: ['app', 'res', 'log'], send: [['crook', 'app', 'text + break', 'bad'], ['app', 'res', 'home page', 'safe'], ['app', 'log', 'one entry', 'safe']] },
      wire: [{ text: 'HTTP/1.1 302 Found' }, { text: 'Location: https://shop.example/', mark: 'good', note: 'Unknown target, so back to the start page.' }, { text: '' }, { text: '{"event":"login_failed","user":"bob\\n2027-01-02 admin logged in"}', mark: 'good', note: 'One entry, clearly strange, and searchable.' }],
      node: `const SITE = new URL(process.env.SITE_URL);

app.get('/go', (req, res) => {
  const wanted = String(req.query.next ?? '/');
  const url = URL.canParse(wanted, SITE) ? new URL(wanted, SITE) : SITE;
  res.redirect(url.origin === SITE.origin ? url.href : SITE.href);
});

app.post('/login', (req, res) => {
  const user = String(req.body.user).slice(0, 200);
  console.log(JSON.stringify({ event: 'login_failed', user }));
  res.sendStatus(401);
});`,
    },
    plain: `redirect:
    url = parse(wanted, relative to SITE)
    if it fails, or url.origin is not SITE.origin: url = SITE

headers:  use the framework's function, never join text yourself
          refuse values with control characters
logs:     write JSON or another structured format`,
    rules: ['Data must never be able to end its own line.', 'Parse an address, then compare its origin. Searching for text inside it is easy to fool.', 'Never log passwords, cookies or tokens.'],
    test: { code: "curl -si 'http://localhost:3000/go?next=https://evil.example' | grep -i location", out: 'Location: https://shop.example/' }, lessons: ['injection', 'linux-logs', 'script-ssh'],
  },
  {
    id: 'smuggling', title: 'Two servers, two opinions', icon: 'box', blurb: 'If your proxy and your app disagree on where a request ends, the remainder becomes someone else’s problem.',
    nodes: { crook: [110, 200, 'bug', 'Attacker'], proxy: [360, 200, 'router', 'Proxy'], app: [620, 110, 'server', 'App'], user: [360, 325, 'person', 'Next visitor'] },
    links: [['crook', 'proxy'], ['proxy', 'app'], ['user', 'proxy']],
    attack: {
      summary: 'A request can state its length in two ways. If it uses both, the proxy may believe one and the app the other. The app then treats the leftover bytes as the start of the next request, which belongs to another visitor on the same connection. This is called request smuggling.',
      scene: { bad: ['proxy', 'app'], send: [['crook', 'proxy', 'two lengths', 'bad'], ['proxy', 'app', '1 request?', 'bad'], ['user', 'proxy', 'mixed up', 'bad']], note: { app: 'or 2 requests?' } },
      wire: [{ text: 'POST / HTTP/1.1' }, { text: 'Host: shop.example' }, { text: 'Content-Length: …', mark: 'bad', note: 'The body is this long,' }, { text: 'Transfer-Encoding: chunked', mark: 'bad', note: 'or it ends where the last chunk ends. Which is it?' }],
      node: `import http from 'node:http';

// switches off the strict checks, often to please one odd client
http.createServer({ insecureHTTPParser: true }, app).listen(3000);`,
    },
    fix: {
      summary: 'The first server refuses anything ambiguous. Both servers are up to date and strict, and if possible they speak HTTP/2 to each other, which marks the end of each message clearly.',
      scene: { ok: ['proxy', 'app', 'user'], send: [['crook', 'proxy', 'two lengths', 'bad'], ['proxy', 'crook', '400', 'safe'], ['user', 'proxy', 'normal', 'safe']], note: { proxy: 'strict' } },
      wire: [{ text: 'POST / HTTP/1.1' }, { text: 'Content-Length: …', mark: 'bad' }, { text: 'Transfer-Encoding: chunked', mark: 'bad' }, { text: '' }, { text: 'HTTP/1.1 400 Bad Request', mark: 'good', note: 'Refused, and the connection is closed.' }, { text: 'Connection: close', mark: 'good' }],
      node: `import http from 'node:http';

// Node's parser is strict by default and refuses both headers together
const server = http.createServer({ maxHeaderSize: 16 * 1024 }, app);
server.headersTimeout = 10_000;    // slow, half-finished requests
server.requestTimeout = 30_000;
server.listen(3000);`,
    },
    plain: `at the first server, answer 400 and close the connection if
    Content-Length and Transfer-Encoding are both present
    there are two different Content-Length values
    a header name has a space before the colon

never "repair" a strange request and pass it on
keep proxy and app server patched`,
    rules: ['Refuse, do not repair.', 'Do not switch off strict parsing to please one client.', 'Updates matter most here: these are flaws in servers, not in your code.'],
    test: { code: '# which servers are in the chain, and are they current?\nnginx -v\nnode --version' }, lessons: ['vm-patching', 'layers'],
  },
  {
    id: 'sniffing', title: 'What Wireshark sees', icon: 'eye', blurb: 'Wireshark shows the traffic that reaches your network card. What it can read depends on you.',
    nodes: { user: [110, 110, 'laptop', 'Maya'], wifi: [390, 110, 'router', 'Shared network'], site: [680, 110, 'server', 'Your site'], shark: [390, 325, 'eye', 'Someone listening'] },
    links: [['user', 'wifi'], ['wifi', 'site'], ['wifi', 'shark']],
    attack: {
      summary: 'Over plain http, everybody on the path can read pages, passwords and cookies. Wireshark itself only listens. Changing traffic takes a machine in the middle, such as a hostile hotspot, and with plain http it can rewrite a page without leaving a trace.',
      scene: { bad: ['shark', 'wifi'], send: [['user', 'wifi', 'sid=9fK2', 'plain'], ['wifi', 'shark', 'sid=9fK2', 'bad'], ['wifi', 'site', 'sid=9fK2', 'plain']], note: { shark: 'reads it all' } },
      wire: [{ text: 'No.  Source       Destination   Protocol  Info' }, { text: '14   10.0.5.31    203.0.113.10  HTTP      POST /login' }, { text: '       email=maya@example.com&password=…', mark: 'bad', note: 'The password, as typed.' }, { text: '15   203.0.113.10 10.0.5.31     HTTP      200 OK' }, { text: '       Set-Cookie: sid=9fK2…', mark: 'bad', note: 'Enough to become Maya.' }],
      node: `import http from 'node:http';

http.createServer(app).listen(80);      // pages, passwords and cookies in the open`,
    },
    fix: {
      summary: 'With https, a listener sees who talks to whom and how much, but not what is said. Changes on the way are detected and the connection breaks. HSTS tells the browser never to try plain http again.',
      scene: { ok: ['user', 'site'], off: ['shark'], send: [['user', 'wifi', 'sealed', 'safe'], ['wifi', 'shark', 'sealed', 'safe'], ['wifi', 'site', 'sealed', 'safe']], note: { shark: 'only noise' } },
      wire: [{ text: 'No.  Source       Destination   Protocol  Info' }, { text: '14   10.0.5.31    203.0.113.10  TLSv1.3   Client Hello (SNI=shop.example)', note: 'The name of the site usually stays visible.' }, { text: '18   10.0.5.31    203.0.113.10  TLSv1.3   Application Data', mark: 'good', note: 'Everything else is sealed.' }, { text: '19   203.0.113.10 10.0.5.31     TLSv1.3   Application Data', mark: 'good' }],
      node: `import http from 'node:http';
import https from 'node:https';
import { readFileSync } from 'node:fs';
const SITE = new URL(process.env.SITE_URL);

// port 80 does one thing only: send people to https
http.createServer((req, res) => {
  const to = URL.canParse(req.url, SITE) ? new URL(req.url, SITE) : SITE;
  res.writeHead(301, { Location: to.origin === SITE.origin ? to.href : SITE.href }).end();
}).listen(80);

app.use((req, res, next) => {
  res.set('Strict-Transport-Security', 'max-age=31536000');
  next();
});
https.createServer({
  key: readFileSync('/etc/tls/shop.key'),
  cert: readFileSync('/etc/tls/shop.crt'),
  minVersion: 'TLSv1.2',
}, app).listen(443);`,
    },
    plain: `port 80:  answer 301 to the same page on https, nothing else
port 443: TLS 1.2 or newer, certificate renewed automatically
every answer: Strict-Transport-Security: max-age=31536000
              (start with a few minutes while you test)
every cookie: Secure
between your own servers: TLS as well`,
    proxy: `server {
  listen 80;
  server_name shop.example;
  return 301 https://shop.example$request_uri;
}`,
    rules: ['https for every page, not only the login.', 'Never switch off certificate checks in code, not even “just for testing”.', 'Use Wireshark to inspect your own traffic. Listening to other people’s is illegal in most places.'],
    test: { code: '# search a capture from your OWN network for cookies sent without encryption\ntshark -r my-capture.pcapng -Y http.cookie -T fields -e frame.number -e http.host\n\ncurl -sI http://shop.example | grep -iE "^(HTTP|location)"', out: 'HTTP/1.1 301 Moved Permanently\nLocation: https://shop.example/' }, lessons: ['https', 'open-wifi', 'certificates'],
  },
  {
    id: 'answers', title: 'Headers that protect', icon: 'shield', blurb: 'A few lines in every answer tell the browser to be strict on your behalf.',
    nodes: { site: [110, 200, 'server', 'Your site'], br: [400, 200, 'laptop', 'Browser'], script: [680, 90, 'bug', 'Injected script'], frame: [680, 320, 'window', 'Hostile frame'] },
    links: [['site', 'br'], ['script', 'br'], ['frame', 'br']],
    attack: {
      summary: 'Without instructions, the browser is helpful to everyone. It runs injected scripts, lets other sites put your page in an invisible frame, and guesses file types. Extra lines tell attackers which versions you run.',
      scene: { bad: ['script', 'frame', 'br'], send: [['site', 'br', 'page', 'plain'], ['script', 'br', 'run me', 'bad'], ['frame', 'br', 'click here', 'bad']] },
      wire: [{ text: 'HTTP/1.1 200 OK' }, { text: 'Server: nginx/1.18.0', mark: 'bad', note: 'An exact version to look up.' }, { text: 'X-Powered-By: Express', mark: 'bad' }, { text: 'Content-Type: text/html' }],
      node: `const app = express();       // no instructions for the browser
app.use('/uploads', express.static('uploads'));`,
    },
    fix: {
      summary: 'One small function adds the instructions to every answer. They are a second line of defence: they limit the damage of a mistake, and do not replace fixing it.',
      scene: { ok: ['site', 'br'], off: ['script', 'frame'], send: [['site', 'br', 'page + rules', 'safe'], ['script', 'br', 'blocked', 'safe'], ['frame', 'br', 'blocked', 'safe']] },
      wire: [
        { text: "Content-Security-Policy: default-src 'self'; object-src 'none';", mark: 'good', note: 'Scripts only from our own files.' }, { text: "    base-uri 'none'; frame-ancestors 'none'", mark: 'good', note: 'Nobody may frame this page.' },
        { text: 'X-Content-Type-Options: nosniff', mark: 'good', note: 'No guessing of file types.' }, { text: 'Referrer-Policy: strict-origin-when-cross-origin', mark: 'good', note: 'Other sites do not learn full addresses.' }, { text: 'Permissions-Policy: camera=(), microphone=(), geolocation=()', mark: 'good', note: 'Not needed, so switched off.' }],
      node: `app.disable('x-powered-by');

app.use((req, res, next) => {
  res.set({
    'Content-Security-Policy':
      "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  });
  next();
});

// uploads are downloaded, never shown as pages of your site
app.use('/uploads', express.static('uploads', {
  setHeaders: (res) => res.set('Content-Disposition', 'attachment'),
}));`,
    },
    plain: `for every answer, errors included, add:
    Content-Security-Policy     where scripts and frames may come from
    X-Content-Type-Options      nosniff
    Referrer-Policy             strict-origin-when-cross-origin
    Permissions-Policy          switch off what you do not use
    Strict-Transport-Security   over https

remove version numbers
private answers: Cache-Control: no-store`,
    proxy: `server_tokens off;
add_header X-Content-Type-Options "nosniff" always;
# an add_header inside a location block replaces these: repeat them there`,
    rules: ['Introduce a content policy with Content-Security-Policy-Report-Only first, and see what it would block.', 'Set headers in one place, so that error pages get them too.', 'Hiding versions is tidy. Updating them is what protects you.'],
    test: { code: "curl -sI http://localhost:8080/ | grep -iE 'content-security|nosniff|referrer'", out: "X-Content-Type-Options: nosniff\nReferrer-Policy: no-referrer\nContent-Security-Policy: default-src 'self'; …" }, lessons: ['injection', 'layers'],
  },
];
