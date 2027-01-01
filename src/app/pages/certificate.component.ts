import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { AccountService } from '../core/account.service';
import { items } from '../core/items';
import { ProgressService } from '../core/progress.service';
import { finishedOn, pathProgress, paths } from '../data/paths';
import { IconComponent } from '../shared/icon.component';
import { PageHeadComponent } from '../shared/page-head.component';

@Component({
  selector: 'app-certificate',
  standalone: true,
  imports: [DatePipe, FormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatInputModule, IconComponent, PageHeadComponent],
  template: `
    <app-page-head class="no-print" icon="medal" heading="Certificate" [lead]="path().title" [color]="path().color" />
    <div class="container-xl px-3 px-lg-4 py-4">
      @if (date(); as d) {
        <div class="no-print d-flex flex-wrap align-items-center gap-3 mb-4">
          <mat-form-field class="find" appearance="outline" subscriptSizing="dynamic"><mat-label>Name on the certificate</mat-label><input matInput id="holder" maxlength="60" autocomplete="name" [(ngModel)]="name"></mat-form-field>
          <button mat-flat-button color="primary" (click)="print()"><app-icon name="print" />Print or save as PDF</button>
        </div>
        <article class="certificate" [style.--c]="path().color">
          <header><img src="favicon.svg" alt="" width="40" height="40"><b>Cyber Learner</b><app-icon class="ms-auto" [name]="path().icon" /></header>
          <div class="stripe"><i [style.background]="path().color"></i></div>
          <div class="inside">
            <p class="mb-1">This certifies that</p>
            <p class="holder">{{ name().trim() || 'Your name' }}</p>
            <p class="mb-1">travelled the whole path</p>
            <p class="route">{{ path().title }}</p>
            <p>{{ count('lesson') }} lessons@if (count('mission')) {, {{ count('mission') }} terminal missions}@if (count('incident')) {, {{ count('incident') }} simulated incidents}. Finished on {{ d | date: 'd MMMM y' }}.</p>
            <div class="beads" aria-hidden="true">@for (i of path().items; track i) { <i class="past"><app-icon [name]="items[i].icon" /></i> }</div>
            <p class="small mb-0">A record of self-study. It is not an accredited qualification.</p>
          </div>
        </article>
      } @else {
        <h2>Not quite there yet</h2>
        <p class="lead">You have finished {{ finished() }} of {{ path().items.length }} stops on this path.</p>
        <a mat-flat-button color="primary" routerLink="/paths"><app-icon name="route" />Back to your paths</a>
      }
    </div>
  `,
})
export class CertificateComponent {
  readonly id = input.required<string>();
  readonly items = items;
  readonly path = computed(() => paths.find((p) => p.id === this.id())!);
  private readonly progress = inject(ProgressService);
  readonly date = computed(() => finishedOn(this.path(), this.progress.state()));
  readonly finished = computed(() => pathProgress(this.path(), this.progress.state()));
  readonly name = signal('');

  constructor() {
    const account = inject(AccountService);
    effect(() => { const u = account.user(); if (u) this.name.update((n) => n || u.name); }, { allowSignalWrites: true });
  }
  count(kind: string): number { return this.path().items.filter((i) => i.startsWith(kind)).length; }
  print(): void { window.print(); }
}
