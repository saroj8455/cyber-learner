import { ErrorHandler } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideRouter, withComponentInputBinding, withHashLocation } from '@angular/router';
import { AppComponent } from './app/app.component';
import { routes } from './app/app.routes';
import { AppErrorHandler } from './app/core/problem.service';

bootstrapApplication(AppComponent, {
  providers: [provideRouter(routes, withHashLocation(), withComponentInputBinding()), provideAnimationsAsync(), { provide: ErrorHandler, useClass: AppErrorHandler }],
}).catch((err) => console.error(err));
