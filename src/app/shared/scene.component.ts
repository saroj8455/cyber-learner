import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, ElementRef, Injector, afterNextRender, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { DomSanitizer } from '@angular/platform-browser';
import { animate, stagger } from 'motion';
import { MotionService } from '../core/motion.service';
import { describe, drawScene } from '../core/scene';
import { Diagram, Step } from '../data/model';
import { IconComponent } from './icon.component';

const PHONE = '(max-width: 560px)', STILL = '(prefers-reduced-motion: reduce)';

@Component({
  selector: 'app-scene',
  standalone: true,
  imports: [MatButtonModule, IconComponent],
  template: `
    <div [innerHTML]="svg()" (click)="pick($event)" (keydown.enter)="pick($event)" (keydown.space)="pick($event)"></div>
    <div class="bar d-flex flex-wrap align-items-center gap-2">
      <p class="hint flex-grow-1 mb-0" role="status"><app-icon name="pointer" /> {{ hint() }}</p>
      <button mat-stroked-button id="replay" (click)="replay()"><app-icon name="replay" />Replay</button>
      <button mat-stroked-button id="pause" [attr.aria-pressed]="paused()" (click)="toggle()"><app-icon [name]="paused() ? 'play' : 'pause'" />{{ paused() ? 'Play' : 'Pause' }}</button>
    </div>
  `,
})
export class SceneComponent {
  readonly lesson = input.required<Diagram>();
  readonly step = input.required<Step>();
  readonly paused = signal(false);
  readonly selected = signal<string | null>(null);
  readonly hint = computed(() => {
    const id = this.selected();
    return id && this.lesson().nodes[id] ? describe(this.lesson(), this.step(), id) : 'Select any part of the diagram to trace its connections.';
  });

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly sanitizer = inject(DomSanitizer);
  private readonly motion = inject(MotionService);
  private readonly injector = inject(Injector);
  private readonly media = toSignal(inject(BreakpointObserver).observe([PHONE, STILL]));
  private readonly replays = signal(0);
  private entered = '';

  readonly svg = computed(() => {
    this.replays(); // a new value redraws the picture, which restarts its animation
    const on = this.media()?.breakpoints ?? {};
    // Safe to trust: the drawing comes only from our own lesson files, and drawScene escapes all text.
    return this.sanitizer.bypassSecurityTrustHtml(drawScene(this.lesson(), this.step(), !!on[STILL], !!on[PHONE]));
  });

  constructor() {
    effect(() => {
      this.svg();
      this.paused.set(false);
      this.selected.set(null);
      // Build the diagram up on a new lesson or a replay, but not on every step.
      const scene = `${this.lesson().id} ${this.replays()}`;
      if (scene !== this.entered) { this.entered = scene; afterNextRender(() => this.enter(), { injector: this.injector }); }
    }, { allowSignalWrites: true });
    effect(() => {
      const id = this.selected();
      untracked(() => this.trace(id));
    });
  }

  replay(): void { this.replays.update((n) => n + 1); }

  toggle(): void {
    const svg = this.host.querySelector<SVGSVGElement>('#scene')!;
    if (svg.animationsPaused()) svg.unpauseAnimations(); else svg.pauseAnimations();
    this.paused.set(svg.animationsPaused());
  }

  pick(e: Event): void {
    const id = (e.target as Element).closest<SVGElement>('[data-id]')?.dataset['id'] ?? null;
    if (e.type === 'keydown') e.preventDefault(); // Space would scroll the page
    this.selected.update((now) => (now === id ? null : id));
  }

  /** Dim everything that is not connected to the selected part. */
  private trace(id: string | null): void {
    const keep = new Set([id, ...this.lesson().links.filter((l) => id && l.includes(id)).flat()]);
    this.host.querySelectorAll<SVGElement>('[data-id]').forEach((n) => {
      n.classList.toggle('dim', !!id && !keep.has(n.dataset['id']!));
      n.setAttribute('aria-pressed', String(n.dataset['id'] === id));
    });
    this.host.querySelectorAll<SVGElement>('[data-ends]').forEach((n) => {
      const on = !!id && n.dataset['ends']!.split(' ').includes(id);
      n.classList.toggle('dim', !!id && !on);
      n.classList.toggle('lit', on);
    });
  }

  private enter(): void {
    this.motion.run(() => {
      animate(this.host.querySelectorAll('.link'), { pathLength: [0, 1] }, { duration: 0.6, delay: stagger(0.06), ease: 'easeOut' });
      animate(this.host.querySelectorAll('.pop'), { opacity: [0, 1], scale: [0.7, 1] }, { duration: 0.45, delay: stagger(0.07), ease: [0.2, 0.8, 0.2, 1] });
    });
  }
}
