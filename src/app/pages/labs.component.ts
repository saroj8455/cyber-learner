import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSliderModule } from '@angular/material/slider';
import { MatTabsModule } from '@angular/material/tabs';
import { bruteForceSeconds, caesar, flippedBits, humanTime, modpow, sha256 } from '../core/lib';
import { IconComponent } from '../shared/icon.component';
import { PageHeadComponent } from '../shared/page-head.component';

/** Places a number of seconds on the guessing-time scale, which grows by powers of ten. */
const scale = (seconds: number) => Math.min(100, Math.max(1, ((Math.log10(seconds) + 2) / 20) * 100));

@Component({
  selector: 'app-labs',
  standalone: true,
  imports: [FormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSliderModule, MatTabsModule, IconComponent, PageHeadComponent],
  template: `
    <app-page-head icon="flask" heading="Labs" lead="Small experiments. Everything runs in this page; nothing you type is sent or saved." />
    <div class="container-xl px-3 px-lg-4 py-4">
      <mat-tab-group class="labs" animationDuration="200ms" mat-stretch-tabs="false">
        <mat-tab>
          <ng-template mat-tab-label><app-icon class="me-2" name="shift" />Shift cipher</ng-template>
          <section class="row g-4 align-items-center">
            <div class="col-lg-6">
              <h2>Slide every letter along the alphabet</h2>
              <p>Julius Caesar is said to have used this. Turn the wheel, then see why 25 possible keys is not enough.</p>
              <mat-form-field appearance="outline" class="w-100"><mat-label>Message</mat-label><input matInput maxlength="80" [(ngModel)]="message"></mat-form-field>
              <div>Shift: <b>{{ shift() }}</b></div>
              <mat-slider class="slide" min="1" max="25"><input matSliderThumb aria-label="Shift" [(ngModel)]="shift"></mat-slider>
              <p class="result">{{ secret() }}</p>
              <button mat-stroked-button id="c-crack" [attr.aria-expanded]="cracking()" (click)="cracking.set(!cracking())"><app-icon name="key" />Try all 25 keys</button>
              @if (cracking()) { <ol id="c-all" class="mt-3 mb-0">@for (t of attempts(); track $index) { <li [class.hit]="$index + 1 === shift()">{{ t }}</li> }</ol> }
            </div>
            <div class="col-lg-6">
              <svg class="wheel" viewBox="-200 -200 400 400" role="img" [attr.aria-label]="'Cipher wheel: A becomes ' + letters[shift()]">
                <circle r="190" /><circle class="inner" r="140" /><circle class="hub" r="88" />
                @for (l of letters; track l; let i = $index) { <text [attr.transform]="'rotate(' + i * turn + ') translate(0 -165)'" [class.mark]="i === 0">{{ l }}</text> }
                <g class="disc" [style.transform]="'rotate(' + -shift() * turn + 'deg)'">
                  @for (l of letters; track l; let i = $index) { <text [attr.transform]="'rotate(' + i * turn + ') translate(0 -114)'" [class.mark]="i === shift()">{{ l }}</text> }
                </g>
                <text class="now" y="2">A → {{ letters[shift()] }}</text>
              </svg>
            </div>
          </section>
        </mat-tab>

        <mat-tab>
          <ng-template mat-tab-label><app-icon class="me-2" name="binary" />Avalanche</ng-template>
          <section class="row g-4">
            <div class="col-lg-6">
              <h2>Change one character, change half the bits</h2>
              <p>SHA-256 turns any text into 256 bits. Edit either text and compare.</p>
              <mat-form-field appearance="outline" class="w-100"><mat-label>First text</mat-label><input matInput [(ngModel)]="first"></mat-form-field>
              <mat-form-field appearance="outline" class="w-100"><mat-label>Second text</mat-label><input matInput [(ngModel)]="second"></mat-form-field>
              <p class="result mono">{{ hashA() }}</p>
              <p class="result mono mb-0">@for (c of hashB(); track $index) {<span [class.diff]="c !== hashA()[$index]">{{ c }}</span>}</p>
            </div>
            <div class="col-lg-6">
              <p class="big" aria-live="polite"><b>{{ flipped() }}</b> of 256 bits flipped</p>
              <div class="bits" aria-hidden="true">@for (f of bits(); track $index) { <i [class.on]="f" [style.transition-delay.ms]="($index % 32) * 8"></i> }</div>
              <p class="small mt-2 mb-0">Each square is one bit of the fingerprint. Yellow squares differ between the two.</p>
            </div>
          </section>
        </mat-tab>

        <mat-tab>
          <ng-template mat-tab-label><app-icon class="me-2" name="handshake" />Key exchange</ng-template>
          <section>
            <h2>Agree on a secret in public</h2>
            <p class="lead">A toy Diffie–Hellman exchange with p = 467 and g = 2. Real ones use enormous numbers or elliptic curves.</p>
            <div class="row g-3">
              <div class="col-md-4"><div class="side">
                <h3><app-icon name="person" />Ana</h3>
                <div>Private number: <b>{{ a() }}</b></div>
                <mat-slider class="slide" min="2" max="200"><input matSliderThumb aria-label="Ana’s private number" [(ngModel)]="a"></mat-slider>
                <p class="sum">{{ openB() }}<sup>{{ a() }}</sup> mod 467 =</p><p class="secret mb-0"><app-icon name="lock" />{{ secretA() }}</p>
              </div></div>
              <div class="col-md-4"><div class="side open">
                <h3><app-icon name="eye" />In the open</h3>
                <p>Anyone can read these two numbers.</p>
                <p class="wire">{{ openA() }}<app-icon name="next" /></p><p class="wire back mb-0"><app-icon name="back" />{{ openB() }}</p>
              </div></div>
              <div class="col-md-4"><div class="side">
                <h3><app-icon name="person" />Ben</h3>
                <div>Private number: <b>{{ b() }}</b></div>
                <mat-slider class="slide" min="2" max="200"><input matSliderThumb aria-label="Ben’s private number" [(ngModel)]="b"></mat-slider>
                <p class="sum">{{ openA() }}<sup>{{ b() }}</sup> mod 467 =</p><p class="secret mb-0"><app-icon name="lock" />{{ secretB() }}</p>
              </div></div>
            </div>
          </section>
        </mat-tab>

        <mat-tab>
          <ng-template mat-tab-label><app-icon class="me-2" name="gauge" />Guessing time</ng-template>
          <section>
            <h2>How long would every combination take?</h2>
            <p class="lead">At 10 billion guesses a second. Use a made-up example, not a real password.</p>
            <mat-form-field appearance="outline" class="find"><mat-label>Example</mat-label><input matInput autocomplete="off" spellcheck="false" [(ngModel)]="password"></mat-form-field>
            <p class="big" aria-live="polite"><b>{{ guessing() }}</b></p>
            <div class="meter" aria-hidden="true">
              <i [style.width.%]="reach()" [class.weak]="reach() < 35" [class.fair]="reach() >= 35 && reach() < 60"></i>
              @for (m of marks; track m.name) { <span [style.left.%]="m.at">{{ m.name }}</span> }
            </div>
            <p class="small mb-0">This is a best case. Real attackers start with leaked passwords and common patterns, so “Password1!” falls immediately whatever the sum says.</p>
          </section>
        </mat-tab>
      </mat-tab-group>
    </div>
  `,
})
export class LabsComponent {
  readonly letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
  readonly turn = 360 / 26;
  readonly message = signal('Meet me by the old clock');
  readonly shift = signal(3);
  readonly cracking = signal(false);
  readonly secret = computed(() => caesar(this.message(), this.shift()));
  readonly attempts = computed(() => Array.from({ length: 25 }, (_, i) => caesar(this.secret(), -(i + 1))));

