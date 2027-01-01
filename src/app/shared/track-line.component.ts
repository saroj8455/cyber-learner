import { Component, ElementRef, HostListener, Injector, afterNextRender, computed, effect, inject, input, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { animate } from 'motion';
import { lineIcon } from '../core/icons';
import { MotionService } from '../core/motion.service';
import { LessonData, Track } from '../data/model';
import { IconComponent } from './icon.component';

/** One line of the map. Its train waits at the next unfinished stop and travels to the stop being pointed at. */
@Component({
  selector: 'app-track-line',
  standalone: true,
  imports: [RouterLink, IconComponent],
  template: `
    <section class="line" [style.--c]="track().color">
      <h2 class="d-flex align-items-center gap-2"><span class="number"><app-icon [name]="icon()" /></span>{{ track().name }}
        <span class="tally ms-auto ms-sm-2">{{ finished() }}/{{ track().lessons.length }}</span></h2>
      <ol #rail class="row g-0 mt-3 mb-0" (pointerleave)="park()" (focusout)="park()">
        @for (l of stops(); track l.id; let i = $index) {
          <li class="col-lg-3" (pointerenter)="ride(i)" (focusin)="ride(i)">
            <a [routerLink]="['/lesson', l.id]" [class.done]="done().has(l.id)">
              <i aria-hidden="true">@if (done().has(l.id)) { <app-icon name="check" /> }</i><b>{{ l.title }}</b><span>{{ l.blurb }}</span>
              <small>{{ l.level }}@if (done().has(l.id)) {<em> · Completed</em>}</small>
            </a>
          </li>
        }
        <li class="train" aria-hidden="true" #train><app-icon name="train" /></li>
      </ol>
    </section>
  `,
})
export class TrackLineComponent {
  readonly track = input.required<Track>();
  readonly stops = input.required<LessonData[]>();
  readonly done = input.required<ReadonlySet<string>>();
  readonly icon = computed(() => lineIcon(this.track().id));
  readonly finished = computed(() => this.track().lessons.filter((l) => this.done().has(l.id)).length);

  private readonly rail = viewChild.required<ElementRef<HTMLElement>>('rail');
  private readonly train = viewChild.required<ElementRef<HTMLElement>>('train');
  private readonly motion = inject(MotionService);

  constructor() {
    const injector = inject(Injector);
    effect(() => { this.stops(); this.done(); afterNextRender(() => this.park(true), { injector }); });
  }

  @HostListener('window:resize') resized(): void { this.park(true); }

  park(now = false): void {
    const waiting = this.stops().findIndex((l) => !this.done().has(l.id));
    this.ride(waiting < 0 ? this.stops().length - 1 : waiting, now);
  }

  ride(i: number, now = false): void {
    const x = (this.rail().nativeElement.children[i] as HTMLElement | undefined)?.offsetLeft ?? 0, train = this.train().nativeElement;
    if (now || this.motion.still) animate(train, { x }, { duration: 0 });
    else this.motion.run(() => animate(train, { x }, { type: 'spring', stiffness: 120, damping: 19 }));
  }
}
