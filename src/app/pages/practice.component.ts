import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProgressService } from '../core/progress.service';
import { missions } from '../data/missions';
import { scenarios } from '../data/scenarios';
import { IconComponent } from '../shared/icon.component';
import { PageHeadComponent } from '../shared/page-head.component';
import { RevealDirective } from '../shared/reveal.directive';

@Component({
  selector: 'app-practice',
  standalone: true,
  imports: [RouterLink, IconComponent, PageHeadComponent, RevealDirective],
  template: `
    <app-page-head icon="practice" heading="Practice" lead="Reading gets you started. Doing makes it stay." />
    <div class="container-xl px-3 px-lg-4 py-4">
      <h2 class="group"><app-icon name="prompt" />Terminal missions</h2>
      <p class="lead">A simulated Linux server with something wrong. Type real commands, and watch the diagram change as you fix it.</p>
      <div class="row g-3 mb-5">
        @for (m of missions; track m.id; let i = $index) {
          <div class="col-sm-6 col-lg-4"><a class="tile" [appReveal]="(i % 3) * 0.06" [routerLink]="['/mission', m.id]">
            <span class="plate"><app-icon [name]="m.icon" /></span>
            <b>{{ m.title }}</b><span>{{ m.story }}</span>
            <small>{{ m.level }}, about {{ m.minutes }} min @if (progress.has('mission', m.id)) { <em><app-icon name="done" /> Solved</em> }</small>
          </a></div>
        }
      </div>

      <h2 class="group"><app-icon name="siren" />Incident simulator</h2>
      <p class="lead">You are on call. Every decision costs time and changes what happens next.</p>
      <div class="row g-3 mb-5">
        @for (s of scenarios; track s.id; let i = $index) {
          <div class="col-md-4"><a class="tile urgent" [appReveal]="i * 0.06" [routerLink]="['/simulator', s.id]">
            <span class="d-flex align-items-center justify-content-between"><span class="plate"><app-icon [name]="s.icon" /></span><span class="clock">{{ s.start }}</span></span>
            <b>{{ s.title }}</b><span>{{ s.blurb }}</span>
            <small>{{ s.level }} @if (progress.scoreOf('incident', s.id) !== undefined) { <em><app-icon name="done" /> Best score {{ progress.scoreOf('incident', s.id) }}</em> }</small>
          </a></div>
        }
      </div>

      <h2 class="group"><app-icon name="brain" />Keep it fresh</h2>
      <div class="row g-3">
        @for (k of more; track k.link) {
          <div class="col-md-4"><a class="tile" appReveal [routerLink]="k.link">
            <span class="plate"><app-icon [name]="k.icon" /></span><b>{{ k.title }}</b><span>{{ k.text }}</span>
            @if (k.link === '/review') { <small>{{ progress.due().length ? progress.due().length + ' waiting for you' : 'Nothing waiting today' }}</small> }
          </a></div>
        }
      </div>
    </div>
  `,
})
export class PracticeComponent {
  readonly missions = missions;
  readonly scenarios = scenarios;
  readonly progress = inject(ProgressService);
  readonly more = [
    { link: '/review', icon: 'repeat', title: 'Smart review', text: 'Questions you missed come back after a day, then three, then seven, until they stick.' },
    { link: '/quiz', icon: 'help', title: 'Mixed quiz', text: 'Ten questions from anywhere on the map.' },
    { link: '/labs', icon: 'flask', title: 'Labs', text: 'Turn a cipher wheel, flip bits, and agree on a secret in public.' },
  ];
}
