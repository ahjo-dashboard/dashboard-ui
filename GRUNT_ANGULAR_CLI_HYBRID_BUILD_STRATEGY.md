# Grunt + Angular CLI hybrid build strategy

## Objective and current status

Keep the AngularJS/Grunt production build independently usable while Angular CLI builds and ships new Angular features during a gradual migration. Grunt remains the legacy build and deployment orchestrator; Angular CLI owns the Angular workspace. The two outputs are assembled into one deployment without running Angular bundles through legacy transforms.

The browser AngularJS runtime remains **1.5.11** and the Angular workspace uses **Angular 22.3.3** with `@angular/upgrade` and `UpgradeModule`.

| Area | Status | Evidence / boundary |
|---|---|---|
| Hybrid development POC | Verified | AngularJS and Angular run together using ngUpgrade; the Angular component rendered in an AngularJS view and was interactive. Some existing AngularJS navigation was manually exercised. |
| Legacy-only production build | Verified | `grunt build:legacy:prod` succeeds; its `dist` package was tested in a browser. |
| Hybrid production build | Verified | `grunt build:hybrid:prod` succeeds and copies Angular browser bundles to `dist/angular/browser`. |
| Hybrid distribution, local | Verified | The assembled hybrid `dist` was tested locally. |
| Deployment packaging | Verified | A deployment package was created and installed in a test environment. Initial testing there was successful. |
| Comprehensive regression / production readiness | Not verified | Broad route, browser, environment, operational, and release regression testing has not been completed. Do not treat the current results as production-readiness approval. |

These are reported test results, not a claim that this documentation update reran builds or tests.

## Current implementation and task execution order

The implementation is in [`Gruntfile.js`](Gruntfile.js), [`angular/angular.json`](angular/angular.json), [`angular/package.json`](angular/package.json), and [`angular/src/main.ts`](angular/src/main.ts).

### Legacy-only production build

```bash
grunt build:legacy:prod
```

The task runs, in order:

1. `build:prod`: `ngconstant:prod`, `newer:jshint`, `test`, then `build`.
2. `test`: cleans `.tmp`, wires Bower dependencies, builds styles, starts the test server, and runs Karma.
3. `build`: cleans `.tmp` and `dist`, wires dependencies, prepares usemin, builds/copies legacy assets, runs legacy transforms, rewrites references, and minifies HTML.
4. `legacy:restoreAngularJsBootstrap`: adds `data-ng-app="dashboard"` to the built host and removes the Angular module script references, checking that each expected Angular entry reference was present once before removal.

The resulting `dist` is the rollback/legacy-only artifact. The source host is not rewritten by the restore task; it transforms the built `dist/index.html`.

### Hybrid production build

```bash
grunt build:hybrid:prod
```

This runs the same `build:prod` sequence first, including its legacy test/build steps and `clean:dist`, then runs `hybrid:assemble`:

1. `exec:angular_build` invokes `npm --prefix angular run build:production -- --output-hashing=none`.
2. Angular CLI writes its browser output under `.tmp/angular/browser`.
3. `copy:angular` copies that browser output to `dist/angular/browser`, excluding Angular CLI's generated `index.html`.
4. `hybrid:verify` checks for `dist/angular/browser/main.js` and `dist/angular/browser/polyfills.js`.

The production Angular command runs **after** Grunt's clean and legacy build, so the Angular output is not removed by `clean:dist`. Grunt does not concatenate, annotate, minify, revision, or usemin-rewrite the copied Angular bundles.

`build:hybrid:prod` is the implemented and tested environment-specific hybrid wrapper. Hybrid wrappers for other environments are planned, not implemented. Existing `ngconstant` environment configurations remain available through the legacy Grunt build tasks; this does not mean other hybrid builds or deployment environments have been validated.

The hybrid host is the legacy host copied by the ordinary Grunt build. It has no AngularJS auto-bootstrap attribute and contains module references to `/angular/browser/polyfills.js` and `/angular/browser/main.js`. `main.ts` registers the downgraded Angular component on the existing `dashboard` AngularJS module, starts the Angular module, then starts AngularJS through `UpgradeModule.bootstrap(document.body, ['dashboard'])`. The legacy-only post-build task restores AngularJS auto-bootstrap and strips those module references.

### Development workflow

The reported hybrid development POC used the Grunt development server and Angular CLI watch build:

```bash
grunt serve
npm --prefix angular run watch
```

These are separate processes. Grunt's `serve` task cleans `.tmp` at startup, and Angular CLI writes its watch output inside `.tmp/angular/browser`; the recommended startup order is to start `grunt serve` before the Angular watch process. If Grunt cleans `.tmp` after the watch output is generated, rerun the watch build. The host loads the browser bundles from `/angular/browser/`. Existing `grunt serve` behavior is otherwise unchanged.

### Angular output and bundle contract

- `angular/angular.json` sets `outputPath` to `../.tmp/angular`; the application builder emits browser files in the `browser` subdirectory.
- The production configuration specifies hashed output by default, but the Grunt production integration explicitly passes `--output-hashing=none`. The current host therefore references the stable `polyfills.js` and `main.js` names.
- `copy:angular` copies all files under `.tmp/angular/browser` except `index.html`, preserving any additional browser output alongside the entry bundles.
- The Angular CLI-generated index is not the deployment host. Grunt's legacy `app/index.html` remains the shared host template.
- Angular assets remain outside the legacy usemin blocks and transforms. Avoid adding Angular CLI bundles to legacy `concat`, `ngAnnotate`, `uglify`, `filerev`, or usemin inputs.
- The current `hybrid:verify` is intentionally narrow: it checks for the two entry bundle files, not all references, chunks, or runtime behavior.

## Environment configuration and packaging

