// Kubernetes, Windows, email and mobile. Same shape as lessons-ops.ts: write \${ for a shell ${ in template strings.
import { Track } from './model';

export const kube: Track = {
  id: 'kube', name: 'Kubernetes', color: '#0e7490',
  lessons: [
    {
      id: 'kube-who', level: 'Advanced', title: 'Who may ask the cluster?', blurb: 'Everything in Kubernetes is a request to one API. Security starts with who may send which.',
      nodes: { dev: [110, 110, 'person', 'Developer'], pod: [110, 310, 'box', 'Shop pod'], api: [400, 200, 'shield', 'API server'], sec: [690, 110, 'key', 'Secrets'], node: [690, 310, 'server', 'Worker nodes'] },
      links: [['dev', 'api'], ['pod', 'api'], ['api', 'sec'], ['api', 'node']],
      steps: [
        { title: 'One front door', body: 'You, the build pipeline and the cluster’s own parts all talk to the API server. It checks who you are, then what you may do, then whether the request follows the rules.', send: [['dev', 'api', 'deploy shop', 'plain'], ['api', 'node', 'run it', 'safe']], hot: ['api'] },
        { title: 'Pods have an identity too', body: 'By default, a pod gets a token for its service account. If an intruder takes over the pod, they can use that token. What they can do with it depends on the roles you gave it.', send: [['pod', 'api', 'list secrets', 'bad'], ['api', 'sec', 'allowed?', 'bad']], bad: ['pod'], note: { pod: 'holds a token' } },
        { title: 'Ask what an account can do', body: 'Roles grant verbs, such as get or create, on kinds of things. Look out for stars and for cluster-admin. Access to secrets, or the right to create pods, is often a route to everything in the namespace.', code: 'kubectl auth can-i --list --namespace shop \\\n  --as system:serviceaccount:shop:default\nkubectl get clusterrolebindings -o wide | grep cluster-admin', hot: ['api'] },
        { title: 'Give less', body: 'Most apps never call the API, so do not mount a token. For those that do, create a separate service account and a role for one namespace, naming exactly what it needs.', file: 'pod.yaml (part)', code: 'spec:\n  serviceAccountName: shop\n  automountServiceAccountToken: false', ok: ['pod', 'api', 'sec'], note: { pod: 'no token' } },
      ],
      quiz: ['A web app never calls the Kubernetes API. What should you do with its token?', 'Not mount it in the pod at all', 'Give it cluster-admin so nothing breaks', 'Print it in the logs for debugging', 'A token that is not there cannot be stolen. automountServiceAccountToken: false leaves it out.'],
    },
    {
      id: 'kube-pods', level: 'Advanced', title: 'Pods that behave', blurb: 'A few lines of settings decide whether a hijacked container can reach the machine under it.',
      nodes: { in: [110, 200, 'bug', 'Intruder'], pod: [350, 200, 'box', 'Container'], gate: [560, 90, 'shield', 'Admission check'], node: [690, 230, 'server', 'Worker node'] },
      links: [['in', 'pod'], ['pod', 'node'], ['gate', 'pod'], ['gate', 'node']],
      steps: [
        { title: 'The dangerous settings', body: 'privileged, hostPath and hostNetwork all remove parts of the wall between a container and its node. Some system tools need them. A shop never does.', send: [['in', 'pod', 'app bug', 'bad'], ['pod', 'node', 'privileged', 'bad']], bad: ['pod', 'node'] },
        { title: 'Settings for a normal app', body: 'Run as an ordinary user, drop all special powers, make the disk read-only, and forbid gaining privileges. If the app needs to write, give it one small folder.', file: 'pod.yaml (part)', code: 'securityContext:\n  runAsNonRoot: true\n  allowPrivilegeEscalation: false\n  readOnlyRootFilesystem: true\n  capabilities: { drop: ["ALL"] }\n  seccompProfile: { type: RuntimeDefault }', ok: ['pod'], note: { pod: 'least power' } },
        { title: 'Make it the rule', body: 'People forget settings. Pod Security Admission checks every new pod in a namespace. Use warn first to see what would fail, and enforce once it is clean.', code: 'kubectl label namespace shop \\\n  pod-security.kubernetes.io/warn=restricted\n# later, when no warnings remain\nkubectl label namespace shop \\\n  pod-security.kubernetes.io/enforce=restricted', send: [['gate', 'node', 'refused', 'safe']], ok: ['gate', 'node'] },
        { title: 'Limits are security too', body: 'Without limits, one greedy or hijacked pod can starve its neighbours. Set requests and limits for memory, watch for surprises, and keep nodes and cluster version patched.', file: 'pod.yaml (part)', code: 'resources:\n  requests: { cpu: 100m, memory: 128Mi }\n  limits: { memory: 256Mi }', ok: ['pod', 'node'] },
      ],
      quiz: ['Why start Pod Security with “warn” before “enforce”?', 'To find pods that would be refused, without breaking them', 'Because warn is more secure', 'Because enforce works only once', 'Warn shows what needs fixing. Enforcing first could stop a pod from being replaced in the middle of the night.'],
    },
    {
      id: 'kube-network', level: 'Advanced', title: 'Every pod can call every pod', blurb: 'Unless you say otherwise. Then there is the matter of secrets that are not secret.',
      nodes: { web: [110, 110, 'server', 'web pod'], api: [400, 110, 'box', 'api pod'], db: [690, 110, 'doc', 'db pod'], blog: [400, 320, 'bug', 'Old blog pod'] },
      links: [['web', 'api'], ['api', 'db'], ['blog', 'db'], ['blog', 'api']],
      steps: [
        { title: 'Flat by default', body: 'Namespaces organise; they do not separate network traffic. A forgotten blog can open a connection to the shop’s database.', send: [['web', 'api', 'order', 'plain'], ['blog', 'db', 'hello there', 'bad']], bad: ['blog'] },
        { title: 'Start from no', body: 'This policy selects every pod in the namespace and allows nothing in. Then add one small policy for each path you need. It works only if your network plugin supports policies, so test it.', file: 'default-deny.yaml', code: 'apiVersion: networking.k8s.io/v1\nkind: NetworkPolicy\nmetadata: { name: default-deny, namespace: shop }\nspec:\n  podSelector: {}\n  policyTypes: ["Ingress"]', off: ['blog'], ok: ['db', 'api'], send: [['blog', 'db', 'blocked', 'safe']] },
        { title: 'Base64 is not encryption', body: 'A Secret is stored as base64, which anyone can turn back into text. Its protection comes from who may read it, so check roles, and turn on encryption at rest for the cluster’s own database.', code: 'echo "bm90LWEtcmVhbC1wYXNzd29yZA==" | base64 -d', out: 'not-a-real-password', hot: ['db'] },
        { title: 'Check from the inside', body: 'Prove the rule from a pod that should be refused. A timeout is the good result here.', code: 'kubectl run probe --rm -it --restart=Never -n blog \\\n  --image=busybox:1.36 -- nc -zv -w 3 db.shop.svc 5432', send: [['blog', 'db', 'test', 'plain'], ['web', 'api', 'order', 'safe'], ['api', 'db', 'save', 'safe']], ok: ['web', 'api', 'db'] },
      ],
      quiz: ['What protects a Kubernetes Secret from being read?', 'Rules about who may read it, plus encryption at rest', 'The base64 text it is stored in', 'The word “Secret” in its name', 'Base64 only changes how it looks. Access rules and encryption do the protecting.'],
    },
  ],
};

