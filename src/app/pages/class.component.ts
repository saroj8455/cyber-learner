import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { AccountService, Member, Taught, api } from '../core/account.service';
import { items } from '../core/items';
import { lessons } from '../data/lessons';
import { missions } from '../data/missions';
import { scenarios } from '../data/scenarios';
import { IconComponent } from '../shared/icon.component';
import { PageHeadComponent } from '../shared/page-head.component';

@Component({
  selector: 'app-class',
  standalone: true,
  imports: [DatePipe, FormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatInputModule, IconComponent, PageHeadComponent],
  template: `
    <app-page-head icon="class" heading="My classes" lead="See who is moving, who is stuck, and which questions to talk about next." />
    <div class="container-xl px-3 px-lg-4 py-4">
      @if (!account.ready()) { <p class="lead">One moment</p> }
      @else if (!account.teaches()) { <h2>This page is for teachers</h2><p class="lead">Sign in with a teacher account to run a class.</p><a mat-flat-button color="primary" routerLink="/account"><app-icon name="login" />Go to sign in</a> }
      @else {
        @for (c of view(); track c.id) {
          <section class="panel mb-4">
            <div class="d-flex flex-wrap align-items-center gap-3 mb-3"><h2 class="mb-0 flex-grow-1">{{ c.name }}</h2>
              <p class="join mb-0">Students join with <b>{{ c.code }}</b></p>
              <button mat-button class="danger" (click)="removing() === c.id ? act('DELETE', 'classes/' + c.id) : removing.set(c.id)"><app-icon name="trash" />{{ removing() === c.id ? 'Yes, delete this class' : 'Delete class' }}</button></div>
            @if (c.rows.length) {
              <div class="table-wrap" tabindex="0" role="region" [attr.aria-label]="'Students in ' + c.name"><table>
                <thead><tr><th scope="col">Student</th><th scope="col">Lessons</th><th scope="col">Missions</th><th scope="col">Incidents</th><th scope="col">Quiz</th><th scope="col">Last step</th><th><span class="visually-hidden">Actions</span></th></tr></thead>
                <tbody>@for (m of c.rows; track m.id) {
                  <tr><th scope="row">{{ m.name }}</th>
                    <td><div class="d-flex align-items-center gap-2"><span class="gauge"><i class="proof" [style.width.%]="(100 * m.lessons) / total.lesson"></i></span>{{ m.lessons }}/{{ total.lesson }}</div></td>
                    <td>{{ m.missions }}/{{ total.mission }}</td><td>{{ m.incidents }}/{{ total.incident }}@if (m.score !== null) {, best {{ m.score }}}</td><td>{{ m.quiz === null ? 'Not yet' : m.quiz / 10 + '/10' }}</td>
                    <td>{{ m.last ? (m.last | date: 'd MMM') : 'Not started' }}</td>
                    <td><button mat-button [attr.aria-label]="'Remove ' + m.name" (click)="act('DELETE', 'classes/' + c.id + '/members/' + m.id)">Remove</button></td></tr>
                }</tbody></table></div>
              @if (c.hard.length) {
                <h3 class="mt-4"><app-icon name="target" />Worth going through together</h3>
                <ul class="visits">@for (h of c.hard; track h.item.key) { <li><a [routerLink]="h.item.link"><app-icon [name]="h.item.icon" />{{ h.item.title }}<span class="ms-auto">{{ h.count }} {{ h.count === 1 ? 'student' : 'students' }} missed this</span></a></li> }</ul>
              }
            } @else { <p class="lead mb-0">Nobody here yet. Give your students the code; they enter it on their account page.</p> }
          </section>
        }
        <form class="d-flex flex-wrap align-items-center gap-2" (ngSubmit)="create()">
          <mat-form-field class="find" appearance="outline" subscriptSizing="dynamic"><mat-label>Name of a new class</mat-label><input matInput name="title" id="new-class" maxlength="60" autocomplete="off" [(ngModel)]="title"></mat-form-field>
          <button mat-flat-button color="primary" type="submit" [disabled]="!title().trim()"><app-icon name="plus" />Create class</button>
        </form>
        <p class="problem mt-3" role="alert">{{ problem() }}</p>
      }
    </div>
  `,
})
export class ClassComponent {
  readonly account = inject(AccountService);
  readonly classes = signal<Taught[]>([]);
  readonly title = signal('');
  readonly problem = signal('');
  /** Class waiting for a second click before it is deleted. */
  readonly removing = signal('');
  readonly total: Record<string, number> = { lesson: lessons.length, mission: missions.length, incident: scenarios.length };

  readonly view = computed(() => this.classes().map((c) => {
    const missed = new Map<string, number>();
    c.members.flatMap((m) => m.hard).forEach((l) => missed.set(l, (missed.get(l) ?? 0) + 1));
    return {
      ...c, rows: c.members.map((m) => this.row(m)),
      hard: [...missed].map(([l, count]) => ({ item: items[`lesson:${l}`], count })).filter((h) => h.item).sort((a, b) => b.count - a.count).slice(0, 5),
    };
  }));

  constructor() { effect(() => { if (this.account.teaches()) this.act('GET', 'classes'); }, { allowSignalWrites: true }); }

  async act(method: string, path: string, body?: unknown): Promise<void> {
    this.problem.set(''); this.removing.set('');
    try { this.classes.set(await api<Taught[]>(method, path, body)); } catch (e) { this.problem.set((e as Error).message); }
  }
  async create(): Promise<void> { await this.act('POST', 'classes', { name: this.title().trim() }); if (!this.problem()) this.title.set(''); }

  private row(m: Member) {
    const keys = Object.keys(m.done).filter((k) => items[k]), n = (kind: string) => keys.filter((k) => k.startsWith(kind)).length;
    const scores = keys.filter((k) => k.startsWith('incident')).map((k) => m.done[k] ?? 0);
    return { id: m.id, name: m.name, last: m.last, lessons: n('lesson'), missions: n('mission'), incidents: n('incident'), score: scores.length ? Math.max(...scores) : null, quiz: m.done['quiz:best'] ?? null };
  }
}
