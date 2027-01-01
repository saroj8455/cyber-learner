// Branching incidents for the simulator. tests/practice.test.ts checks that every route ends and that good choices score well.
import { Level, SceneNode, Step } from './model';

export interface Choice {
  text: string;
  /** Change to [damage done, evidence kept, people's trust]. Less damage is better; more of the others is. */
  effect: [number, number, number];
  minutes: number;
  result: string;
  /** Next stage, or null to finish. */
  next: string | null;
  best?: true;
}
export interface Stage { title: string; text: string; scene: Partial<Step>; choices: Choice[] }
export interface Scenario {
  id: string; title: string; level: Level; icon: string; blurb: string; role: string; start: string;
  nodes: Record<string, SceneNode>; links: [string, string][];
  first: string; stages: Record<string, Stage>; lessons: string[];
}

export const START: [number, number, number] = [20, 50, 50];
export const score = ([damage, evidence, trust]: number[]) => Math.round((100 - damage) * 0.5 + evidence * 0.25 + trust * 0.25);
export const clock = (start: string, minutes: number) => {
  const [h, m] = start.split(':').map(Number), t = h * 60 + m + minutes, two = (n: number) => String(n).padStart(2, '0');
  return `${t >= 1440 ? `Day ${Math.floor(t / 1440) + 1}, ` : ''}${two(Math.floor(t / 60) % 24)}:${two(t % 60)}`;
};

