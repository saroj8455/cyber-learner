import { ErrorHandler, Injectable, Injector, NgZone, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ProblemDialogComponent } from '../shared/problem-dialog.component';
import { ApiError, Problem, Trouble, explain } from './problems';

/** Tells the reader what went wrong, one dialog at a time. */
@Injectable({ providedIn: 'root' })
export class ProblemService {
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  private last: Promise<unknown> = Promise.resolve();
  private readonly open = new Map<string, Promise<boolean>>();

  /** True when the reader chose the action, such as "Try again". The same problem is never shown twice at once. */
  show(problem: Problem): Promise<boolean> {
    const same = this.open.get(problem.title);
    if (same) return same;
    const answer = this.last.then(() => firstValueFrom(this.dialog.open<ProblemDialogComponent, Problem, boolean>(ProblemDialogComponent, {
      data: problem, role: 'alertdialog', width: '460px', maxWidth: '92vw', autoFocus: '.first', ariaLabelledBy: 'problem-title', ariaDescribedBy: 'problem-text',
    }).afterClosed())).then((v) => !!v).finally(() => this.open.delete(problem.title));
    this.open.set(problem.title, answer);
    this.last = answer.catch(() => undefined);
    return answer;
  }
  tell(kind: Trouble, message = ''): Promise<boolean> { return this.show(explain(new ApiError(kind, message), false)); }
  goToSignIn(): void { this.router.navigate(['/account']); }
}

/** Last resort for mistakes in our own code, and for pages that fail to download. */
@Injectable()
export class AppErrorHandler implements ErrorHandler {
  private readonly zone = inject(NgZone);
  private readonly injector = inject(Injector); // looked up when needed: the router and dialogs are not ready this early

  handleError(error: unknown): void {
    const e = (error as { rejection?: unknown })?.rejection ?? error;
    if (e instanceof ApiError) return; // already explained
    console.error(e);
    const download = /dynamically imported module|importing a module script|loading chunk/i.test(String((e as Error)?.message));
    this.zone.run(() => this.injector.get(ProblemService).tell(download ? 'page' : 'unexpected').then((again) => { if (again) location.reload(); }));
  }
}
