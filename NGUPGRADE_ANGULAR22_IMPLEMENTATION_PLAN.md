# Angular 22 + AngularJS ngUpgrade implementation plan

## Version and compatibility note

This plan targets **Angular 22.x**, the latest actively supported stable major listed in Angular's [version compatibility matrix](https://angular.dev/reference/versions) as of 2026-12-10. Use the latest available patch and keep Angular framework, CLI, compiler, and `@angular/upgrade` packages aligned. The listed toolchain range is Node.js `^22.22.3 || ^24.15.0 || ^26.0.0`, TypeScript `>=6.0.0 <6.1.0`, and RxJS `^6.5.3 || ^7.4.0`. Confirm the deployment browser floor before rollout; Angular 22 does not preserve the IE9 compatibility implied by the current conditional message.

## Target architecture

- Keep the existing `app/` AngularJS application, its deployment host page, environment generation, and working UI-Router states.
- Create an isolated Angular CLI workspace under `angular/`; do not move or rewrite AngularJS source.
- Use `UpgradeModule` for one hybrid bootstrap and `@uirouter/angular-hybrid` as the single router. It keeps existing AngularJS/template states and permits Angular component states to be introduced incrementally.
- Use `downgradeComponent` where an Angular component must be embedded inside an existing AngularJS template.
- Use `HttpClient` for new Angular API services. Temporarily expose existing AngularJS API services to Angular through `$injector` when that preserves behavior and avoids duplicate API implementations.

This project currently loads UI-Router 0.2.18 from Bower and uses named views with different mobile/desktop state layouts. The hybrid-router package change is therefore a focused compatibility upgrade, not a general route redesign. Keep the existing state names, URLs, named-view targets, and defaults; separately adapt any removed UI-Router transition events.

## Folder structure

Leave the legacy tree in place:

```text
app/
  index.html
  scripts/
    app.js
    app.routes.js
    controllers/
    services/
    models/
  views/
```

Add the Angular workspace:

```text
angular/
  package.json
  package-lock.json
  angular.json
  tsconfig.json
  tsconfig.app.json
  src/
    main.ts
    app/
      app.module.ts
      routes/
        angular.states.ts
      legacy/
        legacy-env.token.ts
        legacy-services.ts
        downgraded-components.ts
      api/
        api-endpoints.ts
        meetings-api.service.ts
        credentials.interceptor.ts
      pages/
        example/
          example-page.component.ts
          example-page.component.html
          example-page.component.scss
    styles.scss
```

Use the existing application styles and Bootstrap 3 initially. Avoid loading a second Bootstrap version or migrating global styles as part of bootstrap.

## Angular CLI setup

Create the workspace with Angular CLI 22 and a non-standalone root module for the `UpgradeModule` bootstrap. The CLI should build Angular source only; the existing Grunt build remains responsible for legacy assets and final packaging.

The new workspace should have its own lockfile and scripts. Pin all `@angular/*` packages and `@angular/cli`/`@angular/compiler-cli` to the same Angular 22 patch line; include `@angular/upgrade`, `@uirouter/angular-hybrid`, `rxjs`, `zone.js`, `tslib`, and `@types/angular`.

Example `angular/package.json` scripts (exact package patch versions should be locked together):

```json
{
  "private": true,
  "scripts": {
    "build": "ng build --configuration production",
    "build:watch": "ng build --watch",
    "test": "ng test"
  }
}
```

Do not use the beta `angular-cli` dependency in the repository-root `package.json` as the new CLI. Keep the Angular 22 CLI isolated under `angular/`.

## TypeScript configuration

Use the Angular CLI-generated Angular 22 config as the baseline, with strict checks and AngularJS typings available only to the bridge source. Do not include or transpile the old AngularJS JavaScript tree as Angular TypeScript input.

