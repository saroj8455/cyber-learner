import { Component, ElementRef, inject, input, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { Step } from '../data/model';
import { IconComponent } from './icon.component';

@Component({
  selector: 'app-code-block',
  standalone: true,
  imports: [MatButtonModule, MatSnackBarModule, IconComponent],
  template: `
    <section class="code">
      <div class="d-flex flex-wrap align-items-center gap-2">
        <app-icon [name]="step().file ? 'doc' : 'term'" /><span class="caption flex-grow-1 text-break">{{ step().file || 'Shell' }}</span>
        @if (step().script; as s) { <a mat-stroked-button [href]="'scripts/' + s" download><app-icon name="download" />Download {{ s }}</a> }
        @if (!step().nocopy) { <button mat-stroked-button id="copy" (click)="copy()"><app-icon name="copy" />Copy</button> }
      </div>
      <pre #source tabindex="0">{{ step().code }}</pre>
      @if (step().out) { <p class="mt-3 mb-0">Example output</p><pre class="out" tabindex="0">{{ step().out }}</pre> }
    </section>
  `,
})
export class CodeBlockComponent {
  readonly step = input.required<Step>();
  private readonly source = viewChild.required<ElementRef<HTMLElement>>('source');
  private readonly snack = inject(MatSnackBar);

  async copy(): Promise<void> {
    let message = 'Copied';
    try {
      await navigator.clipboard.writeText(this.step().code!);
    } catch { // no clipboard over plain http on a LAN address
      getSelection()?.selectAllChildren(this.source().nativeElement);
      message = 'Selected. Press Ctrl+C to copy.';
    }
    this.snack.open(message, undefined, { duration: 2500 });
  }
}
