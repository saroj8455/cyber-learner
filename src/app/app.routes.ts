import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, Router, Routes, UrlSegment } from '@angular/router';
import { LoadingService } from './core/loading.service';
import { lessons } from './data/lessons';
import { defences } from './data/defences';
import { missions } from './data/missions';
import { paths } from './data/paths';
import { scenarios } from './data/scenarios';

const site = (name: string) => `${name} · Cyber Learner`;
const lessonRoute = {
  // An unknown lesson id falls through to the "not found" page.
  canMatch: [(_: unknown, url: UrlSegment[]) => lessons.some((l) => l.id === url[1].path)],
  title: (r: ActivatedRouteSnapshot) => site(lessons.find((l) => l.id === r.params['id'])!.title),
  loadComponent: () => import('./pages/lesson.component').then((m) => m.LessonComponent),
};

/** A page for one thing out of a list. An unknown id falls through to "not found". */
const oneOf = (list: { id: string; title: string }[]) => ({
  canMatch: [(_: unknown, url: UrlSegment[]) => list.some((x) => x.id === url[1].path)],
  title: (r: ActivatedRouteSnapshot) => site(list.find((x) => x.id === r.params['id'])!.title),
});

/** While the server is working, no link, Back button or typed address leaves the page. The change happens afterwards. */
const waitForServer = () => !inject(Router).navigated || inject(LoadingService).idle();

const pages: Routes = [
  { path: '', pathMatch: 'full', title: site('Line map'), loadComponent: () => import('./pages/home.component').then((m) => m.HomeComponent) },
  { path: 'lesson/:id', ...lessonRoute },
  { path: 'lesson/:id/:step', ...lessonRoute },
  { path: 'labs', title: site('Labs'), loadComponent: () => import('./pages/labs.component').then((m) => m.LabsComponent) },
  { path: 'quiz', title: site('Quiz'), loadComponent: () => import('./pages/quiz.component').then((m) => m.QuizComponent) },
  { path: 'incidents', title: site('Incidents'), loadComponent: () => import('./pages/incidents.component').then((m) => m.IncidentsComponent) },
  { path: 'defend', title: site('Defend'), loadComponent: () => import('./pages/defend.component').then((m) => m.DefendComponent) },
  { path: 'defend/:id', ...oneOf(defences), loadComponent: () => import('./pages/defence.component').then((m) => m.DefenceComponent) },
  { path: 'practice', title: site('Practice'), loadComponent: () => import('./pages/practice.component').then((m) => m.PracticeComponent) },
  { path: 'mission/:id', ...oneOf(missions), loadComponent: () => import('./pages/mission.component').then((m) => m.MissionComponent) },
  { path: 'simulator/:id', ...oneOf(scenarios), loadComponent: () => import('./pages/simulator.component').then((m) => m.SimulatorComponent) },
  { path: 'review', title: site('Smart review'), loadComponent: () => import('./pages/review.component').then((m) => m.ReviewComponent) },
  { path: 'paths', title: site('Learning paths'), loadComponent: () => import('./pages/paths.component').then((m) => m.PathsComponent) },
  { path: 'certificate/:id', ...oneOf(paths), loadComponent: () => import('./pages/certificate.component').then((m) => m.CertificateComponent) },
  { path: 'account', title: site('Account'), loadComponent: () => import('./pages/account.component').then((m) => m.AccountComponent) },
  { path: 'class', title: site('My classes'), loadComponent: () => import('./pages/class.component').then((m) => m.ClassComponent) },
  { path: '**', title: site('Not found'), loadComponent: () => import('./pages/not-found.component').then((m) => m.NotFoundComponent) },
];

export const routes: Routes = [{ path: '', canActivateChild: [waitForServer], runGuardsAndResolvers: 'always', children: pages }];