Example `angular/tsconfig.json` compiler settings:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "preserve",
    "moduleResolution": "bundler",
    "lib": ["ES2022", "DOM"],
    "strict": true,
    "experimentalDecorators": true,
    "useDefineForClassFields": false,
    "importHelpers": true,
    "skipLibCheck": true,
    "types": ["angular"]
  },
  "angularCompilerOptions": {
    "strictTemplates": true
  }
}
```

Keep the CLI-generated `tsconfig.app.json` extending this config and including `src/main.ts` and `src/**/*.d.ts`. If current AngularJS definitions are insufficient, add a small local declaration file for the exact legacy service contracts rather than typing all legacy services as `any`.

## Routing strategy

Use **UI-Router hybrid**, not two competing URL routers:

1. Replace the Bower-loaded UI-Router 0.2.18 runtime with a pinned `@uirouter/angular-hybrid` version verified against Angular 22. Remove the old UI-Router script/dependency so the `ui.router` AngularJS module is not registered twice.
2. Keep the AngularJS module's existing `ui.router` dependency and add `ui.router.upgrade`.
3. Keep the states in `app/scripts/app.routes.js`, including mobile/desktop named views and environment-dependent default routes. New states can be registered from Angular and target existing named views.
4. Route an Angular component directly from a hybrid state. Example (use the actual target view in the state tree; `homeContent@app` is illustrative for the existing `home.html` outlet):

```ts
// angular/src/app/routes/angular.states.ts
import { Ng2StateDeclaration } from '@uirouter/angular-hybrid';
import { ExamplePageComponent } from '../pages/example/example-page.component';

export const angularStates: Ng2StateDeclaration[] = [
  {
    name: 'app.example',
    url: '/example',
    views: {
      'homeContent@app': { component: ExamplePageComponent }
    }
  }
];
```

The Angular component is Angular-owned; the state and URL are still controlled by the shared UI-Router instance. Keep legacy state definitions working as AngularJS states.

`@uirouter/angular-hybrid` requires the initial URL interception to be deferred until both frameworks finish bootstrapping. Add this config to the AngularJS module:

```js
angular.module('dashboard').config([
    '$urlServiceProvider',
    function ($urlServiceProvider) {
        $urlServiceProvider.deferIntercept();
    }
]);
```

Then start `urlService.listen()`/`urlService.sync()` after Angular bootstrap, inside `NgZone`. Audit the current `$stateChangeStart` and `$stateChangeError` listeners in `app/scripts/app.js` when upgrading UI-Router; preserve their storage/error behavior with supported transition hooks or the compatibility plugin.

If product policy specifically requires `@angular/router`, use explicit route partitioning and a tested URL handoff. Do not run Angular Router and AngularJS UI-Router as independent owners of the same paths.

## Services and backend APIs

### Immediate reuse path

Expose existing AngularJS services through Angular DI when a new page needs a current API immediately. This preserves current URLs, payloads, and authentication behavior:

```ts
// angular/src/app/legacy/legacy-services.ts
import { InjectionToken } from '@angular/core';

export interface LegacyMeetingsService {
  getMeetings(): PromiseLike<unknown>;
}

export const LEGACY_MEETINGS =
  new InjectionToken<LegacyMeetingsService>('Legacy AhjoMeetingsSrv');

export function legacyMeetingsFactory(
  injector: ng.auto.IInjectorService
): LegacyMeetingsService {
  return injector.get<LegacyMeetingsService>('AhjoMeetingsSrv');
}
```

For the generated environment object, put a separate typed token/provider in `legacy-env.token.ts`:

```ts
// angular/src/app/legacy/legacy-env.token.ts
import { InjectionToken } from '@angular/core';

export type LegacyEnvironment = Record<string, unknown>;

export const LEGACY_ENV =
  new InjectionToken<LegacyEnvironment>('Legacy ENV');

export function legacyEnvFactory(
  injector: ng.auto.IInjectorService
): LegacyEnvironment {
  return injector.get<LegacyEnvironment>('ENV');
}
```

Register these providers in the Angular root module:

```ts
providers: [
  {
    provide: LEGACY_MEETINGS,
    useFactory: legacyMeetingsFactory,
    deps: ['$injector']
  },
  {
    provide: LEGACY_ENV,
    useFactory: legacyEnvFactory,
    deps: ['$injector']
  }
]
```

Add precise TypeScript interfaces for each legacy service actually consumed. Keep AngularJS service calls behind an Angular facade so page components do not depend on `$injector` or AngularJS promise details.

### New Angular API services

For new API work, use `HttpClient` with a typed endpoint/config adapter populated from the existing generated `ENV` values. The `ngconstant` build step currently generates `app/scripts/app.env.js`; do not duplicate environment-specific URLs in Angular source.

```ts
// angular/src/app/api/credentials.interceptor.ts
import { HttpInterceptorFn } from '@angular/common/http';

