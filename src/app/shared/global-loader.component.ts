import { ChangeDetectionStrategy, Component, DestroyRef, HostListener, computed, inject } from '@angular/core';
import { LoadingService } from '../core/loading.service';
import { IconComponent } from './icon.component';

/** Covers the page during every call to the server: a train on a loop, and a word about what is going on. */
@Component({
  selector: 'app-global-loader',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (loading.blocking()) { <div class="shield" [class.dimmed]="loading.visible()">
      @if (loading.visible()) {
        <div class="loader-card" [class.trouble]="loading.stage() === 'retrying'">
          <div class="loop" aria-hidden="true">
            <svg viewBox="0 0 120 120">
              <circle class="rail" cx="60" cy="60" r="48" />
              <circle class="ride" cx="60" cy="60" r="48" pathLength="100" />
              @for (a of stops; track a) { <circle class="halt" cx="60" cy="12" r="5" [attr.transform]="'rotate(' + a + ' 60 60)'" /> }
              <g class="engine"><rect x="49" y="5" width="22" height="14" rx="5" /><path d="M54 12h4M62 12h4" /></g>
            </svg>
            <span class="heart">@if (loading.stage() === 'retrying') { <app-icon name="unplugged" /> } @else { <img src="favicon.svg" alt="" width="46" height="46"> }</span>
          </div>
          <p class="title">{{ words().title }}</p>
          <p class="sub">{{ words().sub }}</p>
          @if (loading.stage() === 'retrying') {
            <div class="tries" aria-hidden="true">@for (n of tries(); track n) { <i [class.past]="n < loading.job()!.attempt" [class.now]="n === loading.job()!.attempt"></i> }</div>
          }
        </div>
      }
    </div> }
    <p class="visually-hidden" role="status">{{ loading.visible() ? words().title + '. ' + words().sub : '' }}</p>
  `,
})
export class GlobalLoaderComponent {
  readonly loading = inject(LoadingService);
  readonly stops = [0, 90, 180, 270];
  readonly tries = computed(() => Array.from({ length: this.loading.job()?.of ?? 0 }, (_, i) => i + 1));
  readonly words = computed(() => {
    const j = this.loading.job();
    switch (this.loading.stage()) {
      case 'retrying': return { title: 'Connection problem', sub: `Trying again, attempt ${j!.attempt} of ${j!.of}` };
      case 'slow': return { title: j!.label, sub: 'This is taking longer than usual. We are still on it.' };
      case 'verySlow': return { title: 'Your connection seems slow', sub: 'Please keep this page open. We will tell you if it does not work.' };
      default: return { title: j?.label ?? 'Almost there', sub: 'Just a moment' };
    }
  });

  constructor() {
    const key = (e: KeyboardEvent) => this.onKey(e);
    window.addEventListener('keydown', key, true); // on the way down, so no other listener sees the key first
    inject(DestroyRef).onDestroy(() => window.removeEventListener('keydown', key, true));
  }

  /** The shield stops the mouse; this stops the keyboard. Browser shortcuts such as Ctrl+R still work. */
  private onKey(e: KeyboardEvent): void {
    if (!this.loading.blocking() || e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.key)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }
  /** Closing the tab halfway through something the reader started: let the browser ask first. */
  @HostListener('window:beforeunload', ['$event'])
  onLeave(e: BeforeUnloadEvent): void { if (this.loading.visible()) e.preventDefault(); }
}
