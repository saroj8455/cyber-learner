import { AfterViewInit, Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { animate, stagger } from 'motion';
import { lineIcon } from '../core/icons';
import { MotionService } from '../core/motion.service';
import { tracks } from '../data/lessons';
import { IconComponent } from './icon.component';

// Original artwork: a small transit map on a 600 x 440 canvas. Each hub opens the first lesson of a line.
const hubs: [track: string, x: number, y: number][] = [
  ['basics', 80, 110], ['linux', 300, 60], ['web', 515, 120], ['keys', 190, 225], ['vm', 405, 235], ['attacks', 75, 345], ['response', 300, 370], ['frontier', 525, 355],
];
const routes: { color: string; stops: string[]; d: string; seconds: number }[] = [
  { color: '#5b93ff', stops: ['basics', 'linux', 'web'], d: 'M80 110H150L200 60H455L515 120', seconds: 13 },
  { color: '#8ccf5a', stops: ['linux', 'vm', 'frontier'], d: 'M300 60V130L405 235L525 355', seconds: 11 },
  { color: '#c08bff', stops: ['basics', 'keys', 'vm'], d: 'M80 110V115L190 225H395L405 235', seconds: 12 },
  { color: '#35cfc0', stops: ['web', 'vm', 'response'], d: 'M515 120V125L405 235L300 340V370', seconds: 10 },
  { color: '#ff7fb0', stops: ['attacks', 'keys'], d: 'M75 345V340L190 225', seconds: 8 },
  { color: '#ffb35c', stops: ['attacks', 'response', 'frontier'], d: 'M75 345L100 370H510L525 355', seconds: 14 },
];

@Component({
  selector: 'app-network',
  standalone: true,
  imports: [RouterLink, MatButtonModule, IconComponent],
  template: `
    <div class="network" #root>
      <svg #art viewBox="0 0 600 440" aria-hidden="true">
        @for (r of routes; track r.d) {
          <path class="route" [attr.d]="r.d" [attr.stroke]="r.color" [class.dim]="near() && !r.stops.includes(near()!)" />
        }
        @if (!motion.still) {
          @for (r of routes; track r.d) {
            <g class="car"><rect x="-13" y="-5" width="26" height="10" rx="5" />
              <animateMotion [attr.path]="r.d" [attr.dur]="r.seconds + 's'" begin="1.2s" rotate="auto" repeatCount="indefinite" calcMode="linear" keyPoints="0;1;0" keyTimes="0;.5;1" />
            </g>
          }
        }
      </svg>
      @for (h of hubs; track h.id) {
        <a class="hub" [routerLink]="['/lesson', h.first]" [style.left.%]="h.x / 6" [style.top.%]="h.y / 4.4" [class.dim]="near() && !linked().has(h.id)"
          (mouseenter)="near.set(h.id)" (mouseleave)="near.set(null)" (focus)="near.set(h.id)" (blur)="near.set(null)">
          <span class="dot"><app-icon [name]="h.icon" /></span><span class="tag">{{ h.name }}</span>
        </a>
      }
      @if (!motion.still) {
        <button mat-icon-button class="hold" [attr.aria-label]="paused() ? 'Play map animation' : 'Pause map animation'" (click)="toggle()"><app-icon [name]="paused() ? 'play' : 'pause'" /></button>
      }
    </div>
  `,
})
export class NetworkComponent implements AfterViewInit {
  readonly motion = inject(MotionService);
  readonly routes = routes;
  readonly hubs = hubs.map(([id, x, y]) => {
    const t = tracks.find((k) => k.id === id)!;
    return { id, x, y, name: t.name, icon: lineIcon(id), first: t.lessons[0].id };
  });
  readonly near = signal<string | null>(null);
  readonly linked = computed(() => new Set(routes.filter((r) => r.stops.includes(this.near() ?? '')).flatMap((r) => r.stops)));
  readonly paused = signal(false);
  private readonly root = viewChild.required<ElementRef<HTMLElement>>('root');
  private readonly art = viewChild.required<ElementRef<SVGSVGElement>>('art');

  ngAfterViewInit(): void {
    this.motion.run(() => {
      const all = (s: string) => this.root().nativeElement.querySelectorAll(s);
      animate(all('.route'), { pathLength: [0, 1] }, { duration: 1.1, delay: stagger(0.09), ease: 'easeInOut' });
      animate(all('.dot'), { scale: [0, 1] }, { type: 'spring', stiffness: 260, damping: 18, delay: stagger(0.07, { startDelay: 0.35 }) });
      animate(all('.tag'), { opacity: [0, 1] }, { duration: 0.4, delay: stagger(0.07, { startDelay: 0.6 }) });
    });
  }

  toggle(): void {
    const svg = this.art().nativeElement;
    if (this.paused()) svg.unpauseAnimations(); else svg.pauseAnimations();
    this.paused.update((p) => !p);
  }
}
