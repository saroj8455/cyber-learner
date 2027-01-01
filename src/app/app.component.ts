import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatToolbarModule } from '@angular/material/toolbar';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { AccountService } from './core/account.service';
import { ApiError } from './core/problems';
import { LoadingService } from './core/loading.service';
import { ProgressService } from './core/progress.service';
import { ThemeService } from './core/theme.service';
import { GlobalLoaderComponent } from './shared/global-loader.component';
import { IconComponent } from './shared/icon.component';

const PARENT: Record<string, string> = { lesson: '', mission: 'practice', simulator: 'practice', labs: 'practice', quiz: 'practice', review: 'practice', certificate: 'paths' };

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, MatButtonModule, MatMenuModule, MatSnackBarModule, MatToolbarModule, GlobalLoaderComponent, IconComponent],
  template: `
    <mat-toolbar class="top" role="banner"><div class="container-xl px-3 px-lg-4 d-flex flex-wrap align-items-center">
      <a class="brand d-flex align-items-center gap-2 me-4" routerLink="/"><img src="favicon.svg" alt="" width="32" height="32">Cyber Learner</a>
      <nav class="d-flex flex-grow-1 order-3 order-md-0" aria-label="Main">
        @for (p of pages(); track p.path) {
          <a mat-button [routerLink]="'/' + p.path" [attr.aria-current]="page() === p.path ? 'page' : null"><app-icon [name]="p.icon" />{{ p.label }}@if (p.path === 'practice' && progress.due().length) { <span class="count-pill" [attr.aria-label]="progress.due().length + ' to review'">{{ progress.due().length }}</span> }</a>
        }
      </nav>
      @if (account.user(); as u) {
        <button mat-button class="me-link ms-auto" [matMenuTriggerFor]="me"><i class="initials" aria-hidden="true">{{ initials() }}</i><span>{{ u.name }}</span><app-icon name="down" /></button>
        <mat-menu #me="matMenu" xPosition="before" class="me-menu">
          <div class="who"><b>{{ u.name }}</b><small>{{ u.email }}</small><small>{{ u.role === 'teacher' ? 'Teacher' : 'Student' }}</small></div>
          <a mat-menu-item routerLink="/account"><app-icon name="person" />My account</a>
          <button mat-menu-item class="danger" id="menu-sign-out" (click)="signOut()"><app-icon name="logout" />Sign out</button>
        </mat-menu>
      } @else {
        <a mat-button class="me-link ms-auto" routerLink="/account" [attr.aria-current]="page() === 'account' ? 'page' : null"><app-icon name="login" /><span>Sign in</span></a>
      }
      <button mat-icon-button id="theme" [attr.aria-label]="theme.dark() ? 'Use light theme' : 'Use dark theme'" (click)="theme.toggle()"><app-icon [name]="theme.dark() ? 'sun' : 'moon'" /></button>
    </div></mat-toolbar>
    <main #main tabindex="-1" [attr.data-url]="url()" [attr.aria-busy]="loading.blocking()"><router-outlet /></main>
    <app-global-loader />
  `,
})
export class AppComponent {
  readonly loading = inject(LoadingService);
  readonly theme = inject(ThemeService);
  readonly account = inject(AccountService);
  readonly progress = inject(ProgressService);
  readonly pages = computed(() => [
    { path: '', label: 'Line map', icon: 'map' }, { path: 'paths', label: 'Paths', icon: 'route' },
    { path: 'practice', label: 'Practice', icon: 'practice' }, { path: 'defend', label: 'Defend', icon: 'shield' }, { path: 'incidents', label: 'History', icon: 'history' },
    ...(this.account.teaches() ? [{ path: 'class', label: 'Classes', icon: 'class' }] : []),
  ]);
  readonly initials = computed(() => (this.account.user()?.name ?? '').split(/\s+/).filter(Boolean).map((w) => [...w][0]).slice(0, 2).join('').toUpperCase());
  private readonly router = inject(Router);
  private readonly snack = inject(MatSnackBar);
  readonly url = signal('');
  /** The menu entry to highlight. */
  readonly page = computed(() => { const p = this.url().split('/')[1] ?? ''; return PARENT[p] ?? p; });
  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');

  async signOut(): Promise<void> {
    try { await this.account.signOut(); } catch (e) { if (e instanceof ApiError) return; throw e; } // the reader has already been told
    this.router.navigate(['/account']);
    this.snack.open('You are signed out. Your progress is saved in your account.', undefined, { duration: 4000 });
  }

  constructor() {
    const place = (url: string) => url.split('/').slice(0, 3).join('/'); // a step inside a lesson is the same place
    this.router.events.pipe(takeUntilDestroyed()).subscribe((e) => {
      if (!(e instanceof NavigationEnd)) return;
      const before = this.url();
      this.url.set(e.urlAfterRedirects);
      if (before && place(before) !== place(e.urlAfterRedirects)) {
        scrollTo(0, 0);
        this.main().nativeElement.focus({ preventScroll: true });
      }
    });
  }
}
