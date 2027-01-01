import { Injectable, signal } from '@angular/core';
import { load, save } from './storage';

@Injectable({ providedIn: 'root' })
export class ProgressService {
  private readonly finished = signal<ReadonlySet<string>>(new Set(load<string[]>('cl:done', [])));
  readonly done = this.finished.asReadonly();

  complete(lessonId: string): void {
    this.finished.update((s) => new Set(s).add(lessonId));
    save('cl:done', [...this.finished()]);
  }

  /** Remembers the score if it is a record, and returns the best one. */
  best(score: number): number {
    const best = Math.max(score, load('cl:best', 0));
    save('cl:best', best);
    return best;
  }
}
