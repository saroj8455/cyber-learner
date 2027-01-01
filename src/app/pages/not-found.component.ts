import { Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../shared/icon.component';
import { PageHeadComponent } from '../shared/page-head.component';

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [RouterLink, MatButtonModule, IconComponent, PageHeadComponent],
  template: `
    <app-page-head icon="works" heading="No such stop" lead="That page does not exist, or the line has moved." />
    <div class="container-xl px-3 px-lg-4 py-4">
      <div class="dead-end" aria-hidden="true"><span><app-icon name="train" /></span><i></i></div>
      <a mat-flat-button color="primary" routerLink="/"><app-icon name="map" />Open the line map</a>
    </div>
  `,
})
export class NotFoundComponent {}
