import { Component, HostListener, computed, inject, input, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Router, RouterLink } from '@angular/router';
import { lineIcon } from '../core/icons';
import { ProgressService } from '../core/progress.service';
import { lessons } from '../data/lessons';
import { missions } from '../data/missions';
import { Lesson } from '../data/model';
import { CodeBlockComponent } from '../shared/code-block.component';
import { IconComponent } from '../shared/icon.component';
import { PageHeadComponent } from '../shared/page-head.component';
import { QuestionComponent } from '../shared/question.component';
import { SceneComponent } from '../shared/scene.component';

@Component({
  selector: 'app-lesson',
  standalone: true,
  imports: [RouterLink, MatButtonModule, CodeBlockComponent, IconComponent, PageHeadComponent, QuestionComponent, SceneComponent],
  template: `
    <app-page-head [icon]="icon()" [heading]="lesson().title" [lead]="lesson().blurb" [color]="lesson().track.color">
      <p class="crumb mb-1"><a routerLink="/">Line map</a> / {{ lesson().track.name }} / {{ lesson().level }}</p>
    </app-page-head>
    <article class="container-xl px-3 px-lg-4 pt-4" [style.--c]="lesson().track.color"><div class="row g-4">
      <nav class="col-12" aria-label="Steps"><div class="stops d-flex">
        @for (name of names(); track $index) {
          <a [routerLink]="link($index)" [class.past]="$index < n()" [attr.aria-label]="name" [attr.aria-current]="$index === n() ? 'step' : null"><i>@if ($index < n()) { <app-icon name="check" /> }</i><span>{{ name }}</span></a>
        }
      </div></nav>

      <section class="text col-lg-4 order-lg-1" aria-live="polite">
        @if (n() < last()) {
          @for (s of [step()]; track s) { <div class="arrive"><h2>{{ s.title }}</h2><p>{{ s.body }}</p></div> }
        } @else {
          <app-question [quiz]="lesson().quiz" (answered)="answered($event)" />
          @if (mission(); as m) { <a class="try" [routerLink]="['/mission', m.id]"><app-icon name="prompt" /><span>Now do it yourself<b>{{ m.title }}</b></span><app-icon class="ms-auto" name="next" /></a> }
        }
      </section>

      <div class="col-lg-8"><app-scene class="stage" [lesson]="lesson()" [step]="step()" /></div>

      @if (n() < last() && step().code) { <app-code-block class="col-12 order-lg-2" [step]="step()" /> }

      <footer class="col-12 order-lg-3"><div class="d-flex justify-content-between gap-2 py-3">
        @if (n()) { <a mat-stroked-button [routerLink]="link(n() - 1)"><app-icon name="back" />Back</a> } @else { <span></span> }
        @if (n() < last()) { <a mat-flat-button color="primary" [routerLink]="link(n() + 1)">Next: {{ names()[n() + 1] }}<app-icon name="next" /></a> }
        @else if (following()) { <a mat-flat-button color="primary" [routerLink]="['/lesson', following()!.id]">Next lesson: {{ following()!.title }}<app-icon name="next" /></a> }
        @else { <a mat-flat-button color="primary" routerLink="/">Back to the map<app-icon name="map" /></a> }
      </div></footer>
    </div></article>
  `,
})
export class LessonComponent {
  /** Filled in from the address: #/lesson/<id>/<step> */
  readonly id = input.required<string>();
  readonly stepNo = input<string | undefined>(undefined, { alias: 'step' });

  private readonly index = computed(() => lessons.findIndex((l) => l.id === this.id()));
  readonly lesson = computed(() => lessons[this.index()]);
  readonly icon = computed(() => lineIcon(this.lesson().track.id));
  readonly mission = computed(() => missions.find((m) => m.lesson === this.id()));
  readonly following = computed<Lesson | undefined>(() => lessons[this.index() + 1]);
  /** Index of the check question, which comes after the real steps. */
  readonly last = computed(() => this.lesson().steps.length);
  readonly n = computed(() => Math.min(Math.max((Number(this.stepNo()) || 1) - 1, 0), this.last()));
  readonly step = computed(() => this.lesson().steps[Math.min(this.n(), this.last() - 1)]);
  readonly names = computed(() => [...this.lesson().steps.map((s) => s.title), 'Check yourself']);

  private readonly scene = viewChild.required(SceneComponent);
  private readonly progress = inject(ProgressService);
  private readonly router = inject(Router);

  link(i: number): (string | number)[] { return ['/lesson', this.id(), i + 1]; }
  answered(correct: boolean): void { this.progress.answered(this.id(), correct); if (correct) this.progress.complete(this.id()); }

  @HostListener('document:keydown', ['$event'])
  onKey(e: KeyboardEvent): void {
    if (e.ctrlKey || e.metaKey || e.altKey || (e.target as Element).closest?.('input, pre')) return;
    const go = (i: number) => { if (i >= 0 && i <= this.last()) this.router.navigate(this.link(i)); };
    switch (e.key) {
      case 'ArrowRight': go(this.n() + 1); break;
      case 'ArrowLeft': go(this.n() - 1); break;
      case 'r': this.scene().replay(); break;
      case 'p': this.scene().toggle(); break;
      default: return;
    }
    e.preventDefault();
  }
}