export const windows: Track = {
  id: 'windows', name: 'Windows Networks', color: '#6b4fbb',
  lessons: [
    {
      id: 'windows-admins', level: 'Intermediate', title: 'Too many administrators', blurb: 'On Windows, as on Linux, the fastest win is fewer people with full power.',
      nodes: { user: [110, 110, 'person', 'Lena, sales'], mal: [110, 310, 'bug', 'Bad attachment'], pc: [400, 200, 'laptop', 'Her laptop'], other: [690, 200, 'laptop', 'Every other PC'] },
      links: [['user', 'pc'], ['mal', 'pc'], ['pc', 'other']],
      steps: [
        { title: 'Her rights are its rights', body: 'A program runs with the power of whoever opened it. If Lena is a local administrator, so is the attachment: it can switch off protection and read other people’s saved logins.', send: [['user', 'pc', 'opens file', 'plain'], ['mal', 'pc', 'as admin', 'bad']], bad: ['pc'] },
        { title: 'See who has the power', body: 'List the local administrators on a machine. Expect the built-in account and perhaps one managed group. Individual names need a reason.', file: 'PowerShell', code: 'Get-LocalGroupMember -Group "Administrators" |\n  Select-Object Name, ObjectClass, PrincipalSource', hot: ['pc'], note: { pc: 'who is admin?' } },
        { title: 'One password for every PC', body: 'If all laptops share one local administrator password, a thief who learns it from one can log in to them all. Windows LAPS gives each machine its own random password and changes it regularly.', send: [['pc', 'other', 'same password', 'bad']], bad: ['pc', 'other'] },
        { title: 'Two accounts for admins', body: 'Administrators read mail with an ordinary account and use a second one only for admin work, ideally from a separate computer. A bad click then hits the account that can do little.', ok: ['pc', 'other', 'user'], send: [['mal', 'pc', 'no rights', 'safe']] },
      ],
      quiz: ['What does Windows LAPS solve?', 'The same local administrator password on many machines', 'Slow computers', 'Users forgetting their own passwords', 'Each machine gets its own password, so one stolen password opens one machine.'],
    },
    {
      id: 'windows-events', level: 'Intermediate', title: 'Numbers worth knowing', blurb: 'Windows writes down nearly everything. A handful of event numbers answer most questions.',
      nodes: { pc: [110, 110, 'laptop', 'Workstation'], srv: [110, 310, 'server', 'File server'], log: [400, 200, 'log', 'Security log'], you: [690, 200, 'person', 'You'] },
      links: [['pc', 'log'], ['srv', 'log'], ['log', 'you']],
      steps: [
        { title: 'Four to remember', body: '4625 is a failed login and 4624 a successful one. 4688 is a new process, if you turned that on. 1102 means somebody cleared the security log, which is hardly ever innocent.', send: [['pc', 'log', '4625', 'bad'], ['srv', 'log', '4624', 'plain']], hot: ['log'] },
        { title: 'Ask a precise question', body: 'Filter inside the query, not afterwards: on a busy server that is the difference between seconds and minutes. Run PowerShell as administrator to read the security log.', file: 'PowerShell', code: "Get-WinEvent -FilterHashtable @{\n  LogName = 'Security'; Id = 4625\n  StartTime = (Get-Date).AddHours(-24)\n} | Group-Object { $_.Properties[19].Value } |\n  Sort-Object Count -Descending |\n  Select-Object -First 5 Count, Name", out: 'Count Name\n----- ----\n  412 203.0.113.77\n    3 10.0.5.31', send: [['log', 'you', '412 failures', 'bad']] },
        { title: 'How did they log in?', body: 'The logon type tells you. 2 is at the keyboard, 3 is over the network, 10 is Remote Desktop. A type 10 login to a server at 3 a.m. deserves a phone call.', hot: ['srv'], note: { srv: 'type 10, 03:12' } },
        { title: 'Keep them elsewhere', body: 'The log has a fixed size, and the oldest entries fall out. Forward important events to another machine, where an intruder cannot clear them.', send: [['log', 'you', 'live copy', 'safe']], ok: ['log', 'you'] },
      ],
      quiz: ['You see event 1102. What happened?', 'Someone cleared the security log', 'A user typed a wrong password', 'The computer installed updates', 'Attackers clear logs to hide their steps. The clearing itself is recorded as 1102.'],
    },
    {
      id: 'windows-lateral', level: 'Advanced', title: 'From one laptop to the domain', blurb: 'In a company network, the prize is the server that decides who everyone is.',
      nodes: { lap: [110, 200, 'laptop', 'Laptop'], srv: [370, 200, 'server', 'File server'], adm: [370, 330, 'person', 'Domain admin'], dc: [670, 200, 'key', 'Domain controller'] },
      links: [['lap', 'srv'], ['srv', 'dc'], ['adm', 'srv'], ['adm', 'dc']],
      steps: [
        { title: 'The server of servers', body: 'The domain controller checks every login in the company. Whoever controls it can become anybody. Attackers rarely start there; they travel.', hot: ['dc'], send: [['lap', 'srv', 'sign in', 'plain'], ['srv', 'dc', 'who is this?', 'plain']] },
        { title: 'Footprints in memory', body: 'When someone signs in to a machine, login material stays in its memory for a while. If a domain administrator signs in to a compromised file server, the intruder can collect it and carry on as them.', send: [['adm', 'srv', 'signs in', 'key'], ['srv', 'dc', 'as the admin', 'bad']], bad: ['srv', 'dc'] },
        { title: 'Keep the levels apart', body: 'Domain administrators sign in only to domain controllers, server administrators only to servers, and helpers only to PCs. Then a lost laptop never holds a key to the top.', send: [['adm', 'dc', 'only here', 'safe']], ok: ['adm', 'dc'], note: { dc: 'top level' } },
        { title: 'Make travelling hard', body: 'Most laptops have no reason to talk to each other, so let Windows Firewall block it. Turn on Credential Guard where you can. Alert when an admin account appears on a machine where it does not belong.', file: 'PowerShell (try it on test machines first)', code: 'Get-NetFirewallProfile | Select-Object Name, Enabled, DefaultInboundAction\nSet-NetFirewallProfile -All -Enabled True -DefaultInboundAction Block', send: [['lap', 'srv', 'blocked', 'safe']], ok: ['srv', 'dc'] },
      ],
      quiz: ['Why should a domain administrator not sign in to an ordinary file server?', 'Login material left there could be stolen and reused', 'The file server would run slowly', 'Windows does not allow it', 'Use each admin account only at its own level, so a lower machine never holds a higher key.'],
    },
  ],
};