export const credentialsInterceptor: HttpInterceptorFn = (request, next) =>
  next(request.clone({ withCredentials: true }));
```

```ts
// angular/src/app/api/meetings-api.service.ts
import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiEndpoints } from './api-endpoints';

@Injectable({ providedIn: 'root' })
export class MeetingsApiService {
  constructor(
    private readonly http: HttpClient,
    private readonly endpoints: ApiEndpoints
  ) {}

  getMeetings(): Observable<MeetingsResponse> {
    return this.http.get<MeetingsResponse>(
      this.endpoints.meetings(),
      { withCredentials: true }
    );
  }
}
```

`ApiEndpoints` should map existing `ENV` keys to typed endpoint methods. Keep `withCredentials: true` consistent with the legacy `$httpProvider` configuration, and add contract tests for request URL, payload, and error mapping before replacing any old API service.

## Bootstrap changes

### AngularJS module

In `app/scripts/app.js`, keep the existing dependencies and add the hybrid router module:

```js
angular.module('dashboard', [
    // existing dependencies...
    'ui.router',
    'ui.router.upgrade'
]);
```

Do not bootstrap AngularJS automatically once ngUpgrade is enabled.

### Hybrid Angular module

Use an Angular module without an Angular root component; AngularJS remains the outer application shell:

```ts
// angular/src/app/app.module.ts
import { DoBootstrap, NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { UpgradeModule } from '@angular/upgrade/static';
import { UIRouterUpgradeModule } from '@uirouter/angular-hybrid';
import { angularStates } from './routes/angular.states';
import { credentialsInterceptor } from './api/credentials.interceptor';
import { LEGACY_ENV, legacyEnvFactory } from './legacy/legacy-env.token';
import { LEGACY_MEETINGS, legacyMeetingsFactory } from './legacy/legacy-services';
import { ExamplePageComponent } from './pages/example/example-page.component';

@NgModule({
  imports: [
    BrowserModule,
    UpgradeModule,
    UIRouterUpgradeModule.forRoot({ states: angularStates })
  ],
  declarations: [ExamplePageComponent],
  providers: [
    provideHttpClient(withInterceptors([credentialsInterceptor])),
    {
      provide: LEGACY_ENV,
      useFactory: legacyEnvFactory,
      deps: ['$injector']
    },
    {
      provide: LEGACY_MEETINGS,
      useFactory: legacyMeetingsFactory,
      deps: ['$injector']
    }
  ]
})
export class AppModule implements DoBootstrap {
  constructor(private readonly upgrade: UpgradeModule) {}

  ngDoBootstrap(): void {
    this.upgrade.bootstrap(document.body, ['dashboard']);
  }
}
```

Make the example component non-standalone when declaring it in this module:

```ts
@Component({
  standalone: false,
  selector: 'app-example-page',
  templateUrl: './example-page.component.html'
})
export class ExamplePageComponent {}
```

### Entry point and router synchronization

Load AngularJS and its application scripts before the Angular entry bundle. Preserve `data-ng-app="dashboard"` in the source host used by the legacy-only build. The hybrid build should generate a host-page copy with that attribute removed, while keeping the AngularJS `angular.js` runtime loaded exactly once.

```ts
// angular/src/main.ts
import { NgZone } from '@angular/core';
import { platformBrowserDynamic } from '@angular/platform-browser-dynamic';
import { UIRouter } from '@uirouter/core';
import { downgradeComponent } from '@angular/upgrade/static';
import { AppModule } from './app/app.module';
import { ExamplePageComponent } from './app/pages/example/example-page.component';

angular.module('dashboard').directive(
  'appExamplePage',
  downgradeComponent({ component: ExamplePageComponent }) as angular.IDirectiveFactory
);

platformBrowserDynamic().bootstrapModule(AppModule).then((moduleRef) => {
  const router = moduleRef.injector.get(UIRouter);
  moduleRef.injector.get(NgZone).run(() => {
    router.urlService.listen();
    router.urlService.sync();
  });
});
```

The `downgradeComponent` registration is needed when placing `<app-example-page>` inside a legacy AngularJS template. For router-owned Angular states, UI-Router hybrid can instantiate the Angular component directly; use one of these approaches per view, not both.

The hybrid router setup also needs URL interception deferred before the first sync. Add the supported `$urlServiceProvider.deferIntercept()` config through the hybrid UI-Router integration and confirm the exact provider syntax against the pinned `@uirouter/angular-hybrid` release.

## Build integration

The current Grunt pipeline reads `app/index.html` usemin blocks, bundles legacy scripts, generates templates, and copies app files to `dist`. Do not send Angular's generated bundles through the legacy Uglify/concat block.

1. Keep `app/index.html` as the canonical legacy host template and generate the hybrid `dist/index.html` from a copy. The legacy-only artifact retains `ng-app`; the hybrid copy removes it and uses the `UpgradeModule` bootstrap.
2. Configure Angular CLI output under `angular/dist/`; retain the CLI-generated `index.html` only as a build artifact, not as the deployed host page. This keeps Grunt's `.tmp` cleanup from deleting Angular output.
3. Add an Angular build command to the Grunt build flow before distribution copy/packaging. Keep `ngconstant` ahead of the Angular build so generated `ENV` values are current.
4. Copy Angular's browser output to a dedicated `dist/angular/` folder. Check Angular CLI 22's actual output layout (`browser/` may be present) and copy only browser assets.
5. Add script references for Angular runtime/polyfills/main output outside the legacy `build:js` usemin block. Use stable filenames or configure output hashing deliberately; ensure all lazy chunks are copied too.
6. Exclude Angular output from legacy concat/uglify and keep Bower/legacy vendor scripts separate. Remove the Bower UI-Router script when `@uirouter/angular-hybrid` becomes the router provider to avoid duplicate `ui.router` module definitions.
7. Leave `serve` unchanged and add `serve:hybrid` to generate a transformed host in `.tmp/`, mount `angular/dist/`, and run alongside Angular CLI watch output.
8. Keep the legacy Karma suite running; add a maintained Angular test runner and a smoke test for both legacy and Angular routes.

The repository root pins legacy Node/tooling while Angular 22 requires a newer Node.js and TypeScript toolchain. Validate the existing Grunt build on the selected Node runtime before changing CI globally. If incompatible, run Angular and Grunt builds in separate CI steps and combine the generated assets during packaging.

## Step-by-step implementation order

1. **Compatibility spike:** verify the actual AngularJS browser runtime, supported browsers, and Angular 22/Node compatibility. Pin the AngularJS runtime once; the repo currently declares Bower AngularJS 1.5.x and npm AngularJS 1.7.9.
2. **Angular workspace:** add the isolated CLI workspace, strict TypeScript config, matching Angular 22 package versions, AngularJS typings, and a passing sample component test.
3. **Hybrid router dependency change:** introduce a compatible `@uirouter/angular-hybrid` release, remove the old Bower UI-Router runtime, add `ui.router.upgrade`, and preserve existing UI-Router states. Adapt transition hooks and confirm default/deep-link behavior.
4. **Build-only integration:** produce Angular bundles and copy them into Grunt's development/distribution outputs without bootstrapping Angular. Verify old production output and legacy tests still work.
5. **Hybrid bootstrap:** remove `ng-app`, bootstrap Angular with `UpgradeModule`, bootstrap the existing `dashboard` module from `ngDoBootstrap`, and start UI-Router synchronization after both frameworks initialize.
6. **Rendered Angular component:** register one downgraded Angular component in an existing AngularJS template and confirm inputs, outputs, change detection, and teardown.
7. **First Angular route:** register one Angular component state in the hybrid router, targeting an appropriate existing `ui-view`. Test old and new direct URLs, reloads, mobile/desktop layouts, and navigation in both directions.
8. **Backend service:** expose one existing API service through a typed Angular facade or add one `HttpClient` service using the generated environment values and credentials interceptor. Add request/response contract tests.
9. **Release gate:** run the existing build/test suite plus Angular tests and smoke tests for login, home, meeting, signing, and the new Angular route before enabling hybrid bootstrap in production.

## References

- Repository entry and legacy scripts: `app/index.html`
- AngularJS module and global HTTP settings: `app/scripts/app.js`
- Existing named states: `app/scripts/app.routes.js`
- Grunt build and packaging: `Gruntfile.js`
- AngularJS and UI-Router Bower versions: `bower.json`
- Angular version compatibility: [Angular version matrix](https://angular.dev/reference/versions)
- Hybrid routing/bootstrap: [UI-Router Angular Hybrid guide](https://github.com/ui-router/angular-hybrid)
