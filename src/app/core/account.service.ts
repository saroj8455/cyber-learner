import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { Progress, empty, merge } from './progress';
import { ProgressService } from './progress.service';
import { load, save } from './storage';

export interface User { id: string; name: string; email: string; role: 'student' | 'teacher' }
export interface Demo { name: string; email: string; role: User['role']; password: string }
export interface Joined { id: string; name: string; teacher: string }
export interface Member { id: string; name: string; done: Record<string, number | null>; hard: string[]; last: string | null }
export interface Taught { id: string; name: string; code: string; members: Member[] }
interface Overview { user: User | null; progress: Progress; classes: Joined[] }

/** Talks to the API with fetch. The session is a cookie that page code cannot read. */
export async function api<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/${path}`, { method, ...(body !== undefined && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) });
  } catch { throw new Error('The server cannot be reached. Your progress is still saved in this browser.'); }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error ?? 'Accounts are not available right now. Your progress is still saved in this browser.');
  return data;
}
const stable = (p: Progress) => JSON.stringify([p.done, p.reviews].map((r) => Object.entries(r).sort(([a], [b]) => (a < b ? -1 : 1))));

@Injectable({ providedIn: 'root' })
export class AccountService {
  private readonly progress = inject(ProgressService);
  readonly user = signal<User | null>(null);
  readonly classes = signal<Joined[]>([]);
  /** False until we know whether someone is signed in. */
  readonly ready = signal(false);
  readonly available = signal(true);
  readonly sync = signal<'saved' | 'saving' | 'failed'>('saved');
  readonly teaches = computed(() => this.user()?.role === 'teacher');
  private synced = '';
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    effect(() => { // save to the account shortly after any change
      if (!this.user() || stable(this.progress.state()) === this.synced) return;
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.push().catch(() => undefined), 800);
    });
    addEventListener('online', () => this.user() && this.push().catch(() => undefined));
    this.start();
  }

  async signIn(email: string, password: string): Promise<void> { this.enter(await api<Overview>('POST', 'login', { email, password })); }
  async register(name: string, email: string, password: string, role: User['role']): Promise<void> { this.enter(await api<Overview>('POST', 'register', { name, email, password, role })); }

  /** Leaves nothing behind for the next person at this computer. */
  async signOut(): Promise<void> {
    await this.push(); // throws when the server is away, so nothing unsaved is lost
    await api('POST', 'logout');
    this.leave();
    this.progress.replace(empty());
  }
  async deleteAccount(password: string): Promise<void> { await api('POST', 'delete-account', { password }); this.leave(); }
  changePassword(password: string, next: string): Promise<unknown> { return api('POST', 'password', { password, next }); }

  async join(code: string): Promise<void> { this.classes.set(await api('POST', 'classes/join', { code })); }
  async leaveClass(id: string): Promise<void> { this.classes.set(await api('DELETE', `classes/${id}/membership`)); }

  private async start(): Promise<void> {
    try {
      const me = await api<Overview>('GET', 'me');
      if (me.user) this.enter(me);
    } catch { this.available.set(false); }
    this.ready.set(true);
  }

  private enter(o: Overview): void {
    const owner = load<string | null>('cl:owner', null);
    if (owner && owner !== o.user!.id) this.progress.replace(empty()); // left by someone else whose session ran out
    save('cl:owner', o.user!.id);
    this.synced = stable(o.progress);
    this.progress.add(o.progress);
    this.classes.set(o.classes);
    this.available.set(true);
    this.user.set(o.user);
  }
  private leave(): void { clearTimeout(this.timer); save('cl:owner', null); this.user.set(null); this.classes.set([]); this.synced = ''; }

  private async push(): Promise<void> {
    clearTimeout(this.timer);
    const user = this.user(), mine = this.progress.state();
    if (!user || stable(mine) === this.synced) return;
    this.sync.set('saving');
    try {
      const all = await api<Progress>('PUT', 'progress', mine);
      if (this.user() !== user) return;
      const now = merge(this.progress.state(), all), changedMeanwhile = this.progress.state() !== mine;
      if (!changedMeanwhile) this.synced = stable(now);
      if (stable(now) !== stable(this.progress.state())) this.progress.replace(now);
      this.sync.set('saved');
    } catch (e) { this.sync.set('failed'); throw e; }
  }
}
