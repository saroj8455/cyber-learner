import { ActivatedRouteSnapshot, Routes, UrlSegment } from '@angular/router';
import { lessons } from './data/lessons';

const site = (name: string) => `${name} · Cyber Learner`;
const lessonRoute = {
  // An unknown lesson id falls through to the "not found" page.
  canMatch: [(_: unknown, url: UrlSegment[]) => lessons.some((l) => l.id === url[1].path)],
  title: (r: ActivatedRouteSnapshot) => site(lessons.find((l) => l.id === r.params['id'])!.title),
  loadComponent: () => import('./pages/lesson.component').then((m) => m.LessonComponent),
};

export const routes: Routes = [
  { path: '', pathMatch: 'full', title: site('Line map'), loadComponent: () => import('./pages/home.component').then((m) => m.HomeComponent) },
  { path: 'lesson/:id', ...lessonRoute },
  { path: 'lesson/:id/:step', ...lessonRoute },
  { path: 'labs', title: site('Labs'), loadComponent: () => import('./pages/labs.component').then((m) => m.LabsComponent) },
  { path: 'quiz', title: site('Quiz'), loadComponent: () => import('./pages/quiz.component').then((m) => m.QuizComponent) },
  { path: 'incidents', title: site('Incidents'), loadComponent: () => import('./pages/incidents.component').then((m) => m.IncidentsComponent) },
  { path: '**', title: site('Not found'), loadComponent: () => import('./pages/not-found.component').then((m) => m.NotFoundComponent) },
];
