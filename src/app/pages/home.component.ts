import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { ProgressService } from '../core/progress.service';
import { load, save } from '../core/storage';
import { lessons, levels, tracks } from '../data/lessons';
import { Level } from '../data/model';
import { IconComponent } from '../shared/icon.component';
import { NetworkComponent } from '../shared/network.component';
import { RevealDirective } from '../shared/reveal.directive';
import { TrackLineComponent } from '../shared/track-line.component';

type Filter = Level | 'All';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [FormsModule, RouterLink, MatButtonModule, MatButtonToggleModule, MatFormFieldModule, MatInputModule, IconComponent, NetworkComponent, RevealDirective, TrackLineComponent],
  template: `
    <section class="hero"><div class="container-xl px-3 px-lg-4"><div class="row align-items-center gy-4">
      <div class="col-lg-6">
        <h1>Learn security one stop at a time</h1>
        <p class="pitch">{{ lessons.length }} short lessons on {{ tracks.length }} lines, from first ideas to production incidents. Every lesson is a moving diagram you can take apart.</p>
        <a mat-flat-button class="cta me-2 mb-2" [routerLink]="['/lesson', next().id]">{{ done().size ? 'Continue' : 'Start' }}: {{ next().title }}<app-icon name="next" /></a>
        <a mat-stroked-button class="ghost" routerLink="/practice"><app-icon name="prompt" />Practise hands-on</a>
        <div class="journey mt-4">
          <p class="mb-2"><b>{{ done().size }}</b> of {{ lessons.length }} stops completed</p>
          <div class="d-flex gap-1" aria-hidden="true">
            @for (t of progress(); track t.id) { <span [style.flex-grow]="t.total"><i [style.width.%]="t.percent" [style.background]="t.color"></i></span> }
          </div>
        </div>
      </div>
      <div class="col-lg-6"><app-network /></div>
    </div></div></section>

    <div class="container-xl px-3 px-lg-4 py-4">
      <div class="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
        <mat-form-field class="find" appearance="outline" subscriptSizing="dynamic">
          <mat-label>Find a lesson</mat-label>
          <app-icon matPrefix class="ms-3 me-2" name="search" />
          <input matInput id="find" type="search" placeholder="e.g. sudo, backup, Docker" [(ngModel)]="query">
        </mat-form-field>
        <mat-button-toggle-group aria-label="Level" hideSingleSelectionIndicator [value]="level()" (change)="setLevel($event.value)">
          @for (v of filters; track v) { <mat-button-toggle [value]="v" [attr.data-level]="v">{{ v }}</mat-button-toggle> }
        </mat-button-toggle-group>
      </div>

      <div id="map" class="d-grid gap-3">
        @for (line of map(); track line.track.id) {
          <app-track-line appReveal [track]="line.track" [stops]="line.stops" [done]="done()" />
        } @empty { <p class="lead">No lesson matches. Try a shorter word or another level.</p> }
      </div>
    </div>
  `,
})
export class HomeComponent {
  readonly tracks = tracks;
  readonly lessons = lessons;
  readonly filters: Filter[] = ['All', ...levels];
  readonly done = inject(ProgressService).done;
  readonly query = signal('');
  readonly level = signal<Filter>(this.savedLevel());
  readonly next = computed(() => lessons.find((l) => !this.done().has(l.id)) ?? lessons[0]);
  readonly progress = computed(() => tracks.map((t) => ({
    id: t.id, color: t.color, total: t.lessons.length, percent: (100 * t.lessons.filter((l) => this.done().has(l.id)).length) / t.lessons.length,
  })));

  readonly map = computed(() => {
    const q = this.query().trim().toLowerCase(), level = this.level();
    return tracks.map((track) => ({
      track,
      stops: track.lessons.filter((l) => (level === 'All' || l.level === level)
        && (!q || JSON.stringify([l.title, l.blurb, l.steps, track.name]).toLowerCase().includes(q))),
    })).filter((line) => line.stops.length);
  });

  setLevel(level: Filter): void { this.level.set(level); save('cl:level', level); }

  private savedLevel(): Filter {
    const saved = load<Filter>('cl:level', 'All');
    return this.filters.includes(saved) ? saved : 'All';
  }
}
