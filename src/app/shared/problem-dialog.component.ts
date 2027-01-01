import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { Problem } from '../core/problems';
import { IconComponent } from './icon.component';

@Component({
  selector: 'app-problem-dialog',
  standalone: true,
  imports: [MatButtonModule, MatDialogModule, IconComponent],
  template: `
    <div class="problem-dialog">
      <div class="stripe" aria-hidden="true"><i></i></div>
      <div class="d-flex gap-3 p-4 pb-3">
        <span class="plate"><app-icon [name]="p.icon" /></span>
        <div>
          <h2 id="problem-title">{{ p.title }}</h2>
          <div id="problem-text"><p class="mb-2">{{ p.text }}</p>@if (p.tip) { <p class="tip mb-0">{{ p.tip }}</p> }</div>
          @if (p.code) { <p class="code-note mt-2 mb-0">{{ p.code }}</p> }
        </div>
      </div>
      <div class="d-flex flex-wrap justify-content-end gap-2 px-4 pb-4">
        @if (p.action) {
          <button mat-stroked-button [mat-dialog-close]="false">Close</button>
          <button mat-flat-button color="primary" class="first" [mat-dialog-close]="true"><app-icon [name]="p.action === 'Sign in' ? 'login' : 'replay'" />{{ p.action }}</button>
        } @else { <button mat-flat-button color="primary" class="first" [mat-dialog-close]="false">OK</button> }
      </div>
    </div>
  `,
})
export class ProblemDialogComponent {
  readonly p = inject<Problem>(MAT_DIALOG_DATA);
}
