# Grunt + Angular CLI hybrid build strategy

## Objective

Keep the existing AngularJS/Grunt production build independently usable while Angular CLI builds and ships new Angular features over a long migration. Grunt remains the legacy build and deployment orchestrator; Angular CLI owns only the Angular workspace. The two build outputs are assembled into one deployable application without feeding Angular bundles through legacy transforms.

The current target is Angular 22.x with the browser AngularJS runtime left at 1.5.11. Do not change the AngularJS runtime or the root build toolchain as a prerequisite to introducing the Angular build.

## Current Grunt pipeline

The pipeline in [`Gruntfile.js`](Gruntfile.js) is environment-oriented and should be treated as the current production baseline:

- `ngconstant:<env>` writes the environment-specific `app/scripts/app.env.js`. Tasks such as `build:dev` and `build:prod` run it before lint, test, and build.
- `build` cleans `.tmp` and `dist`, runs `wiredep`, prepares usemin from [`app/index.html`](app/index.html), builds Sass/images, creates the AngularJS template cache, concatenates legacy scripts, annotates them, copies assets, minifies/revisions them, rewrites usemin references, and minifies HTML.
- The two usemin blocks in `app/index.html` separate Bower vendor files from application scripts. `wiredep` also updates these blocks from `bower.json`.
- `serve` cleans `.tmp`, runs `wiredep` and Sass tasks, then serves `.tmp`, Bower components, and `app`. Its existing watch targets do not include Angular source.
- `test` cleans `.tmp`, runs `wiredep`, Sass, and the Karma/Jasmine suite using PhantomJS.
- `copy:dist` copies the legacy app, locale JSON, and Bootstrap fonts. It does not currently package an Angular CLI output.
- `preparedeploy` runs the optional custom post-build script and compresses `dist`; it must run after Angular assets have been assembled.

The key boundaries are therefore the host page, Grunt's `clean:dist`/`.tmp` behavior, usemin's HTML blocks, `copy:dist`, and the point at which the deployment archive is created.

## Recommended ownership and output contract

```text
AngularJS source + Bower assets ── Grunt legacy build ──┐
                                                       ├── dist/ (one deployment)
Angular source + npm lockfile ── Angular CLI build ─────┘
```

