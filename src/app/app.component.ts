import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatToolbarModule } from '@angular/material/toolbar';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { ThemeService } from './core/theme.service';
import { IconComponent } from './shared/icon.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, MatButtonModule, MatToolbarModule, IconComponent],
  template: `
    <mat-toolbar class="top" role="banner"><div class="container-xl px-3 px-lg-4 d-flex flex-wrap align-items-center">
      <a class="brand d-flex align-items-center gap-2 me-4" routerLink="/"><img src="favicon.svg" alt="" width="32" height="32">Cyber Learner</a>
      <nav class="d-flex flex-grow-1 order-3 order-md-0" aria-label="Main">
        @for (p of pages; track p.path) {
          <a mat-button [routerLink]="'/' + p.path" [attr.aria-current]="page() === p.path ? 'page' : null"><app-icon [name]="p.icon" />{{ p.label }}</a>
        }
      </nav>
      <button mat-icon-button id="theme" class="ms-auto" [attr.aria-label]="theme.dark() ? 'Use light theme' : 'Use dark theme'" (click)="theme.toggle()"><app-icon [name]="theme.dark() ? 'sun' : 'moon'" /></button>
    </div></mat-toolbar>
    <main #main tabindex="-1" [attr.data-url]="url()"><router-outlet /></main>
  `,
})
export class AppComponent {
  readonly theme = inject(ThemeService);
  readonly pages = [
    { path: '', label: 'Line map', icon: 'map' }, { path: 'labs', label: 'Labs', icon: 'flask' },
    { path: 'quiz', label: 'Quiz', icon: 'help' }, { path: 'incidents', label: 'Incidents', icon: 'history' },
  ];
  readonly url = signal('');
  /** The menu entry to highlight; lessons belong to the line map. */
  readonly page = computed(() => this.url().split('/')[1]?.replace(/^lesson$/, '') ?? '');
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
