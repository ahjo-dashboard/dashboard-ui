# AngularJS to Angular migration plan

## Executive recommendation

Use a **hybrid AngularJS + Angular application with `UpgradeModule` (ngUpgrade)**. Keep the existing AngularJS application, its URLs, and its pages running while Angular components are introduced inside legacy templates. Build new features in Angular as soon as the hybrid bootstrap is proven; do not make route conversion or a full rewrite a prerequisite.

As of 2026-12-10, recommend the latest patch of **Angular 22.x**, which is listed as actively supported in Angular's [version compatibility matrix](https://angular.dev/reference/versions). Use the matching Angular CLI and its supported Node.js/TypeScript versions. Angular 22's listed Node.js options are `^22.22.3`, `^24.15.0`, or `^26.0.0`, and TypeScript is `>=6.0.0 <6.1.0`. Confirm the actual deployment browser floor first: Angular 22 does not preserve the IE9 compatibility implied by the current conditional message.

## Current application inventory

### AngularJS modules

Application modules declared in source:

- `dashboard` — root app in `app/scripts/app.js`. It configures global logging, translations, HTTP credentials, modal defaults, root-scope state/helpers, and UI-Router.
- `AhjoSigningService` — signing API resources and `SigningUtil`, declared in `app/scripts/services/ahjosign.srv.js`; depended on by `dashboard`.

The root module also depends on third-party AngularJS modules: `ngAnimate`, `ngTouch`, `ui.router`, `ui.bootstrap`, `ngSanitize`, `angularSpinner`, `monospaced.elastic`, `focus-if`, `pascalprecht.translate`, `ngDialog`, and `ngCookies`. `AhjoSigningService` additionally depends on `ngResource`.

### Controllers

Fifteen controller registrations exist in the source:

`homeCtrl`, `overviewCtrl`, `meetingStatusCtrl`, `meetingDetailsCtrl`, `menuCtrl`, `loginCtrl`, `signStatusCtrl`, `signDetailsCtrl`, `docSignersCtrl`, `listCtrl`, `infoDialogCtrl`, `progressDialogCtrl`, `helpDialogCtrl`, `modalFileCtrl`, and `remarkCtrl`.

The page entry point `app/index.html` loads the first thirteen; `modalFileCtrl` and `remarkCtrl` are present in source but are not loaded by that entry point. Confirm whether those two are obsolete before migrating or deleting them.

### Services, factories, and model factories

- **Signing module:** `SigningOpenApi`, `SigningClosedApi`, `SigningPersonInfoApi`, `SigningDocSignaturesApi`, `SigningAttApi`, `SigningUtil`.
- **Dashboard module:** `AhjoMeetingSrv`, `AhjoMeetingsSrv`, `AhjoProposalsSrv`, `AhjoRemarkSrv`, `MotionResource`, `MotionResourceSubmit`, `DialogUtils`, `StorageSrv`, `Utils`, `AttachmentData`, `ListData`, and `PROPS`.
- `CONST` and generated `ENV` are AngularJS constants/configuration rather than services.

The API layer uses `$http` and `$resource`; controllers and directives also depend on shared state, `$rootScope` events, storage, and modal helpers.

### Directives

Nineteen directive registrations are loaded by the current page:

`adContent`, `adMeetings`, `adOpenSignreqs`, `dbConfirm`, `contenteditable`, `dbLink`, `docSigners`, `dbDecisions`, `dbMotions`, `dbImgviewer`, `dbObs`, `dbPdf`, `dbProposal`, `dbProposalList`, `dbRemark`, `respDropd`, `dbSelection`, `dbSelectionList`, and `dbTextarea`.

Several are business-heavy or DOM-oriented (proposal/decision/motion editing, PDF/image viewing, selections, and signing lists), so they should not be treated as simple template conversions.

### Routing

`app/scripts/app.routes.js` uses **UI-Router 0.2.18** and named views. Mobile and desktop receive separate state/view configurations; common `info` and `error` states are added to both. A non-production environment defaults to `/login`; production defaults to `/home`. The root `app` state hosts `home.html`, while desktop uses left/right named views and mobile uses nested content views. Constants also name topic/proposal/remark states that are not declared in this route file.

