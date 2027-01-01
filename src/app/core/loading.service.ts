import { Injectable, computed, signal } from '@angular/core';

/** One call to the server that the reader is waiting for. */
export interface Job { label: string; background: boolean; started: number; attempt: number; of: number }
export type Stage = 'normal' | 'retrying' | 'slow' | 'verySlow';

const SHOW_AFTER = 150;   // quick answers never flash the screen
const KEEP_FOR = 450;     // once visible, stay long enough to be read
const SLOW = 4000, VERY_SLOW = 10000;

/**
 * Drives the loader that covers the page (shared/global-loader.component.ts).
 * The page is blocked as soon as the reader starts something. A background save blocks only if it is slow
 * enough to be shown, so that it never swallows a key press.
 */
@Injectable({ providedIn: 'root' })
export class LoadingService {
  private readonly jobs = signal<Job[]>([]);
  private readonly now = signal(0);
  readonly visible = signal(false);
  /** While true, the page takes no clicks, keys or navigation. */
  readonly blocking = computed(() => this.visible() || this.jobs().some((j) => !j.background));
  /** The call that has been waiting longest decides what is said. */
  readonly job = computed<Job | undefined>(() => this.jobs()[0] ?? this.last());
  private readonly last = signal<Job | undefined>(undefined); // keeps the words steady while the loader fades
  readonly stage = computed<Stage>(() => {
    const j = this.job(), waited = j ? this.now() - j.started : 0;
    return !j ? 'normal' : j.attempt > 1 ? 'retrying' : waited >= VERY_SLOW ? 'verySlow' : waited >= SLOW ? 'slow' : 'normal';
  });

  private shownAt = 0;
  private showTimer?: ReturnType<typeof setTimeout>;
  private hideTimer?: ReturnType<typeof setTimeout>;
  private clock?: ReturnType<typeof setInterval>;
  private waiting: (() => void)[] = [];

  begin(label: string, background: boolean): Job {
    const job: Job = { label, background, started: performance.now(), attempt: 1, of: 1 };
    this.jobs.update((all) => [...all, job]);
    clearTimeout(this.hideTimer);
    if (!this.clock) {
      this.now.set(performance.now());
      this.clock = setInterval(() => this.now.set(performance.now()), 500);
      if (!this.visible()) this.showTimer = setTimeout(() => { this.shownAt = performance.now(); this.visible.set(true); }, SHOW_AFTER);
    }
    return job;
  }

  /** Say that a call is being tried again. Returns the job to use from now on. */
  retry(job: Job, attempt: number, of: number): Job {
    const next = { ...job, attempt, of };
    this.jobs.update((all) => all.map((j) => (j === job ? next : j)));
    return next;
  }

  end(job: Job): void {
    this.last.set(job);
    this.jobs.update((all) => all.filter((j) => j !== job));
    if (this.jobs().length) return;
    clearTimeout(this.showTimer); clearInterval(this.clock); this.clock = undefined;
    if (this.visible()) this.hideTimer = setTimeout(() => this.settle(), Math.max(0, KEEP_FOR - (performance.now() - this.shownAt)));
    else this.settle();
  }

  /** Resolves when the page is free again. Route changes wait for this. */
  idle(): Promise<true> { return new Promise((r) => (this.blocking() ? this.waiting.push(() => r(true)) : r(true))); }

  private settle(): void { this.visible.set(false); this.waiting.splice(0).forEach((go) => go()); }
}
