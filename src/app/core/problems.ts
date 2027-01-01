// Everything that can go wrong, in words a reader can act on. No Angular here: tests check every case.

export type Trouble = 'offline' | 'timeout' | 'unreachable' | 'server' | 'input' | 'credentials' | 'expired' | 'forbidden' | 'missing' | 'conflict' | 'busy' | 'file' | 'page' | 'unexpected';

/** A failed call to the server. `message` is what the server said, when it said something useful. */
export class ApiError extends Error {
  constructor(readonly kind: Trouble, message = '', readonly status = 0) { super(message); }
}

export interface Problem {
  icon: string;
  title: string;
  text: string;
  /** What the reader can do about it. */
  tip?: string;
  /** Label of the second button. Without it the dialog has one button: OK. */
  action?: string;
  code?: string;
}

/** Problems that often pass by themselves, so trying again makes sense. */
export const passing = (kind: Trouble) => kind === 'timeout' || kind === 'unreachable';

export function kindOf(status: number, path: string): Trouble {
  if (status === 401) return path === 'login' ? 'credentials' : 'expired';
  if (status === 502 || status === 503 || status === 504) return 'unreachable';
  const known: Record<number, Trouble> = { 400: 'input', 403: 'forbidden', 404: 'missing', 409: 'conflict', 413: 'input', 415: 'input', 429: 'busy' };
  return known[status] ?? 'server';
}

const words: Record<Trouble, Omit<Problem, 'code'>> = {
  offline: { icon: 'offline', title: 'You are offline', text: 'Your device has no internet connection right now.', tip: 'Check your Wi-Fi or cable. Lessons you have open still work, and your progress is kept in this browser.' },
  timeout: { icon: 'hourglass', title: 'This took too long', text: 'The server did not answer in time. It may be busy, or your connection may be slow.', tip: 'Wait a moment, then try again.' },
  unreachable: { icon: 'unplugged', title: 'We cannot reach the server', text: 'Accounts and classes are not available at the moment.', tip: 'Lessons and practice still work, and your progress is kept in this browser.' },
  server: { icon: 'crash', title: 'Something went wrong on our side', text: 'The server ran into a problem. You did nothing wrong.', tip: 'Try again in a minute.' },
  input: { icon: 'form', title: 'Please check what you entered', text: 'Something in the form is missing or not in the right format.' },
  credentials: { icon: 'key', title: 'That did not match', text: 'The email or the password is not right.', tip: 'Check for a typo, and whether Caps Lock is on.' },
  expired: { icon: 'login', title: 'Please sign in again', text: 'Your session has ended. That happens after two weeks, or after a password change.', tip: 'Your progress is kept in this browser and will be added when you sign in.', action: 'Sign in' },
  forbidden: { icon: 'ban', title: 'That is not allowed', text: 'Your account cannot do this.' },
  missing: { icon: 'lost', title: 'We could not find that', text: 'It may have been removed in the meantime.' },
  conflict: { icon: 'person', title: 'This already exists', text: 'Somebody has already used this.' },
  busy: { icon: 'hourglass', title: 'Too many tries', text: 'To keep accounts safe, we limit how often this can be done.', tip: 'Wait a minute, then try again.' },
  file: { icon: 'doc', title: 'That file did not work', text: 'It is not a Cyber Learner backup, so nothing was changed.', tip: 'Choose a file that was made with “Save to a file”. Its name ends in .json.' },
  page: { icon: 'unplugged', title: 'This page could not be loaded', text: 'The connection dropped, or the site has just been updated.', tip: 'Loading the page again usually solves it. Your progress is safe.', action: 'Load again' },
  unexpected: { icon: 'alert', title: 'Something unexpected happened', text: 'A part of this page stopped working.', tip: 'Your progress is safe. If things look wrong, load the page again.', action: 'Load again' },
};

/** `repeatable`: is it safe to send the same request twice? */
export function explain(e: ApiError, repeatable: boolean): Problem {
  const w = words[e.kind], code = e.status ? `Error ${e.status}` : undefined;
  const text = ['input', 'forbidden', 'missing', 'conflict'].includes(e.kind) && e.message ? e.message : w.text;
  if (e.kind === 'offline') return { ...w, action: 'Try again' }; // nothing was sent
  if (passing(e.kind) || e.kind === 'server') {
    return repeatable ? { ...w, action: 'Try again', code } : { ...w, tip: 'Your request may still have gone through. Look whether it did before you send it again.', code };
  }
  return { ...w, text, code: undefined };
}
