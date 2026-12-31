# Angular 22 + AngularJS 1.5.11 ngUpgrade proof of concept

## Goal and PoC boundary

Prove that the existing AngularJS application can keep running on its current **AngularJS 1.5.11** runtime while one new page is implemented and rendered by Angular 22.

The PoC should not migrate existing business workflows, API clients, translations, Bootstrap, or the legacy route tree. Keep the existing UI-Router 0.2.18 as the sole URL/state owner for this first slice. Add only a thin AngularJS route/template adapter; the page UI and behavior belong to the Angular component.

This is the lowest-risk way to prove `UpgradeModule` and `downgradeComponent` without combining the initial bootstrap change with a router migration. If the acceptance criteria require the *route declaration itself* to be Angular-owned, use the separate hybrid-router path described below instead.

As of 2026-12-10, the latest Angular major is 22.x. Use the latest compatible Angular 22 patch (22.3.3 at plan time), with matching CLI/compiler/upgrade packages. The current `@uirouter/angular-hybrid` 22.0.0 metadata declares peer compatibility with AngularJS `^1.5.0`, Angular 22, and the UI-Router AngularJS 1.x integration.

## Current-code facts that affect the PoC

- The browser and Karma load Bower's AngularJS 1.5.11 from [`app/index.html`](app/index.html) and [`test/karma.conf.js`](test/karma.conf.js). The root npm dependency on AngularJS 1.7.9 is not the runtime currently used by either.
- [`app/index.html`](app/index.html) has `data-ng-app="dashboard"` and loads UI-Router 0.2.18 from Bower. The legacy host must retain auto-bootstrap; the hybrid build should remove it only from a generated host copy. The first PoC can leave the UI-Router script and existing states unchanged.
- The shared `home.html` shell has a `homeContent` outlet. A test state can render the Angular component in that outlet without changing mobile/desktop state behavior.
- The Grunt `serve` task serves `.tmp` before `app/`; `build` runs `usemin`, concatenation, Uglify, and file revision for legacy assets. Angular CLI output must stay outside those transformations.
- Angular 22 requires a modern Node.js/TypeScript toolchain. Build it in its own workspace and combine the generated browser assets during Grunt packaging rather than upgrading all legacy tooling as part of this PoC.

## Architecture

```text
Angular 22 NgModule / UpgradeModule
  └── downgraded Angular PocPageComponent
       └── hosted in a legacy AngularJS template
            └── route remains owned by UI-Router 0.2.18

AngularJS 1.5.11 dashboard module, routes, controllers, services and directives
  └── otherwise unchanged
```

Rules for the boundary:

- Load AngularJS 1.5.11 exactly once as a global runtime. Do not bundle/import a second AngularJS runtime from npm into the Angular CLI output.
- Angular bootstraps first; `UpgradeModule` then bootstraps the existing `dashboard` AngularJS module.
- Each DOM subtree has one framework owner. AngularJS owns the host route/template; Angular owns the view created by the downgraded component.
- Do not let Angular components directly manipulate AngularJS-owned DOM, scopes, or `$rootScope`. Keep all new page logic in Angular.
- Keep Bower AngularJS modules at their existing compatible versions during the PoC. Do not update AngularJS to 1.7.9 as a prerequisite.

## Project structure

Leave the legacy source tree in place and add an isolated Angular CLI workspace:

```text
app/
  index.html
  scripts/
    app.js
    app.routes.js
    ...
  views/
    angular-poc.html
    ...
angular/
  package.json
  package-lock.json
  angular.json
  tsconfig.json
  tsconfig.app.json
  src/
    main.ts
    polyfills.ts
    app/
      app.module.ts
      pages/
        poc-page/
          poc-page.component.ts
          poc-page.component.html
          poc-page.component.scss
```

Use the Angular CLI-generated TypeScript configuration as the baseline. Enable strict TypeScript and template checks; add AngularJS typings only for bridge code. Do not compile the AngularJS JavaScript tree as Angular TypeScript.

## Angular CLI and package setup