export const email: Track = {
  id: 'email', name: 'Email', color: '#be4b1e',
  lessons: [
    {
      id: 'email-sender', level: 'Beginner', title: 'Who really sent this?', blurb: 'The “From” line of an email is as trustworthy as a name written on an envelope.',
      nodes: { crook: [110, 320, 'bug', 'Crook'], shop: [110, 100, 'server', 'shop.example'], dns: [400, 100, 'globe', 'Public DNS'], mail: [400, 320, 'mail', 'Your mail server'], you: [690, 320, 'person', 'You'] },
      links: [['crook', 'mail'], ['shop', 'mail'], ['shop', 'dns'], ['mail', 'dns'], ['mail', 'you']],
      steps: [
        { title: 'Anyone can write any name', body: 'Email was designed for a small, friendly network. The sender’s address is just text, and a crook can type shop.example as easily as the shop can.', send: [['crook', 'mail', 'from: shop', 'bad']], bad: ['crook'] },
        { title: 'SPF: who may deliver', body: 'The shop publishes a list of servers that may send mail for it. Your mail server compares. Forwarded mail can fail this check even when it is honest, so it is not enough alone.', code: 'dig +short TXT example.com | grep spf', out: '"v=spf1 -all"', send: [['shop', 'dns', 'my servers', 'plain'], ['mail', 'dns', 'on the list?', 'plain']], hot: ['dns'] },
        { title: 'DKIM: a seal', body: 'The shop’s server signs each message, and the public key is in DNS. The signature shows that the signed parts were not changed and which domain signed them.', send: [['shop', 'mail', 'signed mail', 'safe'], ['mail', 'dns', 'key please', 'key']], ok: ['shop', 'mail'] },
        { title: 'DMARC: what to do about it', body: 'DMARC links those checks to the address you see, and tells receivers what to do when they fail. It stops exact copies of a domain. It does not stop sh0p.example, so still read addresses slowly.', send: [['crook', 'mail', 'from: shop', 'bad'], ['mail', 'you', 'only real ones', 'safe']], ok: ['mail', 'you'] },
      ],
      quiz: ['A message passes SPF, DKIM and DMARC. What does that tell you?', 'It really came from the domain shown', 'The sender is honest', 'The links in it are safe', 'The checks confirm the domain. A crook can own a domain too, and honest accounts get hijacked.'],
    },
    {
      id: 'email-invoice', level: 'Beginner', title: 'The changed bank account', blurb: 'The most expensive attack needs no malware. It needs one believable email.',
      nodes: { crook: [110, 110, 'bug', 'Crook'], box: [400, 110, 'mail', 'Mailbox'], pay: [400, 320, 'person', 'Accounts team'], sup: [690, 110, 'factory', 'Supplier'], bank: [690, 320, 'coin', 'Bank'] },
      links: [['crook', 'box'], ['sup', 'box'], ['box', 'pay'], ['pay', 'bank'], ['pay', 'sup']],
      steps: [
        { title: 'Reading along', body: 'With one stolen password, a crook can read a mailbox for weeks. They learn who pays whom, when, and how people write to each other.', send: [['crook', 'box', 'just reading', 'bad']], bad: ['box'] },
        { title: 'The perfect moment', body: 'When a real invoice is due, a message arrives in the same conversation: “We have a new bank account.” It has the right names and the right amount.', send: [['crook', 'box', 'new account', 'bad'], ['box', 'pay', 'please pay', 'bad']], hot: ['pay'] },
        { title: 'One phone call', body: 'For every new or changed bank account, call the supplier on a number you already had, never the one in the message. Make it a rule for everybody, so nobody feels rude.', send: [['pay', 'sup', 'is it true?', 'safe'], ['sup', 'pay', 'no!', 'safe']], ok: ['pay', 'sup'] },
        { title: 'If the money has gone', body: 'Call your bank’s fraud team at once; the first hours matter most. Then look for forwarding rules in the mailbox, end all its sessions, and warn your contacts.', send: [['pay', 'bank', 'stop it!', 'safe']], ok: ['bank'], note: { box: 'check the rules' } },
      ],
      quiz: ['A supplier emails new bank details. What do you do?', 'Call them on a number you already had', 'Reply to ask whether it is right', 'Pay a small amount as a test', 'The reply goes to the crook, and a test payment only proves that the crook’s account works.'],
    },
    {
      id: 'email-dmarc', level: 'Intermediate', title: 'DMARC without losing mail', blurb: 'Scenario: crooks use your domain. Switch on protection without blocking your own invoices.',
      nodes: { crm: [110, 90, 'cloud', 'Newsletter tool'], erp: [110, 205, 'server', 'Invoice system'], crook: [110, 325, 'bug', 'Crook'], recv: [410, 205, 'mail', 'Other mail servers'], you: [690, 205, 'person', 'You'] },
      links: [['crm', 'recv'], ['erp', 'recv'], ['crook', 'recv'], ['recv', 'you']],
      steps: [
        { title: 'Listen first', body: 'Start with p=none. Nothing is blocked, and other mail servers begin to send you daily reports about who uses your name.', file: 'DNS record: _dmarc.example.com (TXT)', code: 'v=DMARC1; p=none; rua=mailto:dmarc-reports@example.com', send: [['recv', 'you', 'daily report', 'plain']], hot: ['recv'] },
        { title: 'Find your forgotten senders', body: 'The reports show senders you forgot: the newsletter tool, the invoice system, a printer. Set up SPF or DKIM for each one, with your own domain.', send: [['crm', 'recv', 'unsigned', 'bad'], ['erp', 'recv', 'signed', 'safe']], bad: ['crm'], ok: ['erp'], note: { crm: 'fix this first' } },
        { title: 'Tighten in steps', body: 'When every honest sender passes for a few weeks, move to quarantine, which sends failures to the spam folder. Keep reading the reports, then move to reject.', file: 'DNS record: _dmarc.example.com (TXT)', code: 'v=DMARC1; p=quarantine; rua=mailto:dmarc-reports@example.com', send: [['crm', 'recv', 'signed', 'safe'], ['crook', 'recv', 'to spam', 'bad']], ok: ['crm', 'erp'] },
        { title: 'Lock the unused ones', body: 'Domains that never send mail are popular with crooks. Say so in DNS: no server may send, and everything else should be refused.', file: 'DNS records for a domain that sends no mail (TXT)', code: 'example.org         v=spf1 -all\n_dmarc.example.org  v=DMARC1; p=reject', send: [['crook', 'recv', 'refused', 'safe']], ok: ['recv', 'you'] },
      ],
      quiz: ['Why begin DMARC with p=none?', 'To discover all your real senders before blocking anything', 'Because it blocks the most mail', 'Because reports work only with p=none', 'Start with reject, and your own invoices may be the first thing it stops.'],
    },
  ],
};