`ngconstant` generates `app/scripts/app.env.js`. Its default configuration reads `conf/app.env.default.json`; named Grunt configurations such as `prod`, `dev`, and test/deployment variants read their corresponding `custom/conf/app.env.<name>.json` files. In particular, `build:prod` runs `ngconstant:prod` before lint, tests, and the Grunt build. Keep environment values out of this document and do not duplicate them in Angular source.

At present, this is the legacy AngularJS environment-configuration path. If an Angular feature needs the same values, prefer a typed runtime adapter over the upgraded AngularJS `ENV` or another explicit shared boundary. Do not assume Angular CLI receives `ngconstant` values simply because Grunt generated `app.env.js`; the Angular build runs later and does not currently have an environment-specific Angular configuration step. Never bake secrets into browser bundles.

To package whichever build was assembled most recently, the verified command is:

```bash
npm exec -- grunt compress:project
```

The configured `compress:project` target archives the contents of `dist` as `dist.zip`. For a hybrid deployment, run packaging after `grunt build:hybrid:prod`; for a legacy-only package, run it after `grunt build:legacy:prod`.

**Current limitation:** `custom/tools/postbuild.sh` was absent. `grunt preparedeploy` failed because `grunt-exec` attempted to execute an empty command for the post-build step. Packaging succeeded with the `compress:project` command above; do not rely on `preparedeploy` while the script is absent.

## Verified results versus remaining validation

### Verified

- The AngularJS 1.5.11 and Angular 22.3.3 development POC works with ngUpgrade.
- `grunt build:legacy:prod` succeeds and its legacy-only `dist` package works in a browser.
- `grunt build:hybrid:prod` succeeds and copies Angular production bundles to `dist/angular/browser`.
- The assembled hybrid distribution has been tested locally.
- A deployment package was installed in a test environment; initial testing there was successful.

### Not established yet

- Comprehensive regression coverage for all routes, views, roles, browsers, and deployment environments.
- Full acceptance of the test-environment deployment or production readiness.
- CI/CD reproducibility, clean-machine installation, rollback procedures, and operational monitoring.
- Angular CLI unit-test coverage or a maintained-browser automated hybrid smoke suite.
- Angular/AngularJS service injection, broad change-detection interactions, and all component lifecycle cases.
- That every Angular asset reference, lazy chunk, or future emitted file is validated by `hybrid:verify`.
- That packaging and any custom post-build behavior are validated for every deployment target.

The existing Grunt Karma test task remains the legacy suite; it is not comprehensive hybrid browser coverage. The successful production builds and initial test-environment checks reduce build/integration uncertainty, but do not replace the remaining regression and release checks.

## Architecture boundaries and remaining risks

- **Bootstrap ownership:** the hybrid host must use programmatic `UpgradeModule.bootstrap` and must not also use AngularJS auto-bootstrap. The legacy-only output intentionally restores `data-ng-app` and removes the Angular module scripts.
- **Legacy runtime:** AngularJS 1.5.11 is end-of-life; the hybrid is a migration bridge, not a long-term framework support strategy.
- **Environment configuration:** `ngconstant` updates only the legacy AngularJS environment module. Future Angular use needs an explicit shared runtime configuration contract.
- **Asset integrity:** Angular assets must stay intact after CLI output and copying. The existing verification only asserts the two entry files exist; add reference/chunk checks if output complexity grows.
- **Routing:** existing UI-Router 0.2.18 remains the owner of current states. Hosting downgraded Angular components from legacy views is the current coexistence approach. Moving state ownership to Angular or adopting `@uirouter/angular-hybrid` is a separate migration and must not load competing router runtimes.
- **Toolchains:** Angular dependencies and scripts remain under `angular/`, separate from the legacy root dependency graph. Validate the required Node/npm setup in the actual CI and deployment-build environment rather than assuming a single toolchain.
- **Distribution:** `dist` is cleared by the legacy build. Always complete the selected legacy or hybrid build before invoking deployment packaging, and do not package a stale or partially assembled `dist`. `preparedeploy` currently fails when `custom/tools/postbuild.sh` is absent; use the verified `compress:project` command to package `dist`.

## Recommended next steps

1. Run a comprehensive regression pass against the hybrid `dist` in a maintained browser, including representative AngularJS routes, the Angular component, refresh/deep links, browser history, and duplicate-bootstrap/runtime errors.
2. Repeat that validation in the test environment across the supported deployment configurations; record failures and coverage rather than treating initial checks as full acceptance.
3. Verify packaging from a clean build sequence, including the contents of `dist.zip` and the documented legacy-only rollback path; resolve the empty-command failure before relying on `preparedeploy`.
4. Add or define an automated hybrid smoke check and strengthen `hybrid:verify` when needed to detect broken host references or missing emitted assets.
5. Before Angular code consumes environment data or owns routes, specify and test those boundaries independently; preserve the current AngularJS route behavior until such a migration is approved.
6. Keep `grunt build:legacy:prod` available until the hybrid release has passed the agreed regression and deployment gates.

## Repository references

- [`Gruntfile.js`](Gruntfile.js) — environment generation, task order, asset copying, hybrid verification, and packaging
- [`angular/angular.json`](angular/angular.json) — Angular CLI builder, output path, and production configuration
- [`angular/package.json`](angular/package.json) — Angular build and watch commands and workspace dependencies
- [`angular/src/main.ts`](angular/src/main.ts) — ngUpgrade registration and hybrid bootstrap
- [`HYBRID_BOOTSTRAP_SPIKE.md`](HYBRID_BOOTSTRAP_SPIKE.md) — development POC scope and test evidence
- [`app/index.html`](app/index.html) — shared host template and Angular browser entry references
- [`test/karma.conf.js`](test/karma.conf.js) — legacy Karma test configuration
