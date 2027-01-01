import { Component, ElementRef, effect, inject, input } from '@angular/core';
import { createElement } from 'lucide';
import { icons } from '../core/icons';

/** Decorative icon that follows the text size and colour. Put the meaning in nearby text or an aria-label. */
@Component({ selector: 'app-icon', standalone: true, template: '', host: { 'aria-hidden': 'true' } })
export class IconComponent {
  readonly name = input.required<string>();

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    effect(() => host.replaceChildren(createElement(icons[this.name()])));
  }
}
