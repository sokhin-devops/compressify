import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { EmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink, TranslocoPipe, EmptyStateComponent],
  template: `
    <div class="app-card">
      <app-empty-state
        icon="pi pi-compass"
        [title]="'notFound.title' | transloco"
        [description]="'notFound.text' | transloco"
      >
        <a action routerLink="/" class="font-medium text-app-primary-strong">
          {{ 'notFound.home' | transloco }}
        </a>
      </app-empty-state>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class NotFoundComponent {}
