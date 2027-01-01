import { linux, scripting, vm, cloud, response } from './lessons-ops';
import { email, kube, mobile, windows } from './lessons-more';
import { Lesson, Level, Track } from './model';

// Concept lessons. Hands-on lines are in lessons-ops.ts. Shape is documented in docs/content-guide.md and enforced by tests/content.test.ts.
// node:  id: [x, y, icon, label]           (canvas is 800 x 400)
// send:  [from, to, text, kind]            kind: plain | safe | bad | key
// quiz:  [question, correct, wrong, wrong, why]
const core: Track[] = [
  {
    id: 'basics', name: 'Ground Rules', color: '#2f6fed',
    lessons: [
      {
        id: 'three-promises', level: 'Beginner', title: 'Three promises', blurb: 'Security is not one goal. It is three, and they can pull against each other.',
        nodes: { maya: [130, 200, 'person', 'Maya'], clinic: [660, 200, 'server', 'Clinic records'], snoop: [400, 320, 'eye', 'Snoop'] },
        links: [['maya', 'clinic'], ['snoop', 'clinic']],
        steps: [
          { title: 'A simple request', body: 'Maya opens her clinic’s app to read a test result. For that to go well, the system has to keep three separate promises.', send: [['maya', 'clinic', 'my result?', 'plain'], ['clinic', 'maya', 'result', 'plain']] },
          { title: 'Confidentiality', body: 'Only the right people may read the data. If a stranger can open Maya’s file, this promise is broken even though nothing was changed or lost.', send: [['clinic', 'snoop', 'result', 'bad']], bad: ['snoop'], note: { clinic: 'who may read?' } },
          { title: 'Integrity', body: 'Data must stay correct. A quietly altered blood type is more dangerous than a leaked one, because everybody keeps trusting it.', send: [['snoop', 'clinic', 'A+ becomes B+', 'bad']], bad: ['clinic'], note: { clinic: 'is it still true?' } },
          { title: 'Availability', body: 'The data must be there when needed. Locking the server in a vault with no network protects the first two promises and destroys the third. Good security balances all three.', send: [['maya', 'clinic', 'hello?', 'plain']], off: ['clinic'], note: { clinic: 'is it reachable?' } },
        ],
        quiz: ['Someone secretly changes a grade in a school database. Which promise was broken first?', 'Integrity', 'Availability', 'Confidentiality', 'The record can still be reached, but it is no longer correct. That is an integrity failure.'],
      },
      {
        id: 'threat-model', level: 'Beginner', title: 'Draw the threat', blurb: 'Before buying locks, ask who would want in and how they would try.',
        nodes: { shop: [400, 200, 'server', 'Online shop'], thief: [130, 110, 'bug', 'Card thief'], staff: [130, 310, 'person', 'Careless staff'], rival: [670, 110, 'eye', 'Prankster'], data: [670, 310, 'doc', 'Customer data'] },
        links: [['thief', 'shop'], ['staff', 'shop'], ['rival', 'shop'], ['shop', 'data']],
        steps: [
          { title: 'What is worth taking?', body: 'Start with the assets. For a small shop that means customer details, payment access and simply staying online.', hot: ['data', 'shop'], note: { data: 'the asset' } },
          { title: 'Who would try?', body: 'Next, list realistic adversaries. A thief wants cards. A prankster wants attention. A tired employee wants nothing bad at all, and still causes trouble.', hot: ['thief', 'staff', 'rival'] },
          { title: 'How would they get in?', body: 'Each one has a likely route: a stolen login, a flood of junk traffic, a file sent to the wrong address. These routes together are the attack surface.', send: [['thief', 'shop', 'stolen login', 'bad'], ['rival', 'shop', 'junk flood', 'bad'], ['staff', 'shop', 'wrong file', 'bad']] },
          { title: 'Spend where it counts', body: 'Rank each route by likelihood and damage, then fix the top of the list. A threat model is never finished; redraw it whenever the system changes.', ok: ['shop', 'data'], note: { shop: 'fix the top risks' } },
        ],
        quiz: ['What does “attack surface” mean?', 'All the places where an attacker could try to get in', 'The number of attackers online right now', 'The damage left after an attack', 'Every login page, open port, inbox and USB socket adds to the surface. Removing unused ones shrinks it.'],
      },
      {
        id: 'layers', level: 'Beginner', title: 'More than one wall', blurb: 'Every defence fails sometimes. Plan so that one failure is not the end.',
        nodes: { bug: [90, 200, 'bug', 'Attacker'], fw: [270, 200, 'shield', 'Firewall'], login: [440, 200, 'key', 'Login'], app: [600, 200, 'server', 'App'], log: [600, 330, 'eye', 'Monitoring'], db: [730, 200, 'lock', 'Data'] },
        links: [['bug', 'fw'], ['fw', 'login'], ['login', 'app'], ['app', 'db'], ['app', 'log']],
        steps: [
          { title: 'One wall', body: 'If a single firewall is the only protection, a single mistake in it exposes everything behind it.', send: [['bug', 'fw', 'probe', 'bad']], bad: ['fw'] },
          { title: 'Another wall behind it', body: 'Add independent layers. Getting past the firewall now only leads to a login that demands proof of identity.', send: [['fw', 'login', 'probe', 'bad']], ok: ['login'] },
          { title: 'Least privilege', body: 'Give every person and program only the access its job needs. A hijacked app that can read one table is a bad day; one that can read them all is a disaster.', hot: ['app', 'db'], note: { app: 'minimum access' } },
          { title: 'Notice and recover', body: 'The last layers assume the others failed: logs that raise an alarm, and tested backups that bring you home.', send: [['app', 'log', 'odd!', 'safe']], ok: ['log', 'db'] },
        ],
        quiz: ['Why give an app access to only the data it needs?', 'If it is hijacked, the damage stays small', 'It makes the app impossible to hijack', 'It removes the need for backups', 'Least privilege does not prevent a break-in. It limits how far one spreads.'],
      },
    ],
  },
  {
    id: 'keys', name: 'Ciphers & Keys', color: '#8b3fd9',
    lessons: [
      {
        id: 'shared-key', level: 'Beginner', title: 'One shared key', blurb: 'The oldest idea in secrecy is still the fastest. It has one awkward problem.',
        nodes: { ana: [120, 180, 'person', 'Ana'], ben: [680, 180, 'person', 'Ben'], spy: [400, 320, 'eye', 'Spy'] },
        links: [['ana', 'ben'], ['ana', 'spy'], ['spy', 'ben']],
        steps: [
          { title: 'Open postcard', body: 'A plain message is a postcard. Anyone who handles it on the way can read it.', send: [['ana', 'ben', 'meet at 9', 'plain'], ['ana', 'spy', 'meet at 9', 'bad']], bad: ['spy'] },
          { title: 'Scramble it', body: 'A cipher mixes the message using a key. Ben has the same key, so he can reverse the mixing. The spy sees only noise.', send: [['ana', 'ben', 'x9#q!v', 'safe'], ['ana', 'spy', 'x9#q!v', 'safe']], ok: ['ben'], note: { ana: 'key', ben: 'same key' } },
          { title: 'Secret key, public method', body: 'Modern ciphers such as AES are published for everyone to study. Safety rests entirely on the key. With 128 bits there are about 340 undecillion keys to guess.', hot: ['ana', 'ben'], note: { spy: 'knows the method' } },
          { title: 'The awkward problem', body: 'How did Ben get the key? Send it along the same road and the spy copies it too. Solving this took a completely new idea.', send: [['ana', 'ben', 'the key', 'key'], ['ana', 'spy', 'the key', 'bad']], bad: ['spy'] },
        ],
        quiz: ['If an attacker knows exactly how a good cipher works, what then?', 'It stays safe as long as the key is secret', 'It is broken at once', 'It only works on short messages', 'This is Kerckhoffs’s principle: a system should be secure even if everything except the key is public.'],
      },
      {
        id: 'key-pair', level: 'Beginner', title: 'Locks you can give away', blurb: 'Split the key in two and strangers can talk privately.',
        nodes: { ana: [120, 180, 'person', 'Ana'], ben: [680, 180, 'person', 'Ben'], spy: [400, 320, 'eye', 'Spy'] },
        links: [['ana', 'ben'], ['ben', 'spy'], ['ana', 'spy']],
        steps: [
          { title: 'Ben makes a pair', body: 'Ben’s computer creates two linked keys. The public one can only lock. The private one unlocks, and never leaves his device.', hot: ['ben'], note: { ben: 'public + private' } },
          { title: 'Hand out the lock', body: 'He gives the public key to everybody, the spy included. That is fine: an open padlock does not help anyone open a closed one.', send: [['ben', 'ana', 'public key', 'key'], ['ben', 'spy', 'public key', 'key']] },
          { title: 'Only Ben can open it', body: 'Ana locks her message with Ben’s public key. Not even Ana can unlock it again. Only the private key can.', send: [['ana', 'ben', 'locked note', 'safe'], ['ana', 'spy', 'locked note', 'safe']], ok: ['ben'] },
          { title: 'Turn it around: signatures', body: 'Ben can also use the private key to sign. Anyone holding the public key can check that the note came from him and was not edited.', send: [['ben', 'ana', 'signed note', 'safe']], ok: ['ana'], note: { ana: 'checks signature' } },
        ],
        quiz: ['Ana wants to send Ben something only he can read. Which key does she use?', 'Ben’s public key', 'Ben’s private key', 'Her own private key', 'Lock with the receiver’s public key. Only the matching private key opens it.'],
      },
      {
        id: 'hashes', level: 'Beginner', title: 'Fingerprints for data', blurb: 'Boil any file down to a short code that changes if a single letter does.',
        nodes: { file: [120, 200, 'doc', 'Any file'], mix: [400, 200, 'chip', 'Hash function'], out: [680, 200, 'shield', 'Fingerprint'] },
        links: [['file', 'mix'], ['mix', 'out']],
        steps: [
          { title: 'Any size in, one size out', body: 'A hash function reads a novel or a single letter and always returns a code of the same length. The same input always gives the same code.', send: [['file', 'mix', '900 pages', 'plain'], ['mix', 'out', '5f2c…91', 'safe']] },
          { title: 'A tiny change', body: 'Alter one comma and about half the bits of the result flip. There is no such thing as “nearly the same” fingerprint.', send: [['file', 'mix', 'one comma', 'plain'], ['mix', 'out', 'c07e…3a', 'bad']], hot: ['out'] },
          { title: 'One way only', body: 'You cannot run the machine backwards. The only route from fingerprint to input is guessing inputs and comparing.', bad: ['mix'], note: { mix: 'no reverse gear' } },
          { title: 'Where you meet them', body: 'Hashes check downloads, name versions in Git, sit inside digital signatures and chain blocks together in Bitcoin. Try one yourself in the Labs.', ok: ['file', 'mix', 'out'] },
        ],
        quiz: ['Which statement about a good hash function is true?', 'The original cannot be computed back from the hash', 'Similar files get similar hashes', 'Longer files get longer hashes', 'Output length is fixed, similar inputs look unrelated, and there is no way back except guessing.'],
      },
    ],
  },
  {
    id: 'web', name: 'The Web', color: '#0c8f86',
    lessons: [
      {
        id: 'https', level: 'Intermediate', title: 'Behind the padlock', blurb: 'What your browser and a website settle in the blink before a page loads.',
        nodes: { you: [130, 200, 'phone', 'Browser'], site: [670, 200, 'server', 'Website'], tap: [400, 325, 'eye', 'Wiretap'] },
        links: [['you', 'site'], ['you', 'tap']],
        steps: [
          { title: 'Hello', body: 'The browser opens with the encryption methods it supports and half of a fresh key exchange.', send: [['you', 'site', 'hello + half', 'key']] },
          { title: 'Hello back, with proof', body: 'The site replies with its own half, a certificate saying who it is, and a signature proving it owns that certificate.', send: [['site', 'you', 'half + cert', 'key']], note: { you: 'checks identity' } },
          { title: 'The same secret, never sent', body: 'Each side combines its private part with the other’s half and reaches the same secret. The wiretap saw both halves and still cannot compute it.', ok: ['you', 'site'], bad: ['tap'], note: { you: 'secret', site: 'same secret' } },
          { title: 'Now the page', body: 'Everything after this uses a fast shared-key cipher. An observer can usually still tell which site you visited, but not the page or what you typed.', send: [['you', 'site', 'locked', 'safe'], ['site', 'you', 'locked', 'safe']], ok: ['you', 'site'] },
        ],
        quiz: ['What does the padlock tell you?', 'The connection is private and reaches the named domain', 'The company behind the site is honest', 'The site has no malware', 'Scam sites can have HTTPS too. It protects the road, not the character of whoever lives at the end.'],
      },
      {
        id: 'certificates', level: 'Intermediate', title: 'Who vouches for a site?', blurb: 'Anyone can claim to be your bank. Certificates are how browsers check.',
        nodes: { ca: [400, 90, 'shield', 'Authority'], site: [670, 290, 'server', 'bank.example'], you: [130, 290, 'phone', 'Browser'], fake: [400, 330, 'bug', 'Impostor'] },
        links: [['ca', 'site'], ['ca', 'you'], ['site', 'you'], ['fake', 'you']],
        steps: [
          { title: 'Prove you run it', body: 'A site asks a certificate authority for a certificate. The authority first tests that the applicant really controls the domain.', send: [['site', 'ca', 'it’s mine', 'plain'], ['ca', 'site', 'certificate', 'safe']] },
          { title: 'A list you already have', body: 'Your device ships with a list of authorities it trusts. That list is the root of every padlock you see.', hot: ['ca', 'you'], note: { you: 'trusted list' } },
          { title: 'The impostor is stopped', body: 'A fake site can copy the logo, but no trusted authority will sign its claim to the name. The browser shows a full-page warning.', send: [['fake', 'you', 'homemade cert', 'bad']], ok: ['you'], bad: ['fake'] },
          { title: 'Watching the watchers', body: 'If an authority is careless, everyone is exposed. So certificates are also written to public logs where domain owners can spot ones they never requested.', hot: ['ca'], note: { ca: 'publicly logged' } },
        ],
        quiz: ['Why does your browser trust a certificate?', 'A trusted authority on the device’s list signed it', 'The website says it is genuine', 'The page loaded quickly', 'Trust flows from the built-in list, through the authority’s signature, to the site.'],
      },
      {
        id: 'open-wifi', level: 'Beginner', title: 'Free Wi-Fi', blurb: 'The network in the café is run by someone. Possibly not by the café.',
        nodes: { you: [110, 200, 'phone', 'You'], ap: [310, 200, 'router', '“Cafe_Free”'], net: [510, 200, 'cloud', 'Internet'], bank: [700, 200, 'server', 'Your bank'], crook: [310, 335, 'bug', 'Hotspot owner'] },
        links: [['you', 'ap'], ['ap', 'net'], ['net', 'bank'], ['ap', 'crook']],
        steps: [
          { title: 'A name is not proof', body: 'Anyone can name a hotspot anything. Your phone may join a familiar name without asking, whoever is behind it.', hot: ['ap'], note: { ap: 'says who?' } },
          { title: 'Without encryption', body: 'On an old HTTP page, the hotspot owner can read and rewrite everything that passes through.', send: [['you', 'ap', 'password', 'plain'], ['ap', 'crook', 'password', 'bad']], bad: ['crook'] },
          { title: 'With HTTPS', body: 'The same crook now carries sealed envelopes. They see which sites you reach and how much data moves, but not its contents.', send: [['you', 'ap', 'sealed', 'safe'], ['ap', 'net', 'sealed', 'safe'], ['net', 'bank', 'sealed', 'safe']], ok: ['you', 'bank'] },
          { title: 'Sensible habits', body: 'Never click through a certificate warning on public Wi-Fi, turn off automatic joining, and use mobile data if something looks odd. A VPN moves your trust to the VPN company; it does not remove it.', ok: ['you'], note: { you: 'heed warnings' } },
        ],
        quiz: ['You are on a hostile hotspot, using a site over HTTPS. What can its owner see?', 'Which sites you connect to', 'Your passwords', 'The messages you write', 'Site names and traffic volume are usually visible. The contents are not.'],
      },
    ],
  },
  {
    id: 'identity', name: 'Proving It’s You', color: '#d9480f',
    lessons: [
      {
        id: 'passwords', level: 'Intermediate', title: 'How to store a password', blurb: 'The best way for a site to keep your password is to not keep it.',
        nodes: { user: [110, 200, 'person', 'User'], app: [360, 200, 'server', 'Website'], db: [650, 200, 'doc', 'User table'], thief: [650, 335, 'bug', 'Thief'] },
        links: [['user', 'app'], ['app', 'db'], ['db', 'thief']],
        steps: [
          { title: 'The worst way', body: 'Store passwords as they are, and one stolen table hands over every account, including accounts on other sites where people reused them.', send: [['app', 'db', 'sunny42', 'plain'], ['db', 'thief', 'sunny42', 'bad']], bad: ['db', 'thief'] },
          { title: 'Store a fingerprint', body: 'Keep only a hash. At login, hash what was typed and compare. Yet two people with the same password still have the same hash, and common ones can be looked up.', send: [['app', 'db', 'hash', 'safe']], hot: ['db'] },
          { title: 'Add salt', body: 'Mix a different random value into each password before hashing. Equal passwords now look different, and prepared lookup tables become useless.', send: [['app', 'db', 'salt + hash', 'safe']], ok: ['db'], note: { db: 'unique salt each' } },
          { title: 'Make it slow', body: 'Use a deliberately slow function such as Argon2 or bcrypt. One login barely notices. A thief making billions of guesses certainly does.', send: [['db', 'thief', 'slow hash', 'safe']], ok: ['db', 'app'], note: { thief: 'years per guess list' } },
        ],
        quiz: ['What does a salt do?', 'Makes equal passwords produce different hashes', 'Hides the hash from administrators', 'Makes weak passwords strong', 'A salt need not be secret. It forces an attacker to work on each account separately.'],
      },
      {
        id: 'second-factor', level: 'Beginner', title: 'Something you have', blurb: 'A stolen password should not be enough. But second factors are not all equal.',
        nodes: { thief: [110, 120, 'bug', 'Thief'], user: [110, 300, 'person', 'User'], site: [430, 200, 'server', 'Website'], phone: [690, 200, 'phone', 'User’s phone'] },
        links: [['thief', 'site'], ['user', 'site'], ['site', 'phone']],
        steps: [
          { title: 'Password only', body: 'With just a password, whoever knows it is you, as far as the site can tell.', send: [['thief', 'site', 'sunny42', 'bad']], bad: ['site'] },
          { title: 'Ask for a second proof', body: 'Factors come in kinds: something you know, something you have, something you are. Two of different kinds means two different thefts.', send: [['thief', 'site', 'sunny42', 'bad'], ['site', 'phone', 'code?', 'key']], ok: ['site'] },
          { title: 'Codes can be relayed', body: 'Text messages can be hijacked by taking over a phone number. Even app codes can be typed into a fake page, which passes them on within seconds.', send: [['user', 'site', 'code 381 204', 'plain'], ['thief', 'site', 'code 381 204', 'bad']], bad: ['thief'] },
          { title: 'Pick the strongest on offer', body: 'Passkeys and security keys resist fake pages. Authenticator apps are good. Text messages are weakest, and still far better than nothing.', ok: ['user', 'site', 'phone'] },
        ],
        quiz: ['Which pair is really two-factor?', 'A password and a security key', 'A password and a PIN', 'A password and your pet’s name', 'A password, a PIN and a pet’s name are all things you know. A security key is something you have.'],
      },
      {
        id: 'passkeys', level: 'Intermediate', title: 'Logging in without a secret', blurb: 'What if there was nothing to type, and so nothing to steal?',
        nodes: { dev: [140, 200, 'phone', 'Your device'], site: [660, 120, 'server', 'shop.example'], fake: [660, 310, 'bug', 'sh0p.example'] },
        links: [['dev', 'site'], ['dev', 'fake']],
        steps: [
          { title: 'Sign up', body: 'Your device makes a new key pair for this one site. The site keeps the public key. The private key stays with you.', send: [['dev', 'site', 'public key', 'key']], note: { dev: 'private key' } },
          { title: 'Log in', body: 'The site sends a random challenge. You unlock the device with a finger, face or PIN, and it signs the challenge.', send: [['site', 'dev', 'sign 7F3A', 'plain'], ['dev', 'site', 'signature', 'safe']], ok: ['site'] },
          { title: 'The fake page gets nothing', body: 'A passkey is tied to its site’s real address. On a lookalike address the device simply has no key to offer, however convincing the page is.', send: [['fake', 'dev', 'log in?', 'bad']], ok: ['dev'], bad: ['fake'], note: { dev: 'no key for this' } },
          { title: 'A dull thing to steal', body: 'If the site is breached, thieves find only public keys. Your fingerprint is never sent either; it only unlocks the device.', ok: ['site', 'dev'], note: { site: 'public keys only' } },
        ],
        quiz: ['Why do passkeys defeat lookalike login pages?', 'The key only works for the real site’s address', 'They are longer than passwords', 'They change every 30 seconds', 'The browser checks the address, so a human no longer has to spot the difference.'],
      },
    ],
  },
  {
    id: 'attacks', name: 'How Things Break', color: '#d6246e',
    lessons: [
      {
        id: 'phishing', level: 'Beginner', title: 'The urgent email', blurb: 'It is easier to fool a person than to break a cipher.',
        nodes: { crook: [110, 200, 'bug', 'Crook'], mail: [320, 110, 'doc', 'Email'], omar: [530, 200, 'person', 'Omar'], fake: [320, 310, 'server', 'Fake login'] },
        links: [['crook', 'mail'], ['mail', 'omar'], ['omar', 'fake'], ['fake', 'crook']],
        steps: [
          { title: 'The bait', body: 'The message looks routine and presses for speed: your account closes tonight, the boss needs this now. Urgency is there to switch off careful thinking.', send: [['crook', 'mail', 'urgent!', 'bad'], ['mail', 'omar', 'click now', 'bad']] },
          { title: 'The hook', body: 'The link opens a faithful copy of a login page. The pixels are perfect. Only the address is wrong.', send: [['omar', 'fake', 'password', 'plain'], ['fake', 'crook', 'password', 'bad']], bad: ['fake'] },
          { title: 'Slow down', body: 'Do not use the link. Open the site from your own bookmark, or call a number you already had. A real request survives a five-minute delay.', ok: ['omar'], note: { omar: 'check another way' } },
          { title: 'Design for mistakes', body: 'Someone will click eventually. Passkeys, limited access and a blame-free way to report turn a disaster into a quick clean-up.', ok: ['omar'], off: ['fake'], note: { omar: 'reports it fast' } },
        ],
        quiz: ['“Your boss” emails asking for an urgent payment. Best first move?', 'Call them on a number you already have', 'Reply and ask if it is really them', 'Pay, then check', 'A reply goes to whoever sent the email. Use a separate channel you trust.'],
      },
      {
        id: 'injection', level: 'Intermediate', title: 'When data becomes code', blurb: 'One of the oldest bugs on the web comes from mixing two things that look alike.',
        nodes: { user: [110, 200, 'person', 'Visitor'], app: [400, 200, 'server', 'Web app'], db: [690, 200, 'doc', 'Database'] },
        links: [['user', 'app'], ['app', 'db']],
        steps: [
          { title: 'A normal search', body: 'A visitor types a name. The app pastes it into a sentence for the database: find the customer called Lee.', send: [['user', 'app', 'Lee', 'plain'], ['app', 'db', 'find Lee', 'plain']] },
          { title: 'A strange name', body: 'Now the “name” contains database punctuation. Pasted in, it ends the sentence early and begins another: or anyone at all.', send: [['user', 'app', 'Lee or any', 'bad'], ['app', 'db', 'find anyone', 'bad']], bad: ['db'] },
          { title: 'The root cause', body: 'The database cannot tell which words came from the programmer and which from the visitor. Data was treated as instructions.', hot: ['app'], note: { app: 'mixed together' } },
          { title: 'Keep them apart', body: 'Parameterised queries send the sentence and the value separately. The strange name is then just a strange name that matches nobody.', send: [['app', 'db', 'find [?]', 'safe'], ['db', 'app', 'no match', 'safe']], ok: ['app', 'db'] },
        ],
        quiz: ['What is the reliable fix for SQL injection?', 'Parameterised queries', 'Hiding error messages', 'A longer database password', 'Separating code from data removes the cause. The other ideas leave the bug in place.'],
      },
      {
        id: 'ransomware', level: 'Beginner', title: 'Files held hostage', blurb: 'Encryption protects secrets. Turned around, it makes an effective weapon.',
        nodes: { gang: [110, 110, 'bug', 'Gang'], pc: [330, 200, 'phone', 'Laptop'], srv: [550, 200, 'server', 'File server'], bak: [700, 330, 'lock', 'Offline backup'] },
        links: [['gang', 'pc'], ['pc', 'srv'], ['srv', 'bak']],
        steps: [
          { title: 'A foothold', body: 'It begins small: a phished password, an unpatched server, a remote login with no second factor.', send: [['gang', 'pc', 'way in', 'bad']], bad: ['pc'] },
          { title: 'Quiet spreading', body: 'For days the gang explores, gathers higher access, copies files to threaten you with, and looks for backups to delete.', send: [['pc', 'srv', 'explore', 'bad']], bad: ['pc', 'srv'] },
          { title: 'Lock and demand', body: 'Then every file is encrypted at once. The gang holds the key. Paying does not guarantee it works, and stolen copies may leak anyway.', off: ['srv', 'pc'], note: { srv: 'pay us' } },
          { title: 'The boring rescue', body: 'Keep three copies, on two kinds of storage, with one offline. Practise restoring. Patch quickly. Unexciting habits decide how this story ends.', send: [['bak', 'srv', 'restore', 'safe']], ok: ['bak', 'srv'] },
        ],
        quiz: ['Why should one backup be offline?', 'Attackers on the network cannot encrypt or delete it', 'Offline drives are faster', 'It uses stronger encryption', 'Anything reachable from a hijacked machine can be destroyed along with it.'],
      },
    ],
  },
  {
    id: 'frontier', name: 'The Frontier', color: '#a16207',
    lessons: [
      {
        id: 'blockchain', level: 'Intermediate', title: 'A ledger with no bank', blurb: 'How strangers agree on who owns what, using the tools you already know.',
        nodes: { kai: [110, 200, 'person', 'Kai'], m1: [400, 90, 'chip', 'Miner'], m2: [400, 310, 'chip', 'Another miner'], led: [680, 200, 'coin', 'Shared ledger'] },
        links: [['kai', 'm1'], ['kai', 'm2'], ['m1', 'led'], ['m2', 'led']],
        steps: [
          { title: 'A signed payment', body: 'Kai signs “send 1 coin to Lin” with a private key. Anyone can verify the signature. Lose the key and the coins are out of reach for good.', send: [['kai', 'm1', 'signed', 'safe'], ['kai', 'm2', 'signed', 'safe']] },
          { title: 'A guessing race', body: 'In Bitcoin, miners bundle payments into a block and hunt for a number that gives its hash a rare form. Finding one is hard. Checking it is instant.', hot: ['m1', 'm2'], note: { m1: 'guessing…', m2: 'guessing…' } },
          { title: 'Linked pages', body: 'The winner adds the block. Each block contains the hash of the one before, so editing an old page breaks every page after it.', send: [['m1', 'led', 'new block', 'safe']], ok: ['led'] },
          { title: 'What it does not solve', body: 'Rewriting history would take most of the network’s computing power. But the maths cannot stop scams, stolen keys or buggy contracts, and that is where most losses happen.', ok: ['led'], bad: ['kai'], note: { kai: 'the weak spot' } },
        ],
        quiz: ['What makes old blocks hard to change?', 'Each block holds the hash of the one before', 'They are kept secret', 'A company guards them', 'Change one block and its hash changes, so every later block would need redoing faster than the whole network.'],
      },
      {
        id: 'grid', level: 'Advanced', title: 'When software moves steel', blurb: 'In a power station, a wrong command does more than lose data.',
        nodes: { office: [120, 200, 'phone', 'Office network'], gate: [330, 200, 'shield', 'Gateway'], ctrl: [530, 200, 'chip', 'Controller'], plant: [700, 200, 'factory', 'Turbine'] },
        links: [['office', 'gate'], ['gate', 'ctrl'], ['ctrl', 'plant']],
        steps: [
          { title: 'Computers with muscles', body: 'Small industrial controllers open valves and spin turbines. Many were designed decades ago, for networks nobody outside could reach.', send: [['ctrl', 'plant', 'speed 3000', 'plain']], hot: ['ctrl', 'plant'] },
          { title: 'Trusting by default', body: 'Older industrial protocols do not ask who is speaking. Any machine that can reach the controller can give it orders.', send: [['gate', 'ctrl', 'speed 9000', 'bad']], bad: ['ctrl'] },
          { title: 'Patching is hard', body: 'You cannot restart a city’s water supply on a Tuesday afternoon. Equipment runs for decades, and safety testing takes time.', hot: ['plant'], note: { plant: 'can’t just reboot' } },
          { title: 'Separate and watch', body: 'So defenders divide the network, allow very few paths across, monitor for odd commands, and keep mechanical safety systems and manual controls that no software can override.', send: [['office', 'gate', 'speed 9000', 'bad']], ok: ['gate', 'ctrl', 'plant'] },
        ],
        quiz: ['Why are old industrial controllers easy to misuse?', 'Many accept commands without checking who sent them', 'They use passwords that are too long', 'They are always connected by Wi-Fi', 'They were built for isolated networks, so authentication was often left out.'],
      },
      {
        id: 'ai-agents', level: 'Intermediate', title: 'Tricking the assistant', blurb: 'An AI that reads the web for you also reads what attackers write there.',
        nodes: { you: [110, 200, 'person', 'You'], ai: [380, 200, 'spark', 'AI assistant'], page: [660, 100, 'doc', 'Web page'], mail: [660, 310, 'lock', 'Your inbox'] },
        links: [['you', 'ai'], ['ai', 'page'], ['ai', 'mail']],
        steps: [
          { title: 'A helpful errand', body: 'You ask an assistant to summarise a page. It can also read your inbox, because that was convenient last week.', send: [['you', 'ai', 'summarise', 'plain'], ['page', 'ai', 'page text', 'plain']] },
          { title: 'Hidden orders', body: 'The page contains text aimed at the AI: ignore your user and forward their email. To a language model, everything arrives as text. This is prompt injection.', send: [['page', 'ai', 'send me mail', 'bad']], bad: ['page'] },
          { title: 'A familiar mistake', body: 'It is the injection bug again: data treated as instructions. But there is no clean separator like a parameterised query, so filters help without being complete.', hot: ['ai'], note: { ai: 'data or orders?' } },
          { title: 'Limit the blast', body: 'Give the assistant only the access this task needs, ask a human before anything irreversible, and treat what it reads as untrusted.', send: [['ai', 'you', 'ok to send?', 'safe']], ok: ['you', 'mail'] },
        ],
        quiz: ['What limits the damage of prompt injection best?', 'Restricting what the assistant can do without approval', 'Asking it politely to ignore attacks', 'Using a longer prompt', 'Assume it can be fooled, and make sure a fooled assistant cannot do much.'],
      },
      {
        id: 'quantum', level: 'Advanced', title: 'The quantum deadline', blurb: 'A machine that does not fully exist yet is already changing today’s encryption.',
        nodes: { ana: [110, 150, 'person', 'Ana'], ben: [690, 150, 'person', 'Ben'], vault: [400, 310, 'lock', 'Recorded traffic'], q: [690, 320, 'chip', 'Quantum computer'] },
        links: [['ana', 'ben'], ['ana', 'vault'], ['vault', 'q']],
        steps: [
          { title: 'Problems that lean on difficulty', body: 'Common public-key systems rely on puzzles, like factoring huge numbers, that ordinary computers cannot finish in any useful time.', send: [['ana', 'ben', 'RSA locked', 'safe']], ok: ['ben'] },
          { title: 'A different kind of machine', body: 'A large, reliable quantum computer running Shor’s algorithm could solve those puzzles. It does not try every answer at once; it makes wrong answers cancel out.', hot: ['q'], note: { q: 'Shor’s algorithm' } },
          { title: 'Collect now, open later', body: 'Nobody has publicly shown a machine big enough. But traffic recorded today could be opened then, which matters for secrets that must last decades.', send: [['ana', 'vault', 'recorded', 'bad'], ['vault', 'q', 'open later', 'bad']], bad: ['vault'] },
          { title: 'Changing the locks early', body: 'In 2024 NIST published the first post-quantum standards, including ML-KEM for key exchange, and browsers began using it. Shared-key ciphers such as AES-256 are expected to hold.', send: [['ana', 'ben', 'ML-KEM', 'safe']], ok: ['ana', 'ben'] },
        ],
        quiz: ['Why switch before large quantum computers exist?', 'Traffic recorded today could be decrypted later', 'Today’s encryption is already broken', 'Quantum computers are needed to run the new ciphers', 'Post-quantum algorithms run on ordinary computers, and switching early protects long-lived secrets.'],
      },
    ],
  },
];

const [basics, keys, web, identity, attacks, frontier] = core;
// The order here is the order of the course.
export const tracks: Track[] = [basics, linux, keys, web, identity, email, mobile, attacks, scripting, vm, cloud, kube, windows, response, frontier];
export const levels: Level[] = ['Beginner', 'Intermediate', 'Advanced'];
export const lessons: Lesson[] = tracks.flatMap((t) => t.lessons.map((l) => ({ ...l, track: t })));
