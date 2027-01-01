import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { lineIcon } from '../core/icons';
import { shuffle } from '../core/lib';
import { ProgressService } from '../core/progress.service';
import { lessons } from '../data/lessons';
import { Lesson } from '../data/model';
import { IconComponent } from '../shared/icon.component';
import { PageHeadComponent } from '../shared/page-head.component';
import { QuestionComponent } from '../shared/question.component';
import { RingComponent } from '../shared/ring.component';

const LENGTH = 10;

@Component({
  selector: 'app-quiz',
  standalone: true,
  imports: [RouterLink, MatButtonModule, IconComponent, PageHeadComponent, QuestionComponent, RingComponent],
  template: `
    @if (current(); as l) {
      <app-page-head icon="help" heading="Mixed quiz" lead="Ten questions from anywhere on the map. No clock, no penalty." />
      <div class="container-xl px-3 px-lg-4 py-4"><div class="quiz mx-auto">
        <div class="score d-flex gap-2" role="img" [attr.aria-label]="'Question ' + (at() + 1) + ' of ' + deck().length + ', ' + score() + ' correct so far'">
          @for (d of deck(); track d.id; let i = $index) {
            <span [class.hit]="results()[i] === true" [class.miss]="results()[i] === false" [class.now]="i === at()">@if (results()[i] !== undefined) { <app-icon [name]="results()[i] ? 'check' : 'x'" /> } @else { {{ i + 1 }} }</span>
          }
        </div>
        <section class="panel" [style.--c]="l.track.color">
          <p class="from"><app-icon [name]="icon(l)" />{{ l.track.name }}</p>
          <app-question [quiz]="l.quiz" (answered)="answer(l, $event)" />
          @if (results()[at()] !== undefined) {
            <p class="after d-flex flex-wrap align-items-center gap-3 mt-4 mb-0">
              <button mat-flat-button color="primary" (click)="advance()">{{ at() + 1 === deck().length ? 'See result' : 'Next question' }}<app-icon name="next" /></button>
              <a [routerLink]="['/lesson', l.id]">Review “{{ l.title }}”</a>
            </p>
          }
        </section>
      </div></div>
    } @else {
      <app-page-head icon="trophy" [heading]="score() + ' out of ' + deck().length" [lead]="'Your best so far is ' + best() + '.'" />
      <div class="container-xl px-3 px-lg-4 py-4"><div class="row g-4 align-items-center">
        <div class="col-md-5 col-lg-4">
          <app-ring [percent]="(100 * score()) / deck().length" />
        </div>
        <div class="col-md-7 col-lg-8">
          @if (missed().length) {
            <h2>Worth another visit</h2>
            <ul class="visits">@for (l of missed(); track l.id) { <li><a [routerLink]="['/lesson', l.id]" [style.--c]="l.track.color"><app-icon [name]="icon(l)" />{{ l.title }}<app-icon class="ms-auto" name="next" /></a></li> }</ul>
          } @else { <h2>Every answer right</h2><p class="lead">Nothing to review. Try another ten, or open an Advanced lesson.</p> }
          <button mat-flat-button color="primary" id="again" class="mt-3" (click)="start()"><app-icon name="replay" />Play again</button>
        </div>
      </div></div>
    }
  `,
})
export class QuizComponent {
  private readonly progress = inject(ProgressService);
  readonly deck = signal(this.deal());
  readonly at = signal(0);
  /** One entry per answered question: was it right? */
  readonly results = signal<boolean[]>([]);
  readonly score = computed(() => this.results().filter(Boolean).length);
  readonly missed = computed(() => this.deck().filter((_, i) => this.results()[i] === false));
  readonly best = signal(0);
  readonly current = computed<Lesson | undefined>(() => this.deck()[this.at()]);

  icon(l: Lesson) { return lineIcon(l.track.id); }
  answer(l: Lesson, correct: boolean): void { this.progress.answered(l.id, correct); this.results.update((r) => [...r, correct]); }

  advance(): void {
    this.at.update((i) => i + 1);
    if (this.current()) return;
    this.best.set(this.progress.best(this.score()));
  }

  start(): void { this.deck.set(this.deal()); this.at.set(0); this.results.set([]); }

  private deal(): Lesson[] { return shuffle(lessons).slice(0, LENGTH); }
}
