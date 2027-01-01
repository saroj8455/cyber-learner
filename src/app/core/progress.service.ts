import { Injectable, computed, signal } from '@angular/core';
import { Kind, Progress, answer, dueNow, empty, finish, merge, parse } from './progress';
import { load, save } from './storage';

/** Saved progress. Lives in this browser; AccountService also copies it to the server for signed-in readers. */
@Injectable({ providedIn: 'root' })
export class ProgressService {
  private readonly current = signal(this.restore());
  readonly state = this.current.asReadonly();
  /** Finished lessons, by id. */
  readonly done = computed<ReadonlySet<string>>(() => new Set(Object.keys(this.state().done).filter((k) => k.startsWith('lesson:')).map((k) => k.slice(7))));
  readonly due = computed(() => dueNow(this.state()));

  constructor() {
    // Another tab saved something. Take it over, or this tab would later write its older copy on top.
    addEventListener('storage', (e) => {
      if (e.key !== 'cl:progress' || !e.newValue) return;
      try {
        const theirs = parse(e.newValue), signedOut = !Object.keys(theirs.done).length && !Object.keys(theirs.reviews).length;
        this.current.set(signedOut ? theirs : merge(this.state(), theirs));
      } catch { /* not ours to read */ }
    });
  }

  has(kind: Kind, id: string): boolean { return !!this.state().done[`${kind}:${id}`]; }
  scoreOf(kind: Kind, id: string): number | undefined { return this.state().done[`${kind}:${id}`]?.score; }
  finish(kind: Kind, id: string, score?: number): void { this.replace(finish(this.state(), `${kind}:${id}`, score)); }
  complete(lessonId: string): void { this.finish('lesson', lessonId); }
  /** Keeps questions that were missed coming back. See core/progress.ts. */
  answered(lessonId: string, correct: boolean): void { this.replace(answer(this.state(), lessonId, correct)); }

  /** Remembers a quiz result out of 10 and returns the best one. */
  best(score: number): number {
    this.finish('quiz', 'best', score * 10);
    return this.scoreOf('quiz', 'best')! / 10;
  }

  add(other: Progress): void { this.replace(merge(this.state(), other)); }
  replace(p: Progress): void {
    if (p === this.state()) return;
    this.current.set(p);
    save('cl:progress', p);
  }

  private restore(): Progress {
    const saved = load<unknown>('cl:progress', null);
    if (saved) { try { return parse(JSON.stringify(saved)); } catch { return empty(); } }
    let p = empty(); // progress from before accounts existed
    for (const id of load<string[]>('cl:done', [])) p = finish(p, `lesson:${id}`);
    const best = load('cl:best', 0);
    return best ? finish(p, 'quiz:best', best * 10) : p;
  }
}
