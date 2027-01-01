import { Component, ElementRef, Injector, afterNextRender, inject, input, output, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { USER, World, complete, exec } from '../core/shell';
import { IconComponent } from './icon.component';

interface Entry { prompt: string; line: string; out: string; err: string }
const KEEP = 200; // lines of output shown per command

/** Screen and keyboard for the make-believe server in core/shell.ts. */
@Component({
  selector: 'app-terminal',
  standalone: true,
  imports: [MatButtonModule, IconComponent],
  template: `
    <section class="terminal" aria-label="Practice terminal">
      <header class="d-flex align-items-center gap-2"><app-icon name="prompt" /><span class="flex-grow-1">{{ world().host }}, simulated</span>
        <button mat-button (click)="again.emit()"><app-icon name="replay" />Start over</button></header>
      <div class="screen" #screen tabindex="0" role="log" aria-label="Terminal output" (mouseup)="focusUnlessSelecting()">
        <p class="tip">Type help to see what you can use. Tab finishes names, and the arrow keys bring back earlier commands.</p>
        @for (e of entries(); track $index) {
          <div><span class="prompt">{{ e.prompt }}</span> {{ e.line }}</div>
          @if (e.out) { <pre>{{ e.out }}</pre> }
          @if (e.err) { <pre class="err">{{ e.err }}</pre> }
        }
      </div>
      <form class="d-flex align-items-center gap-2" (submit)="$event.preventDefault(); enter()">
        <label class="prompt" for="cmd">{{ prompt() }}</label>
        <input #box id="cmd" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="400" (keydown)="key($event)">
        <button mat-icon-button type="submit" aria-label="Run command"><app-icon name="next" /></button>
      </form>
    </section>
  `,
})
export class TerminalComponent {
  readonly world = input.required<World>();
  /** Sent after every command, once the world has changed. */
  readonly ran = output<void>();
  readonly again = output<void>();
  readonly entries = signal<Entry[]>([]);
  readonly prompt = signal(`${USER}@web-1:~$`);
  private readonly box = viewChild.required<ElementRef<HTMLInputElement>>('box');
  private readonly screen = viewChild.required<ElementRef<HTMLElement>>('screen');
  private readonly injector = inject(Injector);
  private back = 0;

  reset(): void { this.entries.set([]); this.back = 0; this.prompt.set(this.where()); }

  /** Put a command on the line for the learner to read and run. */
  fill(line: string): void { const box = this.box().nativeElement; box.value = line; box.focus(); }

  enter(): void {
    const box = this.box().nativeElement, line = box.value, prompt = this.where();
    box.value = ''; this.back = 0;
    const r = exec(this.world(), line), cut = (s: string) => { const l = s.replace(/\n$/, '').split('\n'); return l.length > KEEP ? [...l.slice(0, KEEP), `... ${l.length - KEEP} more lines`].join('\n') : l.join('\n'); };
    this.show(r.clear ? null : { prompt, line, out: cut(r.out), err: cut(r.err) });
    this.prompt.set(this.where());
    this.ran.emit();
  }

  key(e: KeyboardEvent): void {
    const box = this.box().nativeElement, past = this.world().history;
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      this.back = Math.min(past.length, Math.max(0, this.back + (e.key === 'ArrowUp' ? 1 : -1)));
      box.value = this.back ? past[past.length - this.back] : '';
    } else if (e.key === 'Tab' && !e.shiftKey && box.value.trim()) { // on an empty line Tab still moves on, so the keyboard is never trapped
      e.preventDefault();
      const c = complete(this.world(), box.value);
      box.value = c.line;
      if (c.choices.length) this.show({ prompt: this.where(), line: c.line, out: c.choices.join('  '), err: '' });
    }
  }

  focusUnlessSelecting(): void { if (!getSelection()?.toString()) this.box().nativeElement.focus({ preventScroll: true }); }

  private where(): string { return `${USER}@${this.world().host}:${this.world().cwd.replace(/^\/home\/deploy/, '~')}$`; }
  private show(e: Entry | null): void {
    this.entries.update((all) => (e ? [...all.slice(-80), e] : []));
    afterNextRender(() => { const s = this.screen().nativeElement; s.scrollTop = s.scrollHeight; }, { injector: this.injector });
  }
}