Preserve the current router and URL behavior during the first hybrid releases. Do not let Angular Router and AngularJS UI-Router independently own the same URL space.

### Third-party dependencies and toolchain

- **Browser/runtime:** AngularJS, UI-Router, Angular UI Bootstrap, Angular resource/animate/touch/sanitize/cookies, angular-translate and its static/local/cookie storage modules, angular-spinner + spin.js, angular-elastic, ng-focus-if, ng-dialog, jQuery, and Bootstrap 3 (`bootstrap-sass-official`).
- **Build:** Grunt, Bower, `grunt-wiredep`, Grunt concatenation/minification/template tasks, Sass and related legacy tooling.
- **Tests:** Karma 1.x, Jasmine 2.x, PhantomJS, and `angular-mocks`.

There is a material version discrepancy to resolve before bootstrapping: `bower.json` selects AngularJS `1.5.x` and resolves it to that range, while `package.json`/`npm-shrinkwrap.json` contain AngularJS `1.7.9`. The browser entry point loads the Bower copy. The package manifests also pin old Node-era tooling; the existing Angular CLI dependency is a beta-era package, not a basis for Angular 22.

## Hybrid architecture

1. Add a separate, current Angular/TypeScript build using Angular CLI and `@angular/upgrade`; initially integrate its output into the existing deployment pipeline rather than replacing Grunt all at once.
2. Preserve the legacy `app/index.html`/legacy-only build with `ng-app="dashboard"`. For the hybrid build, generate a host-page copy with auto-bootstrap removed, bootstrap Angular first, then call `UpgradeModule.bootstrap(document.body, ['dashboard'])`. There must be exactly one bootstrap path per build artifact.
3. Keep AngularJS as the host/root and retain its existing routes and templates. Introduce Angular components into selected legacy templates through `downgradeComponent`. Use `UpgradeComponent` only when an Angular template genuinely needs to host a remaining AngularJS component.
4. Bridge only required AngularJS services into Angular via the Angular injector, and downgrade new Angular services only when a legacy caller needs them. Prefer explicit component inputs/outputs and typed service facades over new `$rootScope` coupling.
5. Keep each DOM subtree owned by one framework. AngularJS directives using `$compile`, scope watches, direct DOM mutation, or transclusion remain on their side of the boundary until specifically refactored.
6. Treat routing as a separate migration. Keep the current UI-Router states intact at first. Before Angular-owned routes are needed, run a compatibility spike for a supported UI-Router hybrid integration and move states incrementally, or select one router with an explicit URL handoff. Preserve mobile/desktop named-view behavior and deep links.
7. Keep existing APIs, environment configuration, translations, and CSS framework stable at the start. Avoid changing API semantics, authentication/cookie behavior, Bootstrap, and page layout in the same change as the framework bootstrap.

## Recommended migration order

### Migrate first

- **New feature work:** make the first post-bootstrap feature an Angular component mounted into the AngularJS shell. This delivers the business constraint immediately while exercising the bridge on real code.
- **Low-risk, mostly presentational content:** the existing Info/about view is a good first legacy-owned page to replace with a downgraded Angular component; it has no page controller and limited data needs. Pass version/environment/browser details and navigation callbacks explicitly rather than reaching directly into `$rootScope`.
- **Small shared presentational components** with stable, explicit inputs/outputs and no direct DOM manipulation.
- **API/service slices only when needed by migrated features:** establish Angular `HttpClient` facades with contract tests; temporarily adapt existing AngularJS API services when that avoids duplicate behavior.

### Keep in AngularJS initially

- Meeting creation/status/details and proposal, remark, decision, voting, and motion workflows.
- Signing workflows, their server interactions, attachment/PDF viewing, and related modals.
- The shell, menu, login, storage/session conventions, environment configuration, and all routes until the bootstrap and bridge are stable.
- Directives with `$compile`, complex watches/events, browser workarounds, or tightly coupled DOM behavior.

These are high-risk, stateful flows and should move only after service contracts, permissions, responsive behavior, and parity tests are in place.

## Technical risks and mitigations

