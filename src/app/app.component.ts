import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatToolbarModule } from '@angular/material/toolbar';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { AccountService } from './core/account.service';
import { ProgressService } from './core/progress.service';
import { ThemeService } from './core/theme.service';
import { IconComponent } from './shared/icon.component';

const PARENT: Record<string, string> = { lesson: '', mission: 'practice', simulator: 'practice', labs: 'practice', quiz: 'practice', review: 'practice', certificate: 'paths' };

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, MatButtonModule, MatToolbarModule, IconComponent],
  template: `
    <mat-toolbar class="top" role="banner"><div class="container-xl px-3 px-lg-4 d-flex flex-wrap align-items-center">
      <a class="brand d-flex align-items-center gap-2 me-4" routerLink="/"><img src="favicon.svg" alt="" width="32" height="32">Cyber Learner</a>
      <nav class="d-flex flex-grow-1 order-3 order-md-0" aria-label="Main">
        @for (p of pages(); track p.path) {
          <a mat-button [routerLink]="'/' + p.path" [attr.aria-current]="page() === p.path ? 'page' : null"><app-icon [name]="p.icon" />{{ p.label }}@if (p.path === 'practice' && progress.due().length) { <span class="count-pill" [attr.aria-label]="progress.due().length + ' to review'">{{ progress.due().length }}</span> }</a>
        }
      </nav>
      <a mat-button class="me-link ms-auto" routerLink="/account" [attr.aria-current]="page() === 'account' ? 'page' : null"><app-icon [name]="account.user() ? 'person' : 'login'" /><span>{{ account.user()?.name ?? 'Sign in' }}</span></a>
      <button mat-icon-button id="theme" [attr.aria-label]="theme.dark() ? 'Use light theme' : 'Use dark theme'" (click)="theme.toggle()"><app-icon [name]="theme.dark() ? 'sun' : 'moon'" /></button>
    </div></mat-toolbar>
    <main #main tabindex="-1" [attr.data-url]="url()"><router-outlet /></main>
  `,
})
export class AppComponent {
  readonly theme = inject(ThemeService);
  readonly account = inject(AccountService);
  readonly progress = inject(ProgressService);
  readonly pages = computed(() => [
    { path: '', label: 'Line map', icon: 'map' }, { path: 'paths', label: 'Paths', icon: 'route' },
    { path: 'practice', label: 'Practice', icon: 'practice' }, { path: 'incidents', label: 'History', icon: 'history' },
    ...(this.account.teaches() ? [{ path: 'class', label: 'Classes', icon: 'class' }] : []),
  ]);
  readonly url = signal('');
  /** The menu entry to highlight. */
  readonly page = computed(() => { const p = this.url().split('/')[1] ?? ''; return PARENT[p] ?? p; });
  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');

  constructor() {
    const place = (url: string) => url.split('/').slice(0, 3).join('/'); // a step inside a lesson is the same place
    inject(Router).events.pipe(takeUntilDestroyed()).subscribe((e) => {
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
