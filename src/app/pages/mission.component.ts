import { Component, ElementRef, Injector, afterNextRender, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { RouterLink } from '@angular/router';
import { animate } from 'motion';
import { MotionService } from '../core/motion.service';
import { ProgressService } from '../core/progress.service';
import { World } from '../core/shell';
import { load, save } from '../core/storage';
import { lessons } from '../data/lessons';
import { missions } from '../data/missions';
import { IconComponent } from '../shared/icon.component';
import { PageHeadComponent } from '../shared/page-head.component';
import { SceneComponent } from '../shared/scene.component';
import { TerminalComponent } from '../shared/terminal.component';

@Component({
  selector: 'app-mission',
  standalone: true,
  imports: [RouterLink, MatButtonModule, MatButtonToggleModule, IconComponent, PageHeadComponent, SceneComponent, TerminalComponent],
  template: `
    <app-page-head [icon]="mission().icon" [heading]="mission().title" [lead]="mission().story">
      <p class="crumb mb-1"><a routerLink="/practice">Practice</a> / Terminal mission / {{ mission().level }}</p>
    </app-page-head>
    <div class="container-xl px-3 px-lg-4 py-4 mission">
      <section class="goals panel">
        <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
          <h2 class="mb-0">Your goals</h2>
          <mat-button-toggle-group aria-label="How much help" hideSingleSelectionIndicator [value]="mode()" (change)="setMode($event.value)">
            <mat-button-toggle value="guided">Guided</mat-button-toggle><mat-button-toggle value="challenge">Challenge</mat-button-toggle>
          </mat-button-toggle-group>
        </div>
        <ol>
          @for (g of mission().goals; track g.text; let i = $index) {
            <li [class.met]="met()[i]" [class.now]="i === now()">
              <i aria-hidden="true">@if (met()[i]) { <app-icon name="check" /> } @else { {{ i + 1 }} }</i>
              <div><p class="mb-1"><b>{{ g.text }}</b>@if (met()[i]) {<span class="visually-hidden"> (done)</span>}</p>
                @if (i === now()) {
                  @if (mode() === 'guided') { <p class="why">{{ g.why }}</p> }
                  @if (help() > 0) { <p class="why"><app-icon name="hint" /> {{ g.hint }}</p> }
                  @if (help() > 1) { <p class="mb-2"><code>{{ g.command }}</code></p> }
                  @if (help() === 0) { <button mat-stroked-button (click)="help.set(1)"><app-icon name="hint" />Give me a hint</button> }
                  @else if (help() === 1) { <button mat-stroked-button (click)="help.set(2)"><app-icon name="eye" />Show the command</button> }
                  @else { <button mat-stroked-button (click)="terminal().fill(g.command)"><app-icon name="prompt" />Put it in the terminal</button> }
                }
              </div>
            </li>
          }
        </ol>
        <div role="status">
          @if (solved()) {
            <div class="solved" #won>
              <h2><app-icon name="trophy" />Mission complete</h2><p>{{ mission().debrief }}</p>
              <div class="d-flex flex-wrap gap-2">
                @if (following(); as f) { <a mat-flat-button color="primary" [routerLink]="['/mission', f.id]">Next: {{ f.title }}<app-icon name="next" /></a> }
                <a mat-stroked-button [routerLink]="['/lesson', lesson().id]">The lesson behind it</a>
              </div>
            </div>
          }
        </div>
      </section>
      <app-terminal [world]="world()" (ran)="check()" (again)="start()" />
      <app-scene class="stage" [lesson]="mission()" [step]="view()" />
    </div>
  `,
})
export class MissionComponent {
  readonly id = input.required<string>();
  readonly mission = computed(() => missions.find((m) => m.id === this.id())!);
  readonly following = computed(() => missions[missions.indexOf(this.mission()) + 1]);
  readonly lesson = computed(() => lessons.find((l) => l.id === this.mission().lesson)!);
  readonly world = signal<World>(missions[0].world());
  readonly met = signal<boolean[]>([]);
  readonly now = computed(() => this.met().indexOf(false));
  readonly solved = computed(() => this.met().length > 0 && this.now() < 0);
  readonly view = computed(() => this.mission().view(this.met()));
  readonly mode = signal<'guided' | 'challenge'>(load<string>('cl:mode', 'guided') === 'challenge' ? 'challenge' : 'guided');
  /** 0 nothing, 1 hint, 2 the command itself */
  readonly help = signal(0);

  readonly terminal = viewChild.required(TerminalComponent);
  private readonly won = viewChild<ElementRef<HTMLElement>>('won');
  private readonly progress = inject(ProgressService);
  private readonly motion = inject(MotionService);
  private readonly injector = inject(Injector);

  constructor() {
    effect(() => { this.mission(); untracked(() => this.start()); }, { allowSignalWrites: true });
  }

  start(): void {
    this.world.set(this.mission().world());
    this.met.set(this.mission().goals.map(() => false));
    this.help.set(0);
    afterNextRender(() => this.terminal().reset(), { injector: this.injector });
  }

  check(): void {
    const before = this.met(), after = this.mission().goals.map((g, i) => before[i] || g.met(this.world()));
    if (after.every((m, i) => m === before[i])) return;
    this.met.set(after);
    this.help.set(0);
    if (!this.solved()) return;
    this.progress.finish('mission', this.id());
    afterNextRender(() => this.motion.run(() => animate(this.won()!.nativeElement, { opacity: [0, 1], scale: [0.94, 1] }, { type: 'spring', stiffness: 220, damping: 16 })), { injector: this.injector });
  }

  setMode(mode: 'guided' | 'challenge'): void { this.mode.set(mode); this.help.set(0); save('cl:mode', mode); }
}
