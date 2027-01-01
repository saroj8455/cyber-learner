import { Injectable, NgZone, inject } from '@angular/core';

/**
 * Gate for the Motion library (MIT licence, https://motion.dev).
 * Animations run outside Angular's zone, or every frame would trigger change detection,
 * and do not run at all for readers who ask their system for reduced motion.
 */
@Injectable({ providedIn: 'root' })
export class MotionService {
  private readonly zone = inject(NgZone);
  private readonly query = matchMedia('(prefers-reduced-motion: reduce)');

  get still(): boolean { return this.query.matches; }

  run(play: () => void): void {
    if (!this.still) this.zone.runOutsideAngular(play);
  }
}
