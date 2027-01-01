import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { Router, RouterLink } from '@angular/router';
import { AccountService, Demo, User } from '../core/account.service';
import { ApiService } from '../core/api.service';
import { ProblemService } from '../core/problem.service';
import { ApiError } from '../core/problems';
import { parse } from '../core/progress';
import { ProgressService } from '../core/progress.service';
import { IconComponent } from '../shared/icon.component';
import { PageHeadComponent } from '../shared/page-head.component';

@Component({
  selector: 'app-account',
  standalone: true,
  imports: [FormsModule, RouterLink, MatButtonModule, MatButtonToggleModule, MatChipsModule, MatFormFieldModule, MatInputModule, MatSnackBarModule, IconComponent, PageHeadComponent],
  template: `
    <app-page-head icon="person" [heading]="account.user()?.name ?? 'Your account'" [lead]="lead()" />
    <div class="container-xl px-3 px-lg-4 py-4"><div class="row g-4">
      @if (account.user(); as u) {
        <section class="col-lg-6"><div class="panel h-100">
          <h2>Signed in as {{ u.name }}</h2>
          <p>{{ u.email }}, {{ u.role }}</p>
          <p class="sync" [class.trouble]="account.sync() === 'failed'"><app-icon [name]="account.sync() === 'failed' ? 'alert' : 'cloud'" /> {{ syncText() }}</p>
          <div class="d-flex flex-wrap gap-2">
            @if (account.teaches()) { <a mat-flat-button color="primary" routerLink="/class"><app-icon name="class" />Open my classes</a> }
            <button mat-stroked-button id="sign-out" class="danger" [disabled]="busy()" (click)="run(signOut)"><app-icon name="logout" />Sign out</button>
          </div>
          <p class="small mt-3 mb-0">Signing out saves your progress first, then clears it from this browser.</p>
        </div></section>
        <section class="col-lg-6"><div class="panel h-100">
          <h2>Classes you are in</h2>
          @for (c of account.classes(); track c.id) {
            <p class="d-flex align-items-center gap-2"><app-icon name="users" /><span class="flex-grow-1"><b>{{ c.name }}</b>, {{ c.teacher }}</span><button mat-button [attr.aria-label]="'Leave ' + c.name" (click)="leave(c.id)">Leave</button></p>
          } @empty { <p>None yet. Ask your teacher for a code.</p> }
          <form class="d-flex flex-wrap align-items-center gap-2" (ngSubmit)="run(join)">
            <mat-form-field class="code-field" appearance="outline" subscriptSizing="dynamic"><mat-label>Class code</mat-label><input matInput name="code" maxlength="8" autocomplete="off" [(ngModel)]="code"></mat-form-field>
            <button mat-stroked-button type="submit" [disabled]="busy() || code().trim().length !== 8"><app-icon name="plus" />Join</button>
          </form>
          <p class="small mt-3 mb-0">Your teacher sees your name, what you have finished, your scores and the questions you miss. Not your email address.</p>
        </div></section>
      } @else {
        <section class="col-lg-6"><div class="panel h-100">
          <mat-button-toggle-group class="mb-4" aria-label="Sign in or create an account" hideSingleSelectionIndicator [value]="mode()" (change)="mode.set($event.value)">
            <mat-button-toggle value="in">Sign in</mat-button-toggle><mat-button-toggle value="new">Create account</mat-button-toggle>
          </mat-button-toggle-group>
          @if (mode() === 'in' && demo().length) {
            <div class="demo mb-4">
              <p class="mb-2" id="demo-label">Try a demo account</p>
              <mat-chip-listbox aria-labelledby="demo-label" hideSingleSelectionIndicator [value]="email()" (change)="fill($event.value)">
                @for (d of demo(); track d.email) { <mat-chip-option [value]="d.email"><app-icon matChipAvatar [name]="d.role === 'teacher' ? 'class' : 'person'" />{{ d.name }}</mat-chip-option> }
              </mat-chip-listbox>
            </div>
          }
          <form class="d-grid gap-3" (ngSubmit)="run(enter)">
            @if (mode() === 'new') {
              <mat-form-field appearance="outline" subscriptSizing="dynamic"><mat-label>Name</mat-label><input matInput name="name" maxlength="60" autocomplete="name" required [(ngModel)]="name"></mat-form-field>
            }
            <mat-form-field appearance="outline" subscriptSizing="dynamic"><mat-label>Email</mat-label><input matInput id="email" name="email" type="email" autocomplete="email" required [(ngModel)]="email"></mat-form-field>
            <mat-form-field appearance="outline" subscriptSizing="dynamic"><mat-label>Password</mat-label><input matInput id="password" name="password" type="password" required [autocomplete]="mode() === 'new' ? 'new-password' : 'current-password'" [(ngModel)]="password">
              @if (mode() === 'new') { <mat-hint>At least 10 characters. Three or four random words work well.</mat-hint> }</mat-form-field>
            @if (mode() === 'new') {
              <div><p class="mb-2">I want to</p><mat-button-toggle-group aria-label="I want to" hideSingleSelectionIndicator [value]="role()" (change)="role.set($event.value)">
                <mat-button-toggle value="student">Learn</mat-button-toggle><mat-button-toggle value="teacher">Learn and teach a class</mat-button-toggle></mat-button-toggle-group></div>
            }
            <div><button mat-flat-button color="primary" type="submit" id="enter" [disabled]="busy()"><app-icon name="login" />{{ mode() === 'new' ? 'Create account' : 'Sign in' }}</button></div>
          </form>
        </div></section>
        <section class="col-lg-6"><div class="panel h-100">
          <h2>You do not need an account</h2>
          <p>Everything works without one, and your progress stays in this browser. An account adds three things:</p>
          <ul class="ticks"><li><app-icon name="laptop" />The same progress on every device</li><li><app-icon name="users" />Classes, for teachers and students</li><li><app-icon name="medal" />Your name on certificates</li></ul>
          <p class="mb-0">What you have done so far is added to your account when you sign in.</p>
        </div></section>
      }

      <section class="col-lg-6"><div class="panel h-100">
        <h2>Back up your progress</h2>
        <p>Save it as a file, and load that file on another computer. Loading adds to what is there and never removes anything.</p>
        <div class="d-flex flex-wrap gap-2">
          <button mat-stroked-button id="export" (click)="download()"><app-icon name="save" />Save to a file</button>
          <button mat-stroked-button (click)="file.click()"><app-icon name="upload" />Load a file</button>
          <input #file id="import" type="file" accept="application/json,.json" hidden (change)="restore(file)">
        </div>
      </div></section>
      @if (account.user()) {
        <section class="col-lg-6"><div class="panel h-100">
          <h2>Password and account</h2>
          <form class="d-grid gap-3" (ngSubmit)="run(change)">
            <mat-form-field appearance="outline" subscriptSizing="dynamic"><mat-label>Current password</mat-label><input matInput name="current" type="password" autocomplete="current-password" [(ngModel)]="password"></mat-form-field>
            <mat-form-field appearance="outline" subscriptSizing="dynamic"><mat-label>New password</mat-label><input matInput name="next" type="password" autocomplete="new-password" [(ngModel)]="next"><mat-hint>At least 10 characters. Signs out your other devices.</mat-hint></mat-form-field>
            <div class="d-flex flex-wrap gap-2"><button mat-stroked-button type="submit" [disabled]="busy() || !password() || next().length < 10"><app-icon name="key" />Change password</button>
              <button mat-button type="button" class="danger" [disabled]="busy() || !password()" (click)="sure() ? run(remove) : sure.set(true)"><app-icon name="trash" />{{ sure() ? 'Yes, delete it for good' : 'Delete account' }}</button></div>
          </form>
        </div></section>
      }
    </div></div>
  `,
})
export class AccountComponent {
  readonly account = inject(AccountService);
  private readonly progress = inject(ProgressService);
  private readonly router = inject(Router);
  private readonly snack = inject(MatSnackBar);
  readonly mode = signal<'in' | 'new'>('in');
  readonly name = signal('');
  readonly email = signal('');
  readonly password = signal('');
  readonly next = signal('');
  readonly code = signal('');
  readonly role = signal<User['role']>('student');
  readonly busy = signal(false);
  readonly sure = signal(false);
  private readonly problems = inject(ProblemService);
  readonly lead = computed(() => (this.account.user() ? 'Your progress follows you to every device.' : this.account.available() ? 'Sign in to keep your progress on every device.' : 'Accounts are not available right now. Everything else works.'));
  readonly syncText = computed(() => ({ saved: 'All progress is saved', saving: 'Saving', failed: 'Could not save just now. It will be tried again with your next step' })[this.account.sync()]);

