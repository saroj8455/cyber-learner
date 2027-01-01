import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { shuffle } from '../core/lib';
import { ProgressService } from '../core/progress.service';
import { items } from '../core/items';
import { Step } from '../data/model';
import { Choice, START, Stage, clock, scenarios, score } from '../data/scenarios';
import { IconComponent } from '../shared/icon.component';
import { PageHeadComponent } from '../shared/page-head.component';
import { RingComponent } from '../shared/ring.component';
import { SceneComponent } from '../shared/scene.component';

@Component({
  selector: 'app-simulator',
  standalone: true,
  imports: [RouterLink, MatButtonModule, IconComponent, PageHeadComponent, RingComponent, SceneComponent],
  template: `
    <app-page-head [icon]="story().icon" [heading]="story().title" [lead]="story().role">
      <p class="crumb mb-1"><a routerLink="/practice">Practice</a> / Incident / {{ story().level }}</p>
    </app-page-head>
    <div class="container-xl px-3 px-lg-4 py-4">
      <div class="row g-3 mb-4 align-items-center gauges">
        <div class="col-12 col-md-3"><span class="clock big-clock" aria-label="Time in the story">{{ time() }}</span></div>
        @for (g of gauges(); track g.name) {
          <div class="col-4 col-md-3"><span class="d-flex align-items-center gap-2"><app-icon [name]="g.icon" />{{ g.name }}<b class="ms-auto">{{ g.value }}</b></span>
            <div class="gauge" aria-hidden="true"><i [class]="g.kind" [style.width.%]="g.value"></i></div></div>
        }
      </div>

      @if (stage(); as s) {
        <div class="row g-4">
          <section class="col-lg-5 order-lg-1" aria-live="polite">
            @for (k of [s.title]; track k) { <div class="arrive"><h2 class="h-big">{{ s.title }}</h2><p>{{ s.text }}</p></div> }
            @if (picked(); as p) {
              <div class="panel arrive outcome">
                <p class="chose">{{ p.text }}</p><p>{{ p.result }}</p>
                <button mat-flat-button color="primary" id="onward" (click)="onward()">{{ p.next ? 'Continue' : 'See how it ended' }}<app-icon name="next" /></button>
              </div>
            } @else {
              <h3>What do you do?</h3>
              <div class="options d-grid gap-2">@for (c of choices(); track c.text) { <button mat-stroked-button (click)="pick(c)">{{ c.text }}</button> }</div>
            }
          </section>
          <div class="col-lg-7"><app-scene class="stage" [lesson]="story()" [step]="view()" /></div>
        </div>
      } @else {
        <div class="row g-4">
          <div class="col-md-4 text-center">
            <app-ring [percent]="total()" label="points" />
            <h2 class="mt-3">{{ verdict() }}</h2>
            <button mat-flat-button color="primary" (click)="start()"><app-icon name="replay" />Try another way</button>
          </div>
          <div class="col-md-8">
            <h2>Your decisions</h2>
            <ol class="decisions">
              @for (d of trail(); track $index) {
                <li [class.good]="d.choice.best"><span class="clock">{{ d.time }}</span>
                  <div><b>{{ d.stage.title }}</b><p class="mb-1"><app-icon [name]="d.choice.best ? 'done' : 'alert'" /> {{ d.choice.text }}</p>
                    @if (!d.choice.best) { <p class="better">{{ d.choice.result }}<br><b>Stronger move:</b> {{ bestOf(d.stage) }}.</p> }</div></li>
              }
            </ol>
            <h2 class="mt-4">Learn what was behind it</h2>
            <ul class="visits">@for (l of related(); track l.key) { <li><a [routerLink]="l.link"><app-icon [name]="l.icon" />{{ l.title }}<app-icon class="ms-auto" name="next" /></a></li> }</ul>
          </div>
        </div>
      }
    </div>
  `,
})
export class SimulatorComponent {
  readonly id = input.required<string>();
  readonly story = computed(() => scenarios.find((s) => s.id === this.id())!);
  readonly at = signal<string | null>(null);
  readonly meters = signal<number[]>(START);
  readonly minutes = signal(0);
  readonly picked = signal<Choice | null>(null);
  readonly trail = signal<{ time: string; stage: Stage; choice: Choice }[]>([]);
  readonly stage = computed<Stage | undefined>(() => this.story().stages[this.at() ?? '']);
  readonly choices = computed(() => shuffle(this.stage()?.choices ?? []));
  readonly view = computed<Step>(() => ({ title: '', body: '', ...this.stage()?.scene }));
  readonly time = computed(() => clock(this.story().start, this.minutes()));
  readonly total = computed(() => score(this.meters()));
  readonly verdict = computed(() => (this.total() >= 85 ? 'A steady hand' : this.total() >= 60 ? 'You got through it' : 'A hard lesson'));
  readonly related = computed(() => this.story().lessons.map((l) => items[`lesson:${l}`]));
  readonly gauges = computed(() => [
    { name: 'Damage', icon: 'alert', kind: 'harm', value: this.meters()[0] },
    { name: 'Evidence', icon: 'search', kind: 'proof', value: this.meters()[1] },
    { name: 'Trust', icon: 'handshake', kind: 'faith', value: this.meters()[2] },
  ]);
  private readonly progress = inject(ProgressService);

  constructor() { effect(() => { this.story(); untracked(() => this.start()); }, { allowSignalWrites: true }); }

  start(): void { this.at.set(this.story().first); this.meters.set(START); this.minutes.set(0); this.picked.set(null); this.trail.set([]); }

  pick(choice: Choice): void {
    this.trail.update((t) => [...t, { time: this.time(), stage: this.stage()!, choice }]);
    this.picked.set(choice);
    this.minutes.update((m) => m + choice.minutes);
    this.meters.update((m) => m.map((v, i) => Math.min(100, Math.max(0, v + choice.effect[i]))));
  }

  onward(): void {
    this.at.set(this.picked()!.next);
    this.picked.set(null);
    if (!this.at()) { this.progress.finish('incident', this.id(), this.total()); scrollTo({ top: 0 }); }
  }

  bestOf(s: Stage): string { return s.choices.find((c) => c.best)!.text; }
}