export const mobile: Track = {
  id: 'mobile', name: 'Mobile', color: '#4d7c0f',
  lessons: [
    {
      id: 'mobile-permissions', level: 'Beginner', title: 'What does this app want?', blurb: 'Phones keep apps apart rather well. You decide where the walls have doors.',
      nodes: { torch: [110, 110, 'spark', 'Torch app'], bank: [110, 310, 'coin', 'Bank app'], os: [400, 200, 'phone', 'Phone system'], cont: [690, 110, 'person', 'Contacts'], loc: [690, 310, 'globe', 'Location'] },
      links: [['torch', 'os'], ['bank', 'os'], ['os', 'cont'], ['os', 'loc']],
      steps: [
        { title: 'Each app in its own box', body: 'An app cannot read another app’s data directly. The torch cannot open the bank app’s files. The phone’s system stands between them.', send: [['torch', 'os', 'bank files?', 'bad']], ok: ['os', 'bank'] },
        { title: 'Doors you open', body: 'For contacts, location or the microphone, an app has to ask. Does the request fit what the app does? A map needs your location. A torch does not need your contacts.', send: [['torch', 'os', 'contacts?', 'bad']], hot: ['cont'], note: { torch: 'why?' } },
        { title: 'Say less than yes', body: 'You can allow access only while using the app, give an approximate location, or share single photos. Look through the permission list now and then, and remove what surprises you.', ok: ['loc', 'cont'], note: { loc: 'only while in use' } },
        { title: 'The permission to fear', body: 'Accessibility access lets an app read the screen and press buttons for you. Some people depend on it, and banking malware loves it. Install from the official store, and be suspicious of any app that insists on this.', bad: ['torch'], send: [['torch', 'os', 'read screen', 'bad']], note: { bank: 'on that screen' } },
      ],
      quiz: ['A torch app asks for your contacts. Best answer?', 'Refuse, and consider another app', 'Allow it, or the light may not work', 'Allow it only on weekends', 'The request has nothing to do with the job. The phone already has a torch of its own.'],
    },
    {
      id: 'mobile-number', level: 'Beginner', title: 'Your number can move house', blurb: 'A phone number feels like part of you. To the phone company, it is a setting.',
      nodes: { crook: [110, 320, 'bug', 'Crook'], shop: [400, 320, 'person', 'Phone company'], you: [110, 100, 'phone', 'Your phone'], num: [400, 100, 'tower', 'Your number'], mail: [690, 200, 'mail', 'Your accounts'] },
      links: [['crook', 'shop'], ['shop', 'num'], ['you', 'num'], ['num', 'mail']],
      steps: [
        { title: 'The call to customer service', body: 'A crook calls your phone company and claims to be you, with a lost phone. They have your birthday and address from some old leak. “Please move my number to this new SIM.”', send: [['crook', 'shop', 'I lost it!', 'bad']], hot: ['shop'] },
        { title: 'Your phone goes quiet', body: 'If it works, your own phone loses its signal, and your text messages arrive at theirs. This is called SIM swapping.', send: [['shop', 'num', 'moved', 'bad']], off: ['you'], bad: ['num'], note: { you: 'no service' } },
        { title: 'Codes follow the number', body: '“Forgot password” sends a code by text, and the crook reads it. Your email comes first, because every other account can be reset through it.', send: [['num', 'mail', 'code 381204', 'bad']], bad: ['mail'] },
        { title: 'Stop leaning on the number', body: 'Use passkeys or an authenticator app for email and banking. Set a PIN with your phone company. If your signal disappears without a reason, call them from another phone at once.', ok: ['mail', 'num', 'you'], send: [['you', 'num', 'PIN set', 'safe']], note: { mail: 'passkey' } },
      ],
      quiz: ['Your phone suddenly shows “no service” at home. What should you consider?', 'Someone may have moved your number, so call your provider', 'The battery is old', 'Your photos are full', 'Often it is a simple fault, but a quick call from another phone can stop a takeover.'],
    },
    {
      id: 'mobile-lost', level: 'Beginner', title: 'Left in the taxi', blurb: 'What a finder can do with your phone was decided before you lost it.',
      nodes: { finder: [110, 200, 'person', 'Finder'], phone: [390, 200, 'phone', 'Your phone'], data: [680, 90, 'lock', 'Photos, mail'], you: [680, 320, 'laptop', 'You, at home'] },
      links: [['finder', 'phone'], ['phone', 'data'], ['you', 'phone']],
      steps: [
        { title: 'The lock does the work', body: 'Modern phones encrypt what they store, and your PIN is part of the key. A longer PIN makes guessing hopeless, because the phone slows down after each wrong try.', send: [['finder', 'phone', '1234?', 'bad']], ok: ['phone', 'data'] },
        { title: 'What the lock screen gives away', body: 'Message previews can show login codes to anyone who looks. Hide the content while the phone is locked.', send: [['phone', 'finder', 'your code is', 'bad']], hot: ['phone'], note: { phone: 'hide previews' } },
        { title: 'Act from somewhere else', body: 'Use the phone maker’s find-my-device page to lock it and show a number to call. If it is not coming back, erase it. Do not remove it from your account: that keeps a thief from setting it up as their own.', send: [['you', 'phone', 'lock it', 'safe']], ok: ['phone', 'you'] },
        { title: 'The five-minute list', body: 'Before the next taxi: set a six-digit PIN or longer, switch on find-my-device, back up, install updates, and make sure you can sign in to your main account without that phone.', ok: ['phone', 'data', 'you'], note: { you: 'second way in' } },
      ],
      quiz: ['Your phone is gone for good. What should you do?', 'Erase it remotely, but keep it in your account', 'Remove it from your account straight away', 'Wait until the battery runs out', 'While it stays linked to your account, activation lock keeps others from using it.'],
    },
  ],
};
