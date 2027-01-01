import { Component, input } from '@angular/core';
import { tracks } from '../data/lessons';
import { IconComponent } from './icon.component';

/** Station-sign header used by every page except the home page. Extra content goes above the title. */
@Component({
  selector: 'app-page-head',
  standalone: true,
  imports: [IconComponent],
  template: `
    <header class="sign" [style.--c]="color()"><div class="container-xl px-3 px-lg-4 d-flex align-items-start gap-3 gap-sm-4">
      <span class="plate"><app-icon [name]="icon()" /></span>
      <div>
        <ng-content />
        <h1>{{ heading() }}</h1>
        <p class="mb-0">{{ lead() }}</p>
      </div>
    </div></header>
    <div class="stripe" aria-hidden="true">
      @if (color()) { <i [style.background]="color()"></i> } @else { @for (t of tracks; track t.id) { <i [style.background]="t.color"></i> } }
    </div>
  `,
})
export class PageHeadComponent {
  readonly icon = input.required<string>();
  readonly heading = input.required<string>();
  readonly lead = input.required<string>();
  /** A line's colour; without it the strip shows all lines. */
  readonly color = input<string>();
  readonly tracks = tracks;
}