Use Node.js `^22.22.3`, `^24.15.0`, or `^26.0.0`; TypeScript `>=6.0.0 <6.1.0`; and RxJS `^6.5.3` or `^7.4.0`, per the [Angular compatibility matrix](https://angular.dev/reference/versions).

Create a non-standalone Angular application so `UpgradeModule` can bootstrap it from an NgModule:

```powershell
npx -p @angular/cli@22.3.3 ng new angular --no-standalone --style=scss --skip-git
```

Keep its lockfile and dependencies separate from the root Grunt/Bower toolchain. Pin all `@angular/*` packages, CLI, compiler, and `@angular/upgrade` to the same Angular 22 patch. Include `zone.js`, `rxjs`, `tslib`, and `@types/angular`. Do not use the legacy root `angular-cli` beta package.

For this first PoC, do **not** install or activate `@uirouter/angular-hybrid`; the existing router remains the route owner. Add hybrid-router packages only if the team elects to prove Angular-owned state declarations in the next phase.

## ngUpgrade configuration and bootstrap

### Host page and AngularJS

Keep `data-ng-app="dashboard"` in the source host so the legacy-only build continues to bootstrap normally. The hybrid serve/build task should generate a copy of the host with that attribute removed. Keep the AngularJS runtime and existing AngularJS vendor/application scripts loaded once in either build.

For the first PoC, leave the `dashboard` module's `ui.router` dependency and UI-Router 0.2.18 script in place. Do not call `angular.bootstrap()` elsewhere. The Angular bundle will own the single bootstrap sequence.

### Angular component and module

Declare the page as a non-standalone component:

```ts
import { Component } from '@angular/core';

@Component({
  selector: 'app-poc-page',
  standalone: false,
  templateUrl: './poc-page.component.html',
  styleUrl: './poc-page.component.scss'
})
export class PocPageComponent {
  count = 0;

  increment(): void {
    this.count += 1;
  }
}
```

Use Bootstrap 3 classes already present in the application; do not load a second Bootstrap or jQuery copy.

Import `UpgradeModule`, declare the component, and bootstrap AngularJS from `ngDoBootstrap`:

```ts
import { DoBootstrap, NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { UpgradeModule } from '@angular/upgrade/static';
import { PocPageComponent } from './pages/poc-page/poc-page.component';

@NgModule({
  imports: [BrowserModule, UpgradeModule],
  declarations: [PocPageComponent]
})
export class AppModule implements DoBootstrap {
  constructor(private readonly upgrade: UpgradeModule) {}

  ngDoBootstrap(): void {
    this.upgrade.bootstrap(document.body, ['dashboard']);
  }
}
```

Register the downgraded component before bootstrapping `AppModule`:

```ts
import { platformBrowserDynamic } from '@angular/platform-browser-dynamic';
import { downgradeComponent } from '@angular/upgrade/static';
import { PocPageComponent } from './app/pages/poc-page/poc-page.component';
import { AppModule } from './app/app.module';

angular.module('dashboard').directive(
  'appPocPage',
  downgradeComponent({ component: PocPageComponent }) as angular.IDirectiveFactory
);

platformBrowserDynamic()
  .bootstrapModule(AppModule)
  .catch((error: unknown) => console.error(error));
```

Load Angular's generated Zone.js polyfill once through the CLI polyfills configuration. Do not add a second `zone.js` script to the legacy vendor block.

## Routing strategy

### First PoC: preserve UI-Router 0.2.18

Add a test route in the existing UI-Router configuration that renders a small AngularJS-owned host template. This is integration glue only; the page itself stays Angular:

```js
$stateProvider.state('app.angularPoc', {
    url: '/angular-poc',
    views: {
        'homeContent': {
            template: '<app-poc-page></app-poc-page>'
        }
    }
});
```

Register it in the common state section of [`app.routes.js`](app/scripts/app.routes.js), using the existing state-name constant convention if desired. The `homeContent` outlet is present in [`home.html`](app/views/home.html). Verify the direct URL on mobile and desktop, both `/home` and the test state, and navigation back to existing states.

This keeps the existing UI-Router runtime and all current routes unchanged. It proves Angular rendering and bidirectional framework lifecycle without claiming that the route configuration has migrated.

### Follow-up, only if Angular-owned route declarations are required

Run a separate router compatibility slice with `@uirouter/angular-hybrid` 22.x, `@uirouter/angularjs` 1.x, `@uirouter/angular` 22.x, and the matching `@uirouter/core`. Its peer metadata allows AngularJS `^1.5.0`; therefore AngularJS 1.5.11 does not need to be upgraded for this router integration.

In that slice:

1. Replace—not supplement—the Bower UI-Router 0.2.18 script with the hybrid UI-Router packages. Avoid registering two `ui.router` modules.
2. Add `ui.router.upgrade` to the AngularJS module and defer URL interception until both frameworks finish bootstrapping, following the pinned hybrid-router release's setup.
3. Keep the existing AngularJS state declarations and URLs, but adapt `$stateChangeStart`/`$stateChangeError` handling as required by UI-Router 1.x.
4. Register the Angular-owned state as an `Ng2StateDeclaration` targeting the existing `homeContent@app` outlet.
5. Test all legacy states, mobile/desktop named views, default routes, deep links, reloads, and browser back/forward navigation before enabling it.

Do not run Angular Router and AngularJS UI-Router as competing owners of the same URL space.

## First Angular page

The PoC page should be intentionally small and make Angular change detection visible:

```html
<section class="container" aria-labelledby="poc-title">
  <h1 id="poc-title">Angular hybrid proof of concept</h1>
  <p>The Angular component rendered inside the AngularJS application.</p>
  <button class="btn btn-primary" type="button" (click)="increment()">
    Click count: {{ count }}
  </button>
</section>
```

Keep it free of backend requests and legacy-service coupling. Add API, translation, and authentication adapters only after bootstrap and route preservation pass. The component should not implement an AngularJS controller, use `$scope`, or add business logic to the route adapter.

## Build pipeline integration

1. Keep `app/index.html` as the canonical legacy host template; generate the hybrid `dist/index.html` copy from it. The Angular CLI-generated `index.html` is build metadata, not the deployed host page.
2. Add an Angular CLI build output directory under `angular/dist/` and verify the actual Angular 22 browser output layout. Include all emitted chunks and assets.
3. Keep `grunt serve` unchanged. Add `grunt serve:hybrid` to generate the transformed host in `.tmp/`, mount `angular/dist/`, and run it alongside Angular CLI watch output.
4. In distribution builds, run the Angular build after any required environment generation and before copying assets to `dist`. Add a dedicated Grunt copy target for the Angular browser output under `dist/angular/`.
5. Inject Angular script references into the generated hybrid host, outside the legacy `build:js` usemin block. Preserve Angular CLI-generated attributes such as `type="module"` and load the bundle after the legacy AngularJS module declarations. Do not add these references to the legacy source host or run Angular bundles through Grunt concat, Uglify, file revision, or usemin. For the PoC, use deterministic filenames or derive the script list from Angular's generated index; verify that lazy chunks are copied too.
6. Preserve the existing Bower vendor block for AngularJS 1.5.11 and its current AngularJS modules. Do not let `wiredep` reinsert the old UI-Router after a future hybrid-router replacement.
7. Leave the existing Karma/PhantomJS suite in place for AngularJS. Add a modern-browser smoke test for the combined deployment; PhantomJS is not a suitable runtime validator for Angular 22.

## Implementation order and exit criteria

1. Record baseline route URLs and smoke-test login, home, info, meeting, and signing on desktop/mobile.
2. Add the isolated Angular 22 CLI workspace and verify its build/test commands without changing the app.
3. Add the hybrid bootstrap, remove `ng-app`, and confirm the existing AngularJS app still boots with no duplicate framework instances.
4. Register `appPocPage` with `downgradeComponent` and add the thin UI-Router host state/template.
5. Build and package the Angular output through Grunt, keeping it outside legacy minification.
6. Run the acceptance matrix below. Only then decide whether Angular-owned UI-Router states are part of the next PoC.

**PoC passes when:**

- AngularJS 1.5.11 is still the only AngularJS runtime loaded, and `dashboard` is bootstrapped exactly once.
- Existing AngularJS routes and their state-change storage/error behavior still work.
- The Angular page renders at its test URL on mobile and desktop; its interaction updates correctly and it can be navigated away from and back to without errors.
- Direct entry/reload, browser history, FI/SV legacy page behavior, meeting/signing polling, and untouched AngularJS pages remain functional.
- The Grunt distribution contains all Angular browser assets, and the Angular bundles are not processed as legacy scripts.

## Related repository references

- [`app/index.html`](app/index.html) — AngularJS runtime, `ng-app`, script ordering, usemin blocks
- [`app/scripts/app.js`](app/scripts/app.js) — root AngularJS module and state-change hooks
- [`app/scripts/app.routes.js`](app/scripts/app.routes.js) — mobile/desktop UI-Router state configuration
- [`app/views/home.html`](app/views/home.html) — shared named view outlets
- [`Gruntfile.js`](Gruntfile.js) — `serve`, `build`, usemin and distribution copy pipeline
- [`bower.json`](bower.json) and [`package.json`](package.json) — AngularJS runtime version discrepancy
