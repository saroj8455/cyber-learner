import { Component, computed, effect, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { RouterLink } from '@angular/router';
import { items } from '../core/items';
import { defences } from '../data/defences';
import { Step } from '../data/model';
import { CodeBlockComponent } from '../shared/code-block.component';
import { IconComponent } from '../shared/icon.component';
import { PageHeadComponent } from '../shared/page-head.component';
import { SceneComponent } from '../shared/scene.component';

type Language = 'node' | 'plain' | 'proxy';
const step = (s: Partial<Step>): Step => ({ title: '', body: '', ...s });

@Component({
  selector: 'app-defence',
  standalone: true,
  imports: [RouterLink, MatButtonModule, MatButtonToggleModule, CodeBlockComponent, IconComponent, PageHeadComponent, SceneComponent],
  template: `
    <app-page-head [icon]="topic().icon" [heading]="topic().title" [lead]="topic().blurb">
      <p class="crumb mb-1"><a routerLink="/defend">Defend</a> / {{ at() + 1 }} of {{ total }}</p>
    </app-page-head>
    <div class="container-xl px-3 px-lg-4 py-4">
      <mat-button-toggle-group class="sides mb-4" aria-label="Show" hideSingleSelectionIndicator [value]="side()" (change)="side.set($event.value)">
        <mat-button-toggle value="attack" data-side="attack"><app-icon name="bug" /> The attack</mat-button-toggle>
        <mat-button-toggle value="fix" data-side="fix"><app-icon name="shield" /> The fix</mat-button-toggle>
      </mat-button-toggle-group>

      <div class="row g-4 mb-4">
        <div class="col-lg-7 order-1"><app-scene class="stage" [lesson]="topic()" [step]="scene()" /></div>
        <section class="col-lg-5 text" aria-live="polite">
          @for (s of [view()]; track s) { <div class="arrive"><h2>{{ side() === 'attack' ? 'How it goes wrong' : 'How to stop it' }}</h2><p>{{ s.summary }}</p></div> }
        </section>
      </div>

      <h2>What travels over the network</h2>
      <div class="traffic mb-4" [class.fixed]="side() === 'fix'" tabindex="0" role="region" aria-label="Network traffic">
        @for (w of view().wire; track $index) { <div [class]="w.mark ?? ''"><code>{{ w.text || ' ' }}</code>@if (w.note) { <span>{{ w.note }}</span> }</div> }
      </div>

      <div class="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-2">
        <h2 class="mb-0">{{ side() === 'attack' ? 'Code with the hole' : 'Code without it' }}</h2>
        @if (side() === 'fix') {
          <mat-button-toggle-group aria-label="Language" hideSingleSelectionIndicator [value]="shown()" (change)="language.set($event.value)">
            <mat-button-toggle value="node">Node.js</mat-button-toggle><mat-button-toggle value="plain" data-language="plain">Any language</mat-button-toggle>
            @if (topic().proxy) { <mat-button-toggle value="proxy">nginx</mat-button-toggle> }
          </mat-button-toggle-group>
        }
      </div>
      <app-code-block class="d-block mb-4" [step]="code()" />

      <div class="row g-4">
        <section class="col-lg-6"><div class="panel h-100"><h2>Rules for any language</h2>
          <ul class="ticks rules">@for (r of topic().rules; track r) { <li><app-icon name="done" /><span>{{ r }}</span></li> }</ul>
          <h3 class="mt-4">Lessons that go with it</h3>
          <ul class="visits">@for (l of related(); track l.key) { <li><a [routerLink]="l.link"><app-icon [name]="l.icon" />{{ l.title }}<app-icon class="ms-auto" name="next" /></a></li> }</ul></div></section>
        <section class="col-lg-6"><h2>Test your own server</h2>
          <p>Only test systems that belong to you, or that you have permission to test.</p>
          <app-code-block [step]="check()" /></section>
      </div>

      <div class="d-flex justify-content-between gap-2 pt-4">
        @if (before(); as b) { <a mat-stroked-button [routerLink]="['/defend', b.id]"><app-icon name="back" />{{ b.title }}</a> } @else { <span></span> }
        @if (after(); as a) { <a mat-flat-button color="primary" [routerLink]="['/defend', a.id]">{{ a.title }}<app-icon name="next" /></a> }
        @else { <a mat-flat-button color="primary" routerLink="/defend">All topics<app-icon name="shield" /></a> }
      </div>
    </div>
  `,
})
export class DefenceComponent {
  readonly id = input.required<string>();
  readonly total = defences.length;
  readonly at = computed(() => defences.findIndex((d) => d.id === this.id()));
  readonly topic = computed(() => defences[this.at()]);
  readonly before = computed(() => defences[this.at() - 1]);
  readonly after = computed(() => defences[this.at() + 1]);
  readonly side = signal<'attack' | 'fix'>('attack');
  readonly view = computed(() => this.topic()[this.side()]);
  readonly scene = computed(() => step(this.view().scene));
  readonly related = computed(() => this.topic().lessons.map((l) => items[`lesson:${l}`]));

  readonly language = signal<Language>('node');
  /** Not every topic has a proxy setting. */
  readonly shown = computed<Language>(() => (this.language() === 'proxy' && !this.topic().proxy ? 'node' : this.language()));
  readonly code = computed(() => {
    const t = this.topic();
    if (this.side() === 'attack') return step({ code: t.attack.node, file: 'Node.js with Express. Vulnerable: do not use', nocopy: true });
    if (this.shown() === 'plain') return step({ code: t.plain, file: 'The same steps for any language' });
    return this.shown() === 'proxy' ? step({ code: t.proxy, file: 'nginx' }) : step({ code: t.fix.node, file: 'Node.js with Express' });
  });
  readonly check = computed(() => step(this.topic().test));

  constructor() { effect(() => { this.id(); this.side.set('attack'); }, { allowSignalWrites: true }); }
}
