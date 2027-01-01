import { Injectable, inject, signal } from '@angular/core';
import { LoadingService } from './loading.service';
import { ApiError, explain, kindOf, passing } from './problems';
import { ProblemService } from './problem.service';

export interface Call {
  /** Shown in the loader: what is happening, from the reader's point of view. */
  label: string;
  body?: unknown;
  /** Safe to send twice? GET and PUT are. Only then is a failed call repeated. */
  repeatable?: boolean;
  /** Started by the app, not by the reader: blocks the page only when it is slow. */
  background?: boolean;
  /** Fail without a dialog. */
  silent?: boolean;
  /** Give up after this many milliseconds. For extras the page can do without. */
  patience?: number;
  /** Replaces the tip in the dialog. */
  tip?: string;
}

const TRIES = 3;
const PATIENCE = 15000; // for one attempt
const LIMIT = 30000;    // no new attempt after this, so the page is never blocked for long

/** The only way to the server. Shows the loader, repeats what may be repeated, and explains what failed. */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly loading = inject(LoadingService);
  private readonly problems = inject(ProblemService);
  /** Goes up when the server no longer knows our session. */
  readonly expired = signal(0);

  /** Resolves with the answer, or rejects with an ApiError the reader has already been told about. */
  async call<T>(method: string, path: string, c: Call): Promise<T> {
    const repeatable = c.repeatable ?? (method === 'GET' || method === 'PUT');
    for (;;) {
      try { return await this.persist<T>(method, path, c, repeatable); } catch (e) {
        const error = e as ApiError;
        if (error.kind === 'expired') this.expired.update((n) => n + 1);
        if (c.silent) throw error;
        const p = explain(error, repeatable);
        const again = await this.problems.show({ ...p, ...(c.tip && passing(error.kind) && { tip: c.tip }) });
        if (error.kind === 'expired' && again) this.problems.goToSignIn();
        if (error.kind === 'expired' || !again) throw error;
      }
    }
  }

  private async persist<T>(method: string, path: string, c: Call, repeatable: boolean): Promise<T> {
    let job = this.loading.begin(c.label, !!c.background);
    try {
      for (let attempt = 1; ; attempt++) {
        try { return await this.once<T>(method, path, c.body, c.patience ?? PATIENCE); } catch (e) {
          const late = performance.now() - job.started > LIMIT;
          if (!repeatable || !passing((e as ApiError).kind) || attempt === TRIES || late) throw e;
          job = this.loading.retry(job, attempt + 1, TRIES);
          await new Promise((r) => setTimeout(r, attempt * 1000));
        }
      }
    } finally { this.loading.end(job); }
  }

  private async once<T>(method: string, path: string, body: unknown, patience: number): Promise<T> {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), patience);
    try {
      const res = await fetch(`/api/${path}`, { method, signal: stop.signal, ...(body !== undefined && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) });
      const data = await res.json().catch((e) => { if (stop.signal.aborted) throw e; return null; });
      if (!res.ok) throw new ApiError(kindOf(res.status, path), data?.error, res.status);
      if (data === null) throw new ApiError('server', '', res.status);
      return data as T;
    } catch (e) {
      if (e instanceof ApiError) throw e;
      throw new ApiError(stop.signal.aborted ? 'timeout' : navigator.onLine ? 'unreachable' : 'offline');
    } finally { clearTimeout(timer); }
  }
}
