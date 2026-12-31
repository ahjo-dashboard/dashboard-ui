# AngularJS + Angular proof of concept

This Angular 22 workspace is loaded by the existing Grunt application. AngularJS 1.5.11 and UI-Router 0.2.18 remain the host runtime and router.

## Run locally

1. If needed, install the repository-root dependencies with `npm install`. Then start the legacy host with `npm exec -- grunt serve`. This uses the repository-local Grunt executable, serves `app/index.html` on port 9000, and clears `.tmp` during startup.
2. In a second terminal, from the repository root, run `npm --prefix angular install`, then `npm --prefix angular run watch`. The `watch` script belongs to the Angular workspace (not the repository root) and emits bundles to `.tmp/angular/browser`.
3. Open `http://localhost:9000/#/info`. The Info route renders the downgraded Angular component.

Use the Grunt host rather than `ng serve`; the proof of concept relies on the existing AngularJS entry point and router.

`npm --prefix angular run build` creates the same development bundles without watch mode. Production packaging is intentionally out of scope.
