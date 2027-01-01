import { AfterViewInit, Directive, ElementRef, OnDestroy, inject, input } from '@angular/core';
import { animate, inView } from 'motion';
import { MotionService } from '../core/motion.service';

/** Rises into place the first time it scrolls into view. The value is a delay in seconds. */
@Directive({ selector: '[appReveal]', standalone: true })
export class RevealDirective implements AfterViewInit, OnDestroy {
  readonly appReveal = input<number | ''>('');
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly motion = inject(MotionService);
  private stop?: () => void;

  ngAfterViewInit(): void {
    this.motion.run(() => {
      this.el.style.opacity = '0';
      this.stop = inView(this.el, () => {
        animate(this.el, { opacity: [0, 1], y: [22, 0] }, { duration: 0.55, delay: this.appReveal() || 0, ease: [0.2, 0.7, 0.2, 1] })
          .then(() => { this.el.style.opacity = this.el.style.transform = ''; });
        this.stop?.();
      });
    });
  }

  ngOnDestroy(): void { this.stop?.(); }
}
