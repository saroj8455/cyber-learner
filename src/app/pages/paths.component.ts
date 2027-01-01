import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { items } from '../core/items';
import { ProgressService } from '../core/progress.service';
import { badges, finishedOn, pathProgress, paths } from '../data/paths';
import { IconComponent } from '../shared/icon.component';
import { PageHeadComponent } from '../shared/page-head.component';
import { RevealDirective } from '../shared/reveal.directive';

@Component({
  selector: 'app-paths',
  standalone: true,
  imports: [RouterLink, MatButtonModule, IconComponent, PageHeadComponent, RevealDirective],
  template: `
    <app-page-head icon="route" heading="Learning paths" lead="Pick where you want to end up. Each path mixes lessons with practice and finishes with a certificate." />
    <div class="container-xl px-3 px-lg-4 py-4">
      <div class="d-grid gap-3 mb-5">
        @for (p of list(); track p.path.id) {
          <section class="journey-card panel" appReveal [style.--c]="p.path.color">
            <div class="d-flex flex-wrap align-items-start gap-3">
              <span class="plate"><app-icon [name]="p.path.icon" /></span>
              <div class="flex-grow-1 intro"><h2 class="mb-1">{{ p.path.title }}</h2><p class="mb-0">{{ p.path.blurb }}</p></div>
              @if (p.finished) { <a mat-flat-button color="primary" [routerLink]="['/certificate', p.path.id]"><app-icon name="medal" />Your certificate</a> }
              @else { <a mat-flat-button color="primary" [routerLink]="p.next.link">{{ p.count ? 'Continue' : 'Start' }}<app-icon name="next" /></a> }
            </div>
            <div class="beads" aria-hidden="true">@for (i of p.stops; track i.key) { <i [class.past]="progress.state().done[i.key]">@if (progress.state().done[i.key]) { <app-icon name="check" /> } @else { <app-icon [name]="i.icon" /> }</i> }</div>
            <details><summary>{{ p.path.level }}, {{ p.count }} of {{ p.stops.length }} stops done</summary>
              <ol>@for (i of p.stops; track i.key) { <li [class.past]="progress.state().done[i.key]"><a [routerLink]="i.link">{{ i.title }}</a> <span>{{ i.what }}{{ progress.state().done[i.key] ? ', done' : '' }}</span></li> }</ol></details>
          </section>
        }
      </div>

      <h2 class="group"><app-icon name="medal" />Badges</h2>
      <ul class="badges row g-3">
        @for (b of badges; track b.id) {
          <li class="col-6 col-md-4"><div class="medal" [class.won]="b.has(progress.state())"><span><app-icon [name]="b.icon" /></span><div><b>{{ b.title }}</b><small>{{ b.how }}{{ b.has(progress.state()) ? ': earned' : '' }}</small></div></div></li>
        }
      </ul>
    </div>
  `,
})
export class PathsComponent {
  readonly progress = inject(ProgressService);
  readonly badges = badges;
  readonly list = computed(() => {
    const p = this.progress.state();
    return paths.map((path) => {
      const stops = path.items.map((i) => items[i]);
      return { path, stops, count: pathProgress(path, p), finished: finishedOn(path, p), next: stops.find((s) => !p.done[s.key]) ?? stops[0] };
    });
  });
}
