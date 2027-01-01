// Reads pasted HTTP headers and points out what is risky. Runs in the browser only; nothing is sent anywhere.

export interface Finding { level: 'bad' | 'warn' | 'good'; header: string; text: string; fix?: string; topic?: string }
export interface Report { kind: 'request' | 'response' | 'nothing'; findings: Finding[] }

const IDENTITY = /^x-(user|role|admin|is-admin|account|customer|tenant|auth|authenticated|internal)(-.*)?$/;
const PATH_OVERRIDE = ['x-original-url', 'x-rewrite-url', 'x-http-method-override', 'x-forwarded-host'];
const SESSION = /sess|sid|auth|token|jwt|login/i;
const REQUEST_ONLY = ['host', 'cookie', 'user-agent', 'accept', 'origin', 'referer', 'authorization', 'x-forwarded-for'];

export function checkHeaders(text: string): Report {
  const lines = text.slice(0, 50_000).split(/\r?\n/), found: Finding[] = [], headers: [name: string, value: string][] = [];
  const add = (level: Finding['level'], header: string, message: string, fix?: string, topic?: string) => found.push({ level, header, text: message, fix, topic });
  const first = lines.find((l) => l.trim())?.trim() ?? '';
  let response = /^HTTP\/[\d.]+ \d{3}/i.test(first);
  const request = /^[A-Z]+ \S+( HTTP\/[\d.]+)?$/.test(first);

  lines.forEach((line, i) => {
    if (!line.trim() || line.trim() === first && (response || request)) return;
    if (/^[ \t]/.test(line) && i) { add('bad', line.trim().slice(0, 40), 'This line starts with a space, an old way to continue a header. Servers read it differently, which attackers use.', 'Refuse such requests.', 'smuggling'); return; }
    const m = /^([^:]+?)(\s*):(.*)$/.exec(line);
    if (!m) return;
    if (m[2]) add('bad', m[1], 'There is a space before the colon. Some servers ignore this header and others obey it.', 'Refuse the request. Do not repair it.', 'smuggling');
    headers.push([m[1].trim().toLowerCase(), m[3].trim()]);
  });
  if (!headers.length) return { kind: 'nothing', findings: [] };
  if (!response && !request) response = !headers.some(([n]) => REQUEST_ONLY.includes(n));
  const all = (name: string) => headers.filter(([n]) => n === name).map(([, v]) => v), one = (name: string) => all(name)[0];

  for (const [name, value] of headers) {
    if (/%0[da]/i.test(value)) add('bad', name, 'The value hides a line break (%0d or %0a). If it is decoded and copied into a header or a log, it starts a new line there.', 'Refuse control characters, and never build headers by joining text.', 'injection');
    if (value.length > 8000) add('warn', name, 'This header is unusually long.', 'Set a limit for the size of headers on the server.');
  }
  if (response) checkResponse(); else checkRequest();
  if (!found.some((f) => f.level !== 'good')) add('good', 'Nothing risky found', 'These headers look fine. This tool knows common mistakes, not every mistake.');
  const order = { bad: 0, warn: 1, good: 2 };
  return { kind: response ? 'response' : 'request', findings: found.sort((a, b) => order[a.level] - order[b.level]) };

  function checkRequest() {
    if (all('host').length > 1) add('bad', 'host', 'There are two Host headers. The proxy may use one, and the app the other.', 'Refuse requests with more than one.', 'host');
    if (one('content-length') !== undefined && one('transfer-encoding') !== undefined) add('bad', 'content-length + transfer-encoding', 'Two different ways to say where the request ends. Two servers may disagree, and the rest is then read as somebody else’s request.', 'Refuse the request at the first server.', 'smuggling');
    if (new Set(all('content-length')).size > 1) add('bad', 'content-length', 'Two different lengths for one request.', 'Refuse the request.', 'smuggling');
    for (const name of new Set(headers.map(([n]) => n))) {
      if (IDENTITY.test(name)) add('bad', name, 'This header claims who the caller is or what they may do. Any client can type it.', 'Take identity from a verified session or token. Delete this header at the edge.', 'identity');
      if (PATH_OVERRIDE.includes(name)) add('warn', name, 'Some frameworks let this header replace the host, path or method, which can slip past access rules.', 'Delete it at the edge unless you need it.', name === 'x-forwarded-host' ? 'host' : 'identity');
    }
    if (one('x-forwarded-for') !== undefined) add('warn', 'x-forwarded-for', 'The client can fill this in. Only the part added by your own proxy can be trusted.', 'Let your proxy overwrite it, and tell the app how many proxies are yours.', 'forwarded');
    if (/^basic /i.test(one('authorization') ?? '')) add('warn', 'authorization', 'Basic sends the password with every request. It is only encoded, not encrypted.', 'Use HTTPS everywhere, and prefer short-lived tokens.', 'sniffing');
    if (one('origin') === 'null') add('warn', 'origin', 'The value null comes from sandboxed pages and local files, and attackers can produce it.', 'Never put null on your list of allowed origins.', 'cors');
  }

  function checkResponse() {
    for (const cookie of all('set-cookie')) {
      const [pair, ...rest] = cookie.split(';').map((s) => s.trim()), name = pair.split('=')[0], flags = rest.map((f) => f.toLowerCase());
      const missing = [!flags.includes('httponly') && 'HttpOnly', !flags.includes('secure') && 'Secure', !flags.some((f) => f.startsWith('samesite=')) && 'SameSite'].filter(Boolean);
      const label = `set-cookie: ${name}`;
      if (flags.includes('samesite=none') && !flags.includes('secure')) add('bad', label, 'SameSite=None without Secure. Browsers refuse this cookie.', 'Add Secure, or use SameSite=Lax.', 'csrf');
      if (missing.length) add(SESSION.test(name) ? 'bad' : 'warn', label, `Missing: ${missing.join(', ')}.${SESSION.test(name) ? ' The name suggests a login session, so this matters.' : ''}`, 'For a session cookie: HttpOnly; Secure; SameSite=Lax; Path=/', 'session');
      else add('good', label, 'HttpOnly, Secure and SameSite are all set.');
    }
    const origin = one('access-control-allow-origin'), credentials = /^true$/i.test(one('access-control-allow-credentials') ?? '');
    if (origin === 'null') add('bad', 'access-control-allow-origin', 'Allowing null lets sandboxed pages from anywhere read the answer.', 'List real origins only.', 'cors');
    else if (origin === '*' && credentials) add('bad', 'access-control-allow-origin', 'A star together with credentials. Browsers refuse the pair, and the usual “fix” of copying the caller’s origin is worse.', 'Compare the origin with a fixed list.', 'cors');
    else if (origin === '*') add('warn', 'access-control-allow-origin', 'Every website may read this answer. That is fine for public data only.', undefined, 'cors');
    else if (origin && credentials) add('warn', 'access-control-allow-origin', `${origin} may read answers meant for the signed-in person. Check that this is a fixed list and not a copy of the caller’s Origin.`, 'Send a made-up Origin and see whether it comes back.', 'cors');
    const csp = one('content-security-policy');
    if (!csp) add('warn', 'content-security-policy', 'Missing. It limits the damage when someone manages to slip a script into your page.', "Start with: default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'", 'answers');
    else if (/(script-src|default-src)[^;]*'unsafe-(inline|eval)'/.test(csp) && !/script-src(?![^;]*'unsafe-)/.test(csp)) add('warn', 'content-security-policy', 'It allows inline scripts, which removes most of the protection.', 'Move scripts into files, or use a nonce.', 'answers');
    if (one('x-content-type-options')?.toLowerCase() !== 'nosniff') add('warn', 'x-content-type-options', 'Missing. Browsers may guess a file’s type, and run an upload as a script.', 'X-Content-Type-Options: nosniff', 'answers');
    if (!one('x-frame-options') && !/frame-ancestors/.test(csp ?? '')) add('warn', 'frame protection', 'Any site may put this page in an invisible frame and borrow your visitor’s clicks.', "Content-Security-Policy: frame-ancestors 'none'", 'answers');
    if (!one('strict-transport-security')) add('warn', 'strict-transport-security', 'Missing. The browser may still try plain http first. It only has an effect over https.', 'Strict-Transport-Security: max-age=31536000', 'sniffing');
    if (/\d/.test(one('server') ?? '')) add('warn', 'server', 'It tells everyone your exact version.', 'Switch the version off. Patching matters more than hiding.', 'answers');
    if (one('x-powered-by')) add('warn', 'x-powered-by', 'It tells everyone which framework you use.', "In Express: app.disable('x-powered-by')", 'answers');
  }
}