  readonly first = signal('Pay Lin 10 coins');
  readonly second = signal('Pay Lin 19 coins');
  readonly hashA = computed(() => sha256(this.first()));
  readonly hashB = computed(() => sha256(this.second()));
  readonly bits = computed(() => flippedBits(this.hashA(), this.hashB()));
  readonly flipped = computed(() => this.bits().filter(Boolean).length);

  readonly a = signal(57);
  readonly b = signal(113);
  readonly openA = computed(() => modpow(2, this.a(), 467));
  readonly openB = computed(() => modpow(2, this.b(), 467));
  readonly secretA = computed(() => modpow(this.openB(), this.a(), 467));
  readonly secretB = computed(() => modpow(this.openA(), this.b(), 467));

  readonly password = signal('sunny42');
  readonly seconds = computed(() => (this.password() ? bruteForceSeconds(this.password()) : 0));
  readonly guessing = computed(() => (this.password() ? humanTime(this.seconds()) : 'Type something.'));
  readonly reach = computed(() => (this.password() ? scale(this.seconds()) : 0));
  readonly marks = [{ name: 'a second', at: scale(1) }, { name: 'a day', at: scale(86400) }, { name: 'a century', at: scale(3.156e9) }, { name: 'age of the universe', at: scale(4.35e17) }];
}