| Risk | Mitigation |
|---|---|
| AngularJS is end-of-life; the repository contains AngularJS version skew (Bower 1.5.x vs npm 1.7.9). | Identify and pin the deployed browser version, test it with the selected `@angular/upgrade` release, then maintain one explicit AngularJS runtime version. |
| Angular 22 browser requirements may conflict with the current IE9 warning and any undocumented legacy-browser commitments. | Confirm supported browsers with product/operations before selecting Angular 22 for production; treat any required legacy browser support as a release gate. |
| Old UI-Router, named views, mobile/desktop state differences, and two routers can produce broken deep links or duplicate navigation. | Keep UI-Router authoritative initially; add route migration only in a separately tested slice with desktop/mobile/deep-link coverage. |
| Controllers and directives share `$rootScope`, mutable storage, `$scope` watches, and events. | Define typed adapters and boundaries; migrate leaf components first; test change detection and lifecycle cleanup. |
| `$compile`, DOM mutations, PDF/blob handling, and legacy browser timing workarounds can conflict with Angular ownership/change detection. | Keep those directives AngularJS-owned until isolated; never let both frameworks mutate the same subtree. |
| API calls rely on `$resource`, environment-specific URLs, cookies, and `withCredentials`. | Keep endpoints and credentials behavior unchanged initially; add contract/integration tests before replacing API clients. |
| Grunt/Bower, old dependency versions, PhantomJS, and current Node pins hinder modern builds and tests. | Reconcile manifests and deploy pipeline incrementally; move tests to a maintained browser runner before relying on them for parity. |
| Mixed-framework startup and duplicate copies of dependencies can increase bundle size and introduce initialization-order bugs. | Deduplicate shared runtime dependencies, measure bundles, and add startup/error smoke tests in CI. |

## First three months

| Period | Work | Exit criteria |
|---|---|---|
| **Month 1: baseline and hybrid bootstrap** | Record the deployed AngularJS version, browser support, route URLs, environment config, API/cookie behavior, and baseline build/test results. Resolve the 1.5/1.7 discrepancy. Establish a supported Angular 22 CLI/TypeScript build alongside Grunt. Add `UpgradeModule`, eliminate auto-bootstrap, and leave all existing templates/routes intact. | Existing production build still deploys; hybrid bootstrap has one owner; smoke-tested login/home/info/meeting/sign flows on desktop and mobile; no material console errors or URL regressions. |
| **Month 2: Angular-first delivery** | Ship one new feature as an Angular component hosted in the AngularJS application. Migrate the Info/about view as the first low-risk existing view. Create the initial service/translation/navigation adapters and component test setup. Keep UI-Router authoritative. | Angular feature ships without replacing or disabling AngularJS pages; FI/SV translations, responsive rendering, and return navigation work; component tests run in CI. |
| **Month 3: repeatable migration slice** | Migrate one additional low-risk shared/presentational component and, if Month 2 is stable, one isolated API-backed read-only component. Document component ownership and service bridge patterns. Spike the router integration only if an Angular-owned route is needed. | A repeatable Angular component migration is demonstrated; legacy page regression suite covers both layouts and representative workflows; agreed backlog prioritizes later business slices and records router decision. |

### Release safeguards

- Keep changes behind a reversible build/config switch until the hybrid bootstrap has passed the full smoke matrix.
- For every migrated slice, test both mobile and desktop states, direct URL entry/reload, FI and SV, loading/error states, and navigation back into untouched AngularJS pages.
- Do not remove AngularJS files or dependencies merely because a new Angular equivalent exists; remove them only after a usage search and release validation show no remaining AngularJS consumers.
- Track remaining controllers, directives, routes, and shared services as migration inventory. The three-month goal is a safe hybrid platform and first Angular delivery—not completion of the rewrite.

## Repository evidence

Inventory was derived from `app/scripts/app.js`, `app/scripts/app.routes.js`, `app/scripts/controllers/`, `app/scripts/services/`, `app/scripts/models/`, `app/index.html`, `app/views/`, `bower.json`, `package.json`, `npm-shrinkwrap.json`, `Gruntfile.js`, and `test/karma.conf.js`.

Angular references: [version compatibility](https://angular.dev/reference/versions) and [UpgradeModule API](https://angular.dev/api/upgrade/static/UpgradeModule).