export const scenarios: Scenario[] = [
  {
    id: 'locked-clinic', title: 'The clinic that locked up', level: 'Intermediate', icon: 'hospital', start: '06:40',
    blurb: 'Files on a clinic’s server are being encrypted right now. Patients arrive at eight.', role: 'You are the only IT person on call for a small clinic.',
    nodes: { pc: [110, 110, 'laptop', 'Reception PC'], srv: [390, 200, 'server', 'File server'], bak: [680, 110, 'lock', 'Backup server'], off: [680, 320, 'box', 'Offline drive'], staff: [110, 310, 'person', 'Clinic staff'] },
    links: [['pc', 'srv'], ['srv', 'bak'], ['bak', 'off'], ['staff', 'srv']],
    first: 'call',
    stages: {
      call: {
        title: 'A nurse calls', text: 'File names on the shared drive are changing to .locked while she watches. The reception PC is very busy.',
        scene: { bad: ['pc', 'srv'], send: [['pc', 'srv', 'encrypting', 'bad']] },
        choices: [
          { text: 'Unplug the network from the reception PC and the file server', effect: [0, 15, 5], minutes: 4, result: 'The encryption stops spreading. Both machines stay on, so their memory is still there to examine.', next: 'scope', best: true },
          { text: 'Switch everything off at the wall', effect: [5, -25, 0], minutes: 3, result: 'The damage stops, but so does everything in memory, which may have held clues or even the key.', next: 'scope' },
          { text: 'Drive to the clinic first, then decide', effect: [35, 0, -15], minutes: 35, result: 'For thirty-five minutes the encryption ran on. Most shared files are gone when you arrive.', next: 'scope' },
        ],
      },
      scope: {
        title: 'How far did it get?', text: 'The backup server is still on the network, and it holds last night’s copies. You do not know whether the attackers have reached it.',
        scene: { bad: ['pc', 'srv'], hot: ['bak'], note: { bak: 'reached too?' } },
        choices: [
          { text: 'Disconnect the backup server, then look at its login history', effect: [0, 15, 0], minutes: 12, result: 'Someone logged in at 05:50 with an admin account. You cut them off before they deleted anything.', next: 'note', best: true },
          { text: 'Start restoring straight away', effect: [25, -10, 0], minutes: 40, result: 'The attackers were still connected to the backup server. They deleted the copies while you restored.', next: 'lostbackup' },
          { text: 'Run an antivirus scan on every PC', effect: [15, 0, 0], minutes: 60, result: 'The scan finds the program on two PCs. Meanwhile, someone had an hour alone with your backups.', next: 'lostbackup' },
        ],
      },
      lostbackup: {
        title: 'The backups are gone', text: 'The backup server is empty. Then you remember the drive that a colleague takes home every Friday.',
        scene: { bad: ['pc', 'srv', 'bak'], ok: ['off'], note: { off: 'last Friday' } },
        choices: [
          { text: 'Fetch the drive, and connect it only to a clean machine', effect: [-5, 5, 5], minutes: 50, result: 'Four days of work are missing, but everything older is safe.', next: 'note', best: true },
          { text: 'Plug the drive into the file server to save time', effect: [30, -5, -10], minutes: 30, result: 'The malware was still active. It encrypts the last good copy too.', next: 'note' },
          { text: 'Look up how to buy cryptocurrency', effect: [10, 0, -15], minutes: 30, result: 'You lose half an hour preparing to pay, before knowing whether you need to.', next: 'note' },
        ],
      },
      note: {
        title: 'The note', text: 'A text file demands payment within 48 hours. It also claims that patient records were copied. The director asks: “Should we just pay?”',
        scene: { bad: ['pc', 'srv'], hot: ['staff'], send: [['srv', 'staff', 'pay us', 'bad']] },
        choices: [
          { text: 'Advise against paying for now. Call the police, the insurer and a lawyer', effect: [0, 10, 20], minutes: 45, result: 'The police know this group. The lawyer starts the clock on the data-protection report. Nobody has to decide alone.', next: 'patients', best: true },
          { text: 'Pay quickly, before the price goes up', effect: [20, 0, -25], minutes: 90, result: 'A tool arrives. It recovers about two thirds of the files, and nothing proves the stolen copies were deleted.', next: 'patients' },
          { text: 'Delete the note and say nothing', effect: [10, -25, -30], minutes: 5, result: 'The note was evidence, and staying silent about patient data may break the law.', next: 'patients' },
        ],
      },
      patients: {
        title: 'Eight o’clock', text: 'The waiting room is filling up, and staff cannot open any records.',
        scene: { off: ['pc', 'srv'], hot: ['staff'], note: { staff: 'what now?' } },
        choices: [
          { text: 'Move to paper, postpone what is not urgent, and explain why', effect: [-5, 0, 20], minutes: 60, result: 'It is slow, but safe. Patients take it well because someone told them the truth.', next: 'recover', best: true },
          { text: 'Reconnect the file server for an hour so work can go on', effect: [30, -10, -5], minutes: 60, result: 'The malware resumes and reaches two more PCs.', next: 'recover' },
          { text: 'Tell patients it is routine maintenance', effect: [0, 0, -25], minutes: 30, result: 'The story is in the local paper by the evening, along with your excuse.', next: 'recover' },
        ],
      },
      recover: {
        title: 'Coming back', text: 'You have a clean copy of most data, and a likely way in: a remote-access account with no second factor.',
        scene: { hot: ['srv'], ok: ['off'], send: [['off', 'bak', 'clean copy', 'safe']] },
        choices: [
          { text: 'Rebuild the servers, change all passwords, add a second factor, then restore', effect: [-10, 10, 15], minutes: 600, result: 'It takes until tomorrow. When the attackers try the old account again, it no longer works.', next: null, best: true },
          { text: 'Restore the files onto the same server', effect: [20, -10, -5], minutes: 240, result: 'You are open again by noon. Nine days later the same group is back, through the same account.', next: null },
          { text: 'Clean the server with a removal tool and carry on', effect: [15, -15, 0], minutes: 180, result: 'The tool removes what it recognises. You will never be sure about the rest.', next: null },
        ],
      },
    },
    lessons: ['ransomware', 'script-backup', 'second-factor', 'incident'],
  },
  {
    id: 'noisy-server', title: 'The server that ran hot', level: 'Advanced', icon: 'server', start: '03:20',
    blurb: 'A production server is at 100% and talking to a stranger. The on-call phone is yours.', role: 'You are on call for an online shop. Two web servers share the load.',
    nodes: { lb: [110, 200, 'router', 'Load balancer'], w1: [390, 90, 'server', 'web-1'], w2: [390, 320, 'server', 'web-2'], db: [680, 90, 'doc', 'Orders'], out: [680, 320, 'cloud', 'Unknown host'] },
    links: [['lb', 'w1'], ['lb', 'w2'], ['w1', 'db'], ['w2', 'db'], ['w2', 'out']],
    first: 'alert',
    stages: {
      alert: {
        title: 'The alert', text: 'web-2 has been at 100% since 03:14. The top process is called kworkerd, runs as www-data, and keeps a connection open to an address you do not know.',
        scene: { bad: ['w2'], ok: ['w1'], send: [['w2', 'out', 'who is this?', 'bad']] },
        choices: [
          { text: 'Record the processes and connections, then tell the team', effect: [0, 25, 10], minutes: 6, result: 'You save the list to another machine. The program was started from /tmp, and its file has been deleted.', next: 'contain', best: true },
          { text: 'Reboot web-2 and go back to bed', effect: [20, -35, -5], minutes: 5, result: 'It is quiet for four minutes. Then it starts again, and the evidence in memory is gone.', next: 'again' },
          { text: 'Kill the process', effect: [10, -15, 0], minutes: 2, result: 'It returns within a minute. Something restarts it, and now its owner may know you are awake.', next: 'again' },
        ],
      },
      again: {
        title: 'It is back', text: 'The same process runs again under a new number. You will not win by swatting it.',
        scene: { bad: ['w2'], note: { w2: 'back again' }, send: [['w2', 'out', 'hello again', 'bad']] },
        choices: [
          { text: 'Stop, and record everything before doing more', effect: [0, 20, 5], minutes: 8, result: 'Better late than never. You now have processes, connections and the scheduled jobs on record.', next: 'contain', best: true },
          { text: 'Write a loop that kills it every second', effect: [10, -10, -5], minutes: 15, result: 'The processor calms down. The intruder’s access has not changed at all.', next: 'contain' },
        ],
      },
      contain: {
        title: 'Stop the harm', text: 'web-1 can carry the night’s traffic alone. web-2 can still read the orders database.',
        scene: { bad: ['w2'], ok: ['w1'], send: [['lb', 'w2', 'customers', 'plain'], ['w2', 'db', 'orders?', 'bad']] },
        choices: [
          { text: 'Take web-2 out of the load balancer and put it in a quarantine network', effect: [-5, 15, 10], minutes: 7, result: 'Customers notice nothing. web-2 is still running, but it can reach nobody except you.', next: 'creds', best: true },
          { text: 'Delete web-2. It is only a virtual machine', effect: [5, -40, 0], minutes: 3, result: 'The harm stops, and so does your chance to learn how they got in. web-1 has the same hole.', next: 'creds' },
          { text: 'Block that one address in the firewall', effect: [20, 0, 0], minutes: 5, result: 'The program switches to its second address a minute later.', next: 'creds' },
        ],
      },
      creds: {
        title: 'What could it see?', text: 'web-2 held a database password and a cloud key in its settings. There is no proof that either was read.',
        scene: { off: ['w2'], hot: ['db'], note: { w2: 'held two secrets' } },
        choices: [
          { text: 'Assume both were taken. Replace them and search the logs for their use', effect: [-5, 10, 10], minutes: 40, result: 'The cloud key was used at 03:31 from a foreign network to list your storage. It is now worthless.', next: 'cause', best: true },
          { text: 'Wait for proof, because changing them might break something', effect: [30, 0, -15], minutes: 120, result: 'The proof arrives with the cloud bill: forty new machines, mining coins.', next: 'cause' },
          { text: 'Change only the database password', effect: [15, 5, 0], minutes: 20, result: 'One door closed. The cloud key keeps working for somebody else.', next: 'cause' },
        ],
      },
      cause: {
        title: 'The way in', text: 'Before the first strange process, the log shows uploads of .php files disguised as pictures. web-1 runs the same upload code.',
        scene: { hot: ['w1'], off: ['w2'], note: { w1: 'same hole' } },
        choices: [
          { text: 'Switch uploads off, fix and test the code, then replace both servers', effect: [-10, 5, 15], minutes: 300, result: 'Customers cannot add photos for half a day. Nobody else gets in.', next: 'after', best: true },
          { text: 'Put a fresh web-2 into service with the same code', effect: [25, 0, -5], minutes: 20, result: 'It lasts until the following night.', next: 'after' },
          { text: 'Block files whose names end in .php', effect: [15, 0, 0], minutes: 15, result: 'The next upload is called photo.phtml.', next: 'after' },
        ],
      },
      after: {
        title: 'The morning after', text: 'Your manager wants to know what happened and whose fault it was.',
        scene: { ok: ['w1', 'db'], off: ['w2'] },
        choices: [
          { text: 'Hold a review without blame, with a timeline and an owner for each fix', effect: [-5, 10, 20], minutes: 90, result: 'The team agrees on three fixes and dates. A developer mentions a second upload form, and you are glad they felt able to.', next: null, best: true },
          { text: 'Name the developer who wrote the upload code', effect: [5, -10, -30], minutes: 15, result: 'The developer goes quiet, and so does everyone else who knows something.', next: null },
          { text: 'Report that it is fixed and move on', effect: [10, -5, -5], minutes: 5, result: 'Nobody finds out that there is a second upload form.', next: null },
        ],
      },
    },
    lessons: ['triage', 'persistence', 'vm-metadata', 'incident'],
  },
  {
    id: 'kind-invoice', title: 'The friendly invoice', level: 'Beginner', icon: 'mail', start: '14:05',
    blurb: 'A supplier you know asks for payment to a new bank account. The money may already be moving.', role: 'You help the finance team of a building company with anything technical.',
    nodes: { crook: [110, 110, 'bug', 'Someone'], box: [390, 110, 'mail', 'Omar’s mailbox'], omar: [390, 320, 'person', 'Omar, finance'], bank: [680, 320, 'coin', 'Bank'], sup: [680, 110, 'factory', 'Real supplier'] },
    links: [['crook', 'box'], ['box', 'omar'], ['omar', 'bank'], ['sup', 'box']],
    first: 'ask',
    stages: {
      ask: {
        title: 'Omar has a question', text: '“Our supplier changed banks. The mail is in our usual conversation, so it must be fine. Shall I pay the 48,000?”',
        scene: { hot: ['omar'], send: [['box', 'omar', 'new account', 'bad']] },
        choices: [
          { text: 'Ask him to call the supplier on the number from last year’s contract', effect: [0, 10, 15], minutes: 10, result: 'The supplier has not changed banks. They are as surprised as you are.', next: 'howin', best: true },
          { text: 'Reply to the mail and ask whether it is genuine', effect: [15, 0, 0], minutes: 20, result: '“Yes, quite genuine, and rather urgent,” says the person who wrote it.', next: 'paid' },
          { text: 'Check the spelling. It looks professional, so it is fine', effect: [25, 0, -10], minutes: 5, result: 'Crooks can spell. Omar makes the payment.', next: 'paid' },
        ],
      },
      paid: {
        title: 'The money has left', text: 'At 14:40 the real supplier calls about the unpaid invoice. The payment went out a few minutes ago.',
        scene: { bad: ['bank'], send: [['omar', 'bank', '48,000', 'bad']] },
        choices: [
          { text: 'Call the bank’s fraud line now and ask for a recall, then the police', effect: [-15, 10, 10], minutes: 10, result: 'The bank freezes most of it on the way. An hour later it would have been gone.', next: 'howin', best: true },
          { text: 'Write a careful report for the director first', effect: [20, 5, -5], minutes: 90, result: 'The report is excellent. The money has passed through three accounts by then.', next: 'howin' },
          { text: 'Ask the sender to return it', effect: [25, 0, -5], minutes: 30, result: 'There is no reply.', next: 'howin' },
        ],
      },
      howin: {
        title: 'Inside the conversation', text: 'The false mail sat in a real thread and quoted real prices. Somebody has been reading along.',
        scene: { bad: ['box'], send: [['crook', 'box', 'reading along', 'bad'], ['sup', 'box', 'real invoice', 'safe']] },
        choices: [
          { text: 'Check Omar’s mailbox for strange logins and forwarding rules', effect: [-5, 20, 5], minutes: 15, result: 'There is a rule that moves the supplier’s mail into a hidden folder, and a login from a country nobody visited.', next: 'evict', best: true },
          { text: 'Tell Omar to be more careful', effect: [15, 0, -20], minutes: 5, result: 'Omar feels awful. The intruder feels fine and keeps reading.', next: 'evict' },
          { text: 'Block the sender’s address', effect: [10, 0, 0], minutes: 5, result: 'It was sent from Omar’s own conversation partner, slightly misspelled. They have more spellings.', next: 'evict' },
        ],
      },
      evict: {
        title: 'Show them out', text: 'You now know that Omar’s account is shared with a stranger.',
        scene: { bad: ['box'], hot: ['omar'] },
        choices: [
          { text: 'Save the rule and login list, sign out all sessions, set a new password and a passkey, remove the rule', effect: [-10, 10, 10], minutes: 20, result: 'Ending the sessions matters: a new password alone can leave existing logins open.', next: 'tell', best: true },
          { text: 'Change the password', effect: [10, 0, 0], minutes: 5, result: 'The intruder’s phone stays signed in, and the hidden rule keeps working.', next: 'tell' },
          { text: 'Delete the account and make a new one', effect: [5, -30, -10], minutes: 60, result: 'The intruder is out. So are all traces of what they read.', next: 'tell' },
        ],
      },
      tell: {
        title: 'Who needs to know?', text: 'The intruder read six weeks of mail with other customers and suppliers.',
        scene: { ok: ['box'], hot: ['sup', 'omar'] },
        choices: [
          { text: 'Warn those contacts, thank Omar for asking, and require a call for every change of bank details', effect: [-10, 5, 25], minutes: 60, result: 'One customer replies: “We got the same mail this morning.” You have just saved them the money.', next: null, best: true },
          { text: 'Keep it internal, because it looks bad', effect: [20, 0, -30], minutes: 5, result: 'Two weeks later a customer pays the crook, and learns that you knew.', next: null },
          { text: 'Send everyone a long security policy', effect: [5, 0, -5], minutes: 120, result: 'It is thorough, and unread.', next: null },
        ],
      },
    },
    lessons: ['phishing', 'email-invoice', 'passkeys', 'email-sender'],
  },
];
