import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { incidents } from '../data/incidents';
import { lessons } from '../data/lessons';
import { IconComponent } from '../shared/icon.component';
import { PageHeadComponent } from '../shared/page-head.component';
import { RevealDirective } from '../shared/reveal.directive';

@Component({
  selector: 'app-incidents',
  standalone: true,
  imports: [RouterLink, IconComponent, PageHeadComponent, RevealDirective],
  template: `
    <app-page-head icon="history" heading="Real incidents" lead="Real events, and what each one taught." />
    <div class="container-xl px-3 px-lg-4 py-4">
      <ol class="events">
        @for (e of events; track e.title) {
          <li [style.--c]="e.lesson.track.color">
            <time>{{ e.year }}</time>
            <span class="plate"><app-icon [name]="e.icon" /></span>
            <div class="panel" appReveal>
              <h2>{{ e.title }}</h2>
              <p>{{ e.what }}</p>
              <p class="lesson-learned">{{ e.takeaway }}</p>
              <a class="go" [routerLink]="['/lesson', e.lesson.id]">Lesson: {{ e.lesson.title }}<app-icon name="next" /></a>
            </div>
          </li>
        }
      </ol>
    </div>
  `,
})
export class IncidentsComponent {
  readonly events = incidents.map(([year, title, what, takeaway, id, icon]) => ({ year, title, what, takeaway, icon, lesson: lessons.find((l) => l.id === id)! }));
}
