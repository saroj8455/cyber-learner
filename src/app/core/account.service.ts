import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { ApiService } from './api.service';
import { Progress, empty, merge } from './progress';
import { ProgressService } from './progress.service';
import { load, save } from './storage';

export interface User { id: string; name: string; email: string; role: 'student' | 'teacher' }
export interface Demo { name: string; email: string; role: User['role']; password: string }
export interface Joined { id: string; name: string; teacher: string }
export interface Member { id: string; name: string; done: Record<string, number | null>; hard: string[]; last: string | null }
export interface Taught { id: string; name: string; code: string; members: Member[] }
interface Overview { user: User | null; progress: Progress; classes: Joined[] }

const stable = (p: Progress) => JSON.stringify([p.done, p.reviews].map((r) => Object.entries(r).sort(([a], [b]) => (a < b ? -1 : 1))));

@Injectable({ providedIn: 'root' })
export class AccountService {
  private readonly progress = inject(ProgressService);
  private readonly api = inject(ApiService);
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
    effect(() => { // the session ended on the server: keep the progress and its owner, so the same person can carry on
      if (this.api.expired()) { clearTimeout(this.timer); this.user.set(null); this.classes.set([]); this.synced = ''; }
    }, { allowSignalWrites: true });
    addEventListener('online', () => this.user() && this.push().catch(() => undefined));
    this.start();
  }

  async signIn(email: string, password: string): Promise<void> { this.enter(await this.api.call<Overview>('POST', 'login', { label: 'Signing you in', body: { email, password }, repeatable: true })); }
  async register(name: string, email: string, password: string, role: User['role']): Promise<void> { this.enter(await this.api.call<Overview>('POST', 'register', { label: 'Creating your account', body: { name, email, password, role } })); }

  /** Leaves nothing behind for the next person at this computer. */
  async signOut(): Promise<void> {
    await this.push(true); // throws when the server is away, so nothing unsaved is lost
    await this.api.call('POST', 'logout', { label: 'Signing you out', repeatable: true });
    this.leave();
    this.progress.replace(empty());
  }
  async deleteAccount(password: string): Promise<void> { await this.api.call('POST', 'delete-account', { label: 'Deleting your account', body: { password } }); this.leave(); }
  changePassword(password: string, next: string): Promise<unknown> { return this.api.call('POST', 'password', { label: 'Changing your password', body: { password, next } }); }

  async join(code: string): Promise<void> { this.classes.set(await this.api.call<Joined[]>('POST', 'classes/join', { label: 'Joining the class', body: { code }, repeatable: true })); }
  async leaveClass(id: string): Promise<void> { this.classes.set(await this.api.call<Joined[]>('DELETE', `classes/${id}/membership`, { label: 'Leaving the class', repeatable: true })); }

  private async start(): Promise<void> {
    try {
      const me = await this.api.call<Overview>('GET', 'me', { label: 'Opening Cyber Learner', tip: 'You can carry on without an account. Your progress is kept in this browser.' });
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

  /** `asked`: the reader is waiting for it, as when signing out. */
  private async push(asked = false): Promise<void> {
    clearTimeout(this.timer);
    const user = this.user(), mine = this.progress.state();
    if (!user || stable(mine) === this.synced) return;
    const troubled = this.sync() === 'failed';
    this.sync.set('saving');
    try {
      const all = await this.api.call<Progress>('PUT', 'progress', {
        label: 'Saving your progress', body: mine, background: !asked, silent: troubled && !asked, // say it once, not after every step
        tip: 'Your progress is safe in this browser. We will try again with your next step.',
      });
      if (this.user() !== user) return;
      const now = merge(this.progress.state(), all), changedMeanwhile = this.progress.state() !== mine;
      if (!changedMeanwhile) this.synced = stable(now);
      if (stable(now) !== stable(this.progress.state())) this.progress.replace(now);
      this.sync.set('saved');
    } catch (e) { this.sync.set('failed'); throw e; }
  }
}
