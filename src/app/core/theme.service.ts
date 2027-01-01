import { Injectable, signal } from '@angular/core';

/** public/theme.js sets the starting theme before the first paint; this switches it. */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly dark = signal(document.documentElement.dataset['theme'] === 'dark');

  toggle(): void {
    this.dark.update((d) => !d);
    const root = document.documentElement, theme = this.dark() ? 'dark' : 'light';
    root.dataset['theme'] = theme;   // Material and our own colours
    root.dataset['bsTheme'] = theme; // Bootstrap utilities
    try { localStorage.setItem('cl:theme', theme); } catch { /* not remembered */ }
  }
}
