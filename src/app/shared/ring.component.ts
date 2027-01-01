import { AfterViewInit, Component, ElementRef, inject, input } from '@angular/core';
import { animate } from 'motion';
import { MotionService } from '../core/motion.service';

/** A score as a ring that turns into place. */
@Component({
  selector: 'app-ring',
  standalone: true,
  template: `
    <svg class="ring" viewBox="0 0 200 200" role="img" [attr.aria-label]="percent() + (label() ? ' ' + label() : ' percent')">
      <circle cx="100" cy="100" r="84" /><circle class="arc" cx="100" cy="100" r="84" pathLength="1" [attr.stroke-dasharray]="percent() / 100 + ' 1'" transform="rotate(-90 100 100)" />
      <text x="100" [attr.y]="label() ? 108 : 118">{{ percent() }}{{ label() ? '' : '%' }}</text>
      @if (label()) { <text class="unit" x="100" y="136">{{ label() }}</text> }
    </svg>
  `,
})
export class RingComponent implements AfterViewInit {
  readonly percent = input.required<number>();
  readonly label = input('');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly motion = inject(MotionService);

  ngAfterViewInit(): void {
    this.motion.run(() => animate(this.host.querySelector('svg')!, { rotate: [-120, 0], opacity: [0, 1] }, { duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }));
  }
}
