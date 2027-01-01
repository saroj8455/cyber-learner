import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { checkHeaders } from '../core/header-check';
import { defences } from '../data/defences';
import { IconComponent } from '../shared/icon.component';
import { PageHeadComponent } from '../shared/page-head.component';
import { RevealDirective } from '../shared/reveal.directive';

const RISKY_REQUEST = `GET /orders HTTP/1.1
Host: shop.example
Host: evil.example
X-Forwarded-For: 10.0.0.1
X-Role: admin
Content-Length: 13
Transfer-Encoding: chunked`;
const RISKY_RESPONSE = `HTTP/1.1 200 OK
Server: nginx/1.18.0
X-Powered-By: Express
Set-Cookie: sessionid=1042; Path=/
Access-Control-Allow-Origin: *
Access-Control-Allow-Credentials: true
Content-Type: text/html`;
const SAFE_RESPONSE = `HTTP/1.1 200 OK
Set-Cookie: __Host-sid=9fK2xQ7; Path=/; HttpOnly; Secure; SameSite=Lax
Content-Security-Policy: default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'
X-Content-Type-Options: nosniff
Strict-Transport-Security: max-age=31536000
Content-Type: text/html`;

@Component({
  selector: 'app-defend',
  standalone: true,
  imports: [FormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatInputModule, IconComponent, PageHeadComponent, RevealDirective],
  template: `
    <app-page-head icon="shield" heading="Defend" lead="Headers, cookies and traffic: how they are abused, and code that stops it in Node.js or any other language." />
    <div class="container-xl px-3 px-lg-4 py-4">
      <p class="motto"><app-icon name="alert" /><span><b>One rule explains most of this page:</b> everything in a request was written by the sender. Headers, cookies and addresses are claims until your server has checked them.</span></p>

      <div class="row g-3 mb-5">
        @for (d of defences; track d.id; let i = $index) {
          <div class="col-sm-6 col-lg-4"><a class="tile" [appReveal]="(i % 3) * 0.06" [routerLink]="['/defend', d.id]">
            <span class="plate"><app-icon [name]="d.icon" /></span><b>{{ d.title }}</b><span>{{ d.blurb }}</span>
          </a></div>
        }
      </div>

      <section id="checker" class="row g-4">
        <div class="col-lg-5">
          <h2 class="group"><app-icon name="search" />Header checker</h2>
          <p>Paste the headers of a request or an answer. They are checked in this page and not sent anywhere. Remove real cookies and tokens first, as a matter of habit.</p>
          <mat-form-field appearance="outline" class="w-100 paste"><mat-label>Headers</mat-label>
            <textarea matInput id="headers" rows="9" spellcheck="false" maxlength="50000" [(ngModel)]="text"></textarea></mat-form-field>
          <div class="d-flex flex-wrap gap-2">
            <button mat-stroked-button id="try-request" (click)="text.set(request)">Risky request</button>
            <button mat-stroked-button id="try-response" (click)="text.set(response)">Risky answer</button>
            <button mat-stroked-button id="try-safe" (click)="text.set(safe)">Safe answer</button>
          </div>
        </div>
        <div class="col-lg-7" aria-live="polite">
          @if (report().kind === 'nothing') {
            <div class="calm"><app-icon name="search" /><h2>Nothing to check yet</h2><p class="lead">Each header goes on its own line, as Name: value.</p></div>
          } @else {
            <h3>{{ report().kind === 'request' ? 'This is a request' : 'This is an answer from a server' }}</h3>
            <ul class="findings">
              @for (f of report().findings; track $index) {
                <li [class]="f.level"><app-icon [name]="icons[f.level]" />
                  <div><b>{{ f.header }}</b><p>{{ f.text }}</p>@if (f.fix) { <p class="fix">{{ f.fix }}</p> }
                    @if (f.topic) { <a [routerLink]="['/defend', f.topic]">{{ titles[f.topic] }}</a> }</div></li>
              }
            </ul>
          }
        </div>
      </section>
    </div>
  `,
})
export class DefendComponent {
  readonly defences = defences;
  readonly titles = Object.fromEntries(defences.map((d) => [d.id, d.title]));
  readonly icons = { bad: 'alert', warn: 'eye', good: 'done' };
  readonly request = RISKY_REQUEST;
  readonly response = RISKY_RESPONSE;
  readonly safe = SAFE_RESPONSE;
  readonly text = signal(RISKY_RESPONSE);
  readonly report = computed(() => checkHeaders(this.text()));
}
