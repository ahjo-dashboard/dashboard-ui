import { Component } from '@angular/core';

@Component({
  selector: 'hybrid-poc',
  standalone: false,
  template: `
    <div class="db-margin-05">
      <h5>Angular 22 / ngUpgrade proof of concept</h5>
      <p>Counter: {{ count }}</p>
      <button
        type="button"
        class="btn db-btn-prim"
        (click)="count = count + 1"
      >
        Increment
      </button>
    </div>
  `,
})
export class PocPageComponent {
  count = 0;
}