  /** Offered by the server only while demo accounts are switched on. */
  readonly demo = signal<Demo[]>([]);
  constructor() {
    if (!this.account.user()) inject(ApiService).call<Demo[]>('GET', 'demo', { label: 'Opening your account', silent: true, repeatable: false, patience: 4000 }).then((d) => this.demo.set(d), () => undefined);
  }

  fill(email?: string): void {
    const d = this.demo().find((x) => x.email === email);
    this.email.set(d?.email ?? ''); this.password.set(d?.password ?? '');
  }

  async run(job: () => Promise<string | void>): Promise<void> {
    this.busy.set(true);
    try { const said = await job(); if (said) this.snack.open(said, undefined, { duration: 3000 }); } catch (e) { if (!(e instanceof ApiError)) throw e; /* the reader has already been told */ }
    finally { this.busy.set(false); }
  }
  readonly enter = async () => {
    if (this.mode() === 'new') {
      const wrong = !this.name().trim() ? 'Please enter your name.' : !/^\S+@\S+\.\S+$/.test(this.email().trim()) ? 'Please enter a full email address, such as name@example.com.' : this.password().length < 10 ? 'Please use at least 10 characters for the password.' : '';
      if (wrong) return void this.problems.tell('input', wrong);
      await this.account.register(this.name(), this.email().trim(), this.password(), this.role());
    } else {
      if (!this.email().trim() || !this.password()) return void this.problems.tell('input', 'Please enter your email and your password.');
      await this.account.signIn(this.email().trim(), this.password());
    }
    this.password.set('');
    this.router.navigate([this.account.teaches() ? '/class' : '/paths']);
  };
  readonly signOut = async () => { await this.account.signOut(); return 'You are signed out. Your progress is saved in your account.'; };
  readonly join = async () => { await this.account.join(this.code().trim()); this.code.set(''); return 'You are in'; };
  readonly change = async () => { await this.account.changePassword(this.password(), this.next()); this.password.set(''); this.next.set(''); return 'Password changed'; };
  readonly remove = async () => { await this.account.deleteAccount(this.password()); this.password.set(''); this.sure.set(false); return 'Account deleted. Your progress is still in this browser'; };
  leave(id: string): void { this.run(() => this.account.leaveClass(id)); }

  download(): void {
    const url = URL.createObjectURL(new Blob([JSON.stringify(this.progress.state(), null, 1)], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `cyber-learner-${new Date().toISOString().slice(0, 10)}.json` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  restore(input: HTMLInputElement): void {
    const file = input.files?.[0];
    if (!file) return;
    this.run(async () => {
      try { if (file.size > 500_000) throw new Error(); this.progress.add(parse(await file.text())); } catch { return void this.problems.tell('file'); } finally { input.value = ''; }
      return 'Progress loaded';
    });
  }
}
