import { Component, computed, inject, input, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { animate } from 'motion';
import { shuffle } from '../core/lib';
import { MotionService } from '../core/motion.service';
import { Quiz } from '../data/model';
import { IconComponent } from './icon.component';

@Component({
  selector: 'app-question',
  standalone: true,
  imports: [MatButtonModule, IconComponent],
  template: `
    <h2>{{ quiz()[0] }}</h2>
    <div class="options d-grid gap-2 my-3">
      @for (o of options(); track o) {
        <button mat-stroked-button #b [disabled]="picked() !== null" [class.right]="picked() !== null && o === quiz()[1]"
          [class.wrong]="picked() === o && o !== quiz()[1]" (click)="pick(o, b._elementRef.nativeElement)">{{ o }}</button>
      }
    </div>
    <div role="status">
      @if (picked() !== null) {
        <p class="verdict mb-0" [class.good]="picked() === quiz()[1]"><app-icon [name]="picked() === quiz()[1] ? 'done' : 'x'" />
          <span><b>{{ picked() === quiz()[1] ? 'Correct.' : 'Not quite.' }}</b> {{ quiz()[4] }}</span></p>
      }
    </div>
  `,
})
export class QuestionComponent {
  readonly quiz = input.required<Quiz>();
  readonly answered = output<boolean>();
  readonly options = computed(() => shuffle(this.quiz().slice(1, 4)));
  private readonly motion = inject(MotionService);
  private readonly choice = signal<{ quiz: Quiz; option: string } | null>(null);
  /** An answer counts only for the question it was given to, so a new question starts fresh. */
  readonly picked = computed(() => (this.choice()?.quiz === this.quiz() ? this.choice()!.option : null));

  pick(option: string, button: HTMLElement): void {
    const correct = option === this.quiz()[1];
    this.choice.set({ quiz: this.quiz(), option });
    this.motion.run(() => correct
      ? animate(button, { scale: [1, 1.03, 1] }, { duration: 0.35 })
      : animate(button, { x: [0, -7, 6, -4, 3, 0] }, { duration: 0.4 }));
    this.answered.emit(correct);
  }
}
