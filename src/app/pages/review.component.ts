import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { lineIcon } from '../core/icons';
import { WAIT } from '../core/progress';
import { ProgressService } from '../core/progress.service';
import { lessons } from '../data/lessons';
import { Lesson } from '../data/model';
import { IconComponent } from '../shared/icon.component';
import { PageHeadComponent } from '../shared/page-head.component';
import { QuestionComponent } from '../shared/question.component';

@Component({
  selector: 'app-review',
  standalone: true,
  imports: [DatePipe, RouterLink, MatButtonModule, IconComponent, PageHeadComponent, QuestionComponent],
  template: `
    <app-page-head icon="repeat" heading="Smart review" lead="A question you miss comes back later. Each right answer makes the wait longer, until you know it for good." />
    <div class="container-xl px-3 px-lg-4 py-4">
      <ol class="boxes" aria-label="Review boxes">
        @for (b of boxes(); track b.name) { <li [class.some]="b.count" [class.known]="$last"><span>{{ b.count }}</span><small>{{ b.name }}</small></li> }
      </ol>
      @if (current(); as l) {
        <div class="quiz mx-auto"><p class="lead">{{ left() }} left today</p>
          <section class="panel" [style.--c]="l.track.color">
            <p class="from"><app-icon [name]="icon(l)" />{{ l.track.name }}</p>
            <app-question [quiz]="l.quiz" (answered)="answer(l, $event)" />
            @if (verdict()) {
              <p class="mt-3">{{ verdict() }}</p>
              <p class="after d-flex flex-wrap align-items-center gap-3 mb-0"><button mat-flat-button color="primary" (click)="advance()">Next<app-icon name="next" /></button>
                <a [routerLink]="['/lesson', l.id]">Review “{{ l.title }}”</a></p>
            }
          </section></div>
      } @else {
        <div class="calm"><app-icon name="done" /><h2>{{ at() ? 'Done for today' : 'Nothing to review today' }}</h2>
          @if (upcoming(); as u) { <p class="lead">The next question comes back on {{ u | date: 'EEEE d MMMM' }}.</p> }
          @else { <p class="lead">Answer questions in lessons or the quiz. Any you miss will turn up here.</p> }
          <a mat-flat-button color="primary" routerLink="/quiz"><app-icon name="help" />Take the mixed quiz</a></div>
      }
    </div>
  `,
})
export class ReviewComponent {
  private readonly progress = inject(ProgressService);
  /** Fixed when the page opens, so answering does not shuffle the queue. */
  private readonly queue = signal(this.progress.due());
  readonly at = signal(0);
  readonly verdict = signal('');
  readonly left = computed(() => this.queue().length - this.at());
  readonly current = computed<Lesson | undefined>(() => lessons.find((l) => l.id === this.queue()[this.at()]));
  readonly upcoming = computed(() => Object.values(this.progress.state().reviews).map((r) => r.due).filter((d): d is string => !!d).sort()[0]);
  readonly boxes = computed(() => {
    const all = Object.values(this.progress.state().reviews);
    return [...WAIT.map((d, i) => ({ name: d === 1 ? '1 day' : `${d} days`, count: all.filter((r) => r.due && r.box === i).length })), { name: 'Learned', count: all.filter((r) => !r.due).length }];
  });

  icon(l: Lesson) { return lineIcon(l.track.id); }
  answer(l: Lesson, correct: boolean): void {
    this.progress.answered(l.id, correct);
    const r = this.progress.state().reviews[l.id];
    this.verdict.set(!r.due ? 'Learned. This one will not come back.' : `You will see this again in ${WAIT[r.box]} ${WAIT[r.box] === 1 ? 'day' : 'days'}.`);
  }
  advance(): void { this.verdict.set(''); this.at.update((i) => i + 1); }
}