- Keep [`app/index.html`](app/index.html) as the canonical legacy host template. The legacy-only build keeps its `ng-app`; the hybrid build creates a transformed copy for `dist/index.html` with automatic bootstrap removed. Each deployed artifact still has one host page.
- Keep Angular source, `package.json`, and `package-lock.json` under `angular/`; do not add Angular CLI dependencies to Bower or the root legacy dependency graph.
- Let Angular CLI emit a self-contained browser build under `angular/dist/` (verify the CLI's actual `browser/` subdirectory for the selected builder).
- Copy that output to `dist/angular/`. Keep all Angular runtime files, lazy chunks, styles, and assets together under that path.
- Keep the AngularJS vendor and application bundles in their existing locations, such as `dist/scripts/vendor.js` and `dist/scripts/scripts.js`.
- Add only a small integration boundary: Angular bootstrap, route/component registration where required, an asset reference/injection point, and the Grunt tasks that build/copy those assets.

This separation means `grunt build` can remain a usable legacy-only build while a new hybrid build task composes both outputs.

## Build/task strategy

### Phase 0: preserve a known-good legacy build

1. Capture the output and smoke-test results for the current environment-specific task, for example `grunt build:dev`.
2. Keep the existing `build`, `build:<env>`, `serve`, `test`, and `preparedeploy` task behavior unchanged initially. In particular, do not remove `ng-app` from the source host used by the legacy-only build.
3. Keep the Angular CLI workspace lockfile and Node requirements separate. Angular 22 currently requires a modern Node/TypeScript toolchain; the root manifest contains legacy Grunt/Karma/PhantomJS tooling and an old Angular CLI beta dependency.
4. Establish a distinct Angular CLI build/test command and confirm it works before wiring it into Grunt.

### Phase 1: independent Angular build

- Create an Angular 22 CLI workspace under `angular/`, with an NgModule-based hybrid entry point using `UpgradeModule`.
- Build Angular code only. Do not import or bundle another AngularJS runtime; the host page supplies the existing Bower AngularJS 1.5.11 runtime once.
- Direct Angular CLI output to `angular/dist/` so Grunt's `clean:server` and `clean:dist` operations on `.tmp` do not delete it.
- Keep the CLI-generated `index.html` as build metadata/input only; it is not deployed.
- Configure Angular's global styles to avoid reimporting Bootstrap 3 or the existing application-wide Sass bundle. Keep Angular component styles encapsulated where practical.

### Phase 2: local development

The current Grunt server already serves `.tmp` and `app`, but not `angular/dist`. Add an explicit static mount for the Angular browser output, for example:

```js
connect().use(
    '/angular',
    serveStatic('./angular/dist/browser')
)
```

Use the actual Angular CLI output directory if it differs. Start a separate `grunt serve:hybrid` task and Angular CLI watch/build process; leave the existing `grunt serve` behavior unchanged. The hybrid serve task should copy/transform the host into `.tmp/index.html`, remove `data-ng-app` in that copy, and add Angular entry references there. Since the existing middleware serves `.tmp` before `app`, it can serve the generated hybrid host while the source `app/index.html` remains untouched. Run Angular CLI output outside `.tmp` so Grunt cleanup cannot delete it.

Load Angular browser assets from the generated hybrid host, outside the legacy `build:js` usemin block. Preserve Angular CLI attributes such as `type="module"`. Load the Angular entry after the AngularJS runtime and application scripts have registered their modules, and start the hybrid bootstrap only once. The legacy host retains `data-ng-app="dashboard"`; only the generated hybrid host removes it, so automatic and programmatic bootstrapping are never active together.

### Phase 3: distribution assembly

Add a new opt-in hybrid orchestration task rather than changing the legacy task graph first. For example:

```text
build:hybrid:<env>
  build:<env>              # existing env generation, lint, tests, and Grunt dist build
  angular:build            # Angular CLI production build
  copy:angular             # angular/dist browser output -> dist/angular
  inject:angular-assets    # merge Angular entry scripts/styles into dist/index.html
  hybrid:verify            # validate references and required output files
```

Sequence details:

1. Run the existing environment-specific Grunt task first. It invokes `ngconstant:<env>`, tests, and the legacy `build`, including `clean:dist`.
2. Run Angular CLI after the legacy `clean:dist`; that task deletes `.tmp`, so an Angular output placed there before the Grunt build would be lost.
3. Copy the full Angular browser output, including lazy chunks and assets, into `dist/angular/`.
4. Generate the hybrid `dist/index.html` from the copied legacy host by removing `ng-app` and injecting Angular script/style references outside the legacy usemin blocks. A small Grunt task can read the Angular CLI-generated index/manifest and prefix its paths with `angular/`.
5. Preserve module/defer/crossorigin attributes emitted by the CLI. Keep Angular bundles out of `concat`, `ngAnnotate`, `uglify`, `filerev`, and usemin's legacy JS flow.
6. Run HTML minification on the final hybrid host if required, then run `preparedeploy` so custom packaging and the zip include both builds.

For an initial PoC, deterministic Angular filenames can simplify integration. For a sustained production pipeline, prefer Angular CLI hashed names with a generated asset manifest/script fragment; do not hard-code hashed filenames in source HTML. The Angular CLI index must never replace the legacy host index.

### Environment configuration

`ngconstant:<env>` is currently the source of truth for legacy `ENV` and `G_APP`. Do not maintain a second handwritten copy of API URLs or environment settings in Angular.

- If the first Angular feature needs only page-local state, keep it independent of environment data.
- When Angular needs legacy configuration, expose the existing AngularJS `ENV` through a typed upgrade adapter at runtime, or generate one shared environment artifact consumed by both frameworks.
- If an Angular build consumes an environment-specific generated file, ensure the selected `ngconstant:<env>` runs first and add that dependency to the hybrid task. Avoid baking secrets into Angular bundles.

## Routing/build boundary

The build pipeline must support both steps of the routing migration:

1. **Initial coexistence:** existing UI-Router 0.2.18 remains the owner of all current states. A thin legacy route/template can host a downgraded Angular component; the Angular page itself stays in Angular. This avoids changing route behavior just to integrate the new build.
2. **Angular-owned states, when needed:** replace the old router runtime with a compatible `@uirouter/angular-hybrid` stack in a separately tested change. Do not load both old and hybrid UI-Router runtimes. Keep existing AngularJS state declarations working, adapt transition-event hooks, and register Angular states in the Angular build.

The asset pipeline must not decide routing ownership. It should package both frameworks' bundles and preserve one shared host page and one router strategy.

## Testing and CI

Keep test concerns separate and add an integration gate:

- `legacy-test`: current `grunt test`, still using the Bower AngularJS runtime and Karma suite.
- `angular-test`: Angular CLI unit/type/template checks in a modern supported browser/toolchain.
- `hybrid-smoke`: serve the assembled distribution and verify bootstrap, an Angular page, representative AngularJS routes, reload/deep links, browser history, and no duplicate runtime/bootstrap errors.
- `hybrid-build`: build the environment-specific legacy output, build Angular, assemble the single `dist`, then run smoke tests before compression/deployment.

The current PhantomJS runner is not an adequate browser test for Angular 22. Keep it for legacy tests if needed, but run the hybrid integration smoke test in a maintained browser.

Because Angular 22's Node requirements are newer than the legacy toolchain's baseline, first test whether both builds run under one supported Node version. If not, use separate CI jobs/steps with pinned Node versions, pass the Angular output as an artifact, and assemble it with the legacy `dist` before deployment. Ensure only one final packaging stage can publish the combined artifact.

## Migration phases and exit gates

| Phase | Change | Exit gate |
|---|---|---|
| 0. Baseline | Record Grunt task outputs, environment variants, route smoke tests, and current asset names. | Existing `build:<env>` remains reproducible. |
| 1. Isolated CLI | Add Angular workspace and independent build/test commands. | CLI build leaves Grunt files and Bower state untouched. |
| 2. Hybrid bootstrap | Add `UpgradeModule`; remove auto-bootstrap only in the hybrid host configuration. | Existing AngularJS app starts once and all baseline routes pass. |
| 3. Dual-output dev | Serve Angular output alongside `.tmp` and `app`; use a separate watch process. | Angular edits refresh without breaking Grunt watch, tests, or cleanup. |
| 4. Combined distribution | Add opt-in hybrid build/copy/asset-injection tasks. | Final `dist` contains both bundles; legacy files are unchanged by Angular transformations. |
| 5. Incremental migration | Add Angular components/routes as small slices under the established output contract. | Each slice passes legacy, Angular, and hybrid regression checks before deployment. |

Keep `grunt build:<env>` available as a rollback path until the combined build has passed release validation for every deployment environment.

## Repository references

- [`Gruntfile.js`](Gruntfile.js) — task definitions, clean, connect, usemin, copy, tests, and build ordering
- [`app/index.html`](app/index.html) — Bower scripts and legacy usemin blocks
- [`bower.json`](bower.json) — legacy vendor dependency source
- [`package.json`](package.json) — legacy Node/Grunt/Karma dependency graph
- [`test/karma.conf.js`](test/karma.conf.js) — legacy test runtime and browser
