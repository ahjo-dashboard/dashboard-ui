# AngularJS migration inventory

## Scope and conventions

Inventory covers the application declarations in `app/scripts/`, the templates in `app/views/`, and routes in `app/scripts/app.routes.js`.

- **P1** — early/foundation slice; migrate or provide an Angular facade as soon as the first Angular page needs it.
- **P2** — next low-risk or read-only slice after bootstrap and shared adapters are stable.
- **P3** — defer until its business workflow is selected and parity tests exist.
- **P4** — retain in AngularJS or verify usage before investing; includes legacy DOM behavior and source-only entries.
- **Complexity** is migration complexity, not source size: **L** low, **M** medium, **H** high.
- Dependencies list declared AngularJS DI dependencies. View inputs, router state, modal locals, and cross-component event/storage coupling are noted separately where material.

The app loads 13 of the 15 controller files from `app/index.html`. `modalFileCtrl` and `remarkCtrl` are source-only in this entry point and have no in-repository template/route reference found; verify whether deployment-specific code uses them. Nineteen directive files are loaded. No application-defined AngularJS `.filter()` registrations were found.

## Controllers

| Name | Responsibility | Dependencies | Priority | Complexity | Recommended Angular replacement |
|---|---|---|---|---|---|
| [`homeCtrl`](app/scripts/controllers/home.ctrl.js) | Root shell navigation, menu state and shared view helpers. | `$log`, `$scope`, `$state`, `$rootScope`, `$stateParams` | P3 | H | Preserve AngularJS shell initially; later replace with an Angular shell/facade for navigation and shared UI state. |
| [`overviewCtrl`](app/scripts/controllers/overview.ctrl.js) | Landing overview; meeting/signing visibility, selection/login, polling and environment logout. | `$scope`, `$log`, `ENV`, `SigningOpenApi`, `$state`, `$rootScope`, `CONST`, `$stateParams`, `MTGD`, `StorageSrv`, `$http`, `Utils`, `DialogUtils`, `AhjoMeetingSrv`, `$timeout` | P3 | H | Angular overview page plus typed meeting/signing facades and explicit layout state. |
| [`meetingStatusCtrl`](app/scripts/controllers/meeting.status.ctrl.js) | Meeting/topic state, polling/event reconciliation, access rules, status changes, and meeting actions. | `$log`, `$scope`, `$rootScope`, `$stateParams`, `$state`, `CONST`, `StorageSrv`, `ENV`, `AhjoMeetingSrv`, `$timeout`, `Utils`, `DialogUtils`, `$uibModal`, `PROPS`, `MTGST` | P3 | H | Angular meeting-status page/facade with typed state and event stream; migrate only with workflow parity tests. |
| [`meetingDetailsCtrl`](app/scripts/controllers/meeting.details.ctrl.js) | Meeting details, topic panes, attachment/material selection, proposals/remark/decisions/motions navigation and modals. | `$log`, `$rootScope`, `$scope`, `$state`, `CONST`, `StorageSrv`, `AttachmentData`, `ListData`, `PROPS`, `Utils`, `$timeout`, `ENV`, `$uibModal`, `AhjoMeetingSrv` | P3 | H | Angular meeting-details feature composed from separately migrated leaf components and domain services. |
| [`menuCtrl`](app/scripts/controllers/menu.ctrl.js) | Navigation menu and open signing count; routes to overview/info/signing areas. | `$log`, `$state`, `$rootScope`, `AhjoMeetingsSrv`, `SigningOpenApi`, `CONST` | P2 | M | Angular navigation component backed by route facade and signing-count service. |
| [`loginCtrl`](app/scripts/controllers/login.ctrl.js) | Test-environment user selection/login and error handling. | `$log`, `$http`, `$state`, `ENV`, `CONST`, `$timeout`, `Utils`, `StorageSrv`, `DialogUtils` | P3 | H | Angular login page plus typed authentication/test-user service; preserve cookie and session semantics. |
| [`signStatusCtrl`](app/scripts/controllers/sign.status.ctrl.js) | Signing request detail/status actions, signer/person lookup, attachment selection and transitions. | `$log`, `$scope`, `$state`, `SigningAttApi`, `$sce`, `$timeout`, `$uibModal`, `ENV`, `SigningOpenApi`, `SigningPersonInfoApi`, `CONST`, `$rootScope`, `SigningDocSignaturesApi`, `ListData`, `$stateParams`, `StorageSrv`, `Utils`, `SigningUtil` | P3 | H | Angular signing-detail page with a signing API facade and explicit navigation/dialog contracts. |
| [`signDetailsCtrl`](app/scripts/controllers/sign.details.ctrl.js) | Signing document/attachment display, PDF URLs, status pane and layout actions. | `$log`, `$state`, `$rootScope`, `ENV`, `CONST`, `StorageSrv`, `ListData`, `SigningUtil`, `Utils`, `$timeout`, `$scope` | P3 | H | Angular document-detail page; keep legacy PDF viewer until replacement behavior is validated. |
| [`docSignersCtrl`](app/scripts/controllers/docsigners.ctrl.js) | Loads selected signing item from storage and handles return to home. | `$log`, `$scope`, `CONST`, `StorageSrv`, `$state` | P2 | L | Small Angular route/page state; consume a typed selected-item/navigation facade. |
| [`listCtrl`](app/scripts/controllers/list.ctrl.js) | Displays/selects attachment list data and returns selected attachment to the signing flow. | `$log`, `$scope`, `$state`, `StorageSrv`, `CONST`, `Utils`, `AttachmentData` | P2 | M | Angular attachment-list page with typed attachment DTOs and output event. |
| [`infoDialogCtrl`](app/scripts/controllers/infodialog.ctrl.js) | Presents localized information/error dialog content. | Modal locals: `titleStrId`, `bodyStrId`, `isError` | P2 | L | Angular info/error dialog component and dialog service. |
| [`progressDialogCtrl`](app/scripts/controllers/progressdialog.ctrl.js) | Presents localized progress dialog content. | Modal locals: `titleStrId`, `bodyStrId` | P2 | L | Angular progress dialog component, coordinated with an Angular dialog service. |
| [`helpDialogCtrl`](app/scripts/controllers/help.mtg.ctrl.js) | Help dialog navigation/anchor scrolling and meeting-status display helpers. | `$rootScope`, `$log`, `$location`, `$anchorScroll`, `$scope`, `$timeout` | P2 | M | Angular help page/dialog with router fragments and a typed status-display helper. |
| [`modalFileCtrl`](app/scripts/controllers/modalfile.ctrl.js) **(not loaded)** | Displays a file/blob in a modal and revokes created object URLs. | `$log`, `$sce`, `$scope`, `$uibModalInstance`; modal locals `aUrl`, `aBlob`, `aHeading` | P4 | M | If still used, Angular file-preview dialog with `URL.revokeObjectURL` lifecycle cleanup. |
| [`remarkCtrl`](app/scripts/controllers/remark.ctrl.js) **(not loaded)** | Validates/reads remark-related topic state; no current route/template usage found. | `$log`, `$scope`, `StorageSrv`, `CONST` | P4 | L | Verify whether dead code; otherwise replace with typed topic-state facade or remove after usage audit. |

## Services, factories, and model providers

| Name | Responsibility | Dependencies | Priority | Complexity | Recommended Angular replacement |
|---|---|---|---|---|---|
| [`AhjoMeetingsSrv`](app/scripts/services/ahjo.meetings.srv.js) | Fetches the meeting collection from the configured Ahjo endpoint. | `$log`, `$http`, `ENV`, `$q`, `$timeout` | P1 when needed | M | `MeetingsApiService` using `HttpClient`, typed response and shared endpoint configuration. |
| [`AhjoMeetingSrv`](app/scripts/services/ahjo.meeting.srv.js) | Meeting detail/events/decisions/motions, login/logout, state mutations, response/error normalization. | Declared: `$log`, `$http`, `ENV`, `$q`, `$timeout`, `Utils`, `CONST`, `MotionResource`, `MotionResourceSubmit`. `updateDataToSali` also references undeclared `StorageSrv`, `$state`, and `self.data.selection`. | P2 | H | Split into typed `MeetingApiService` plus meeting/event facades; first verify/fix the `updateDataToSali` contract, which is called by meeting controllers. |
| [`MotionResource`](app/scripts/services/ahjo.meeting.srv.js) | `$resource` GET for meeting motions. | `$resource`, `ENV` | P2 | M | Typed `HttpClient` GET method within `MeetingApiService`. |
| [`MotionResourceSubmit`](app/scripts/services/ahjo.meeting.srv.js) | `$resource` PUT for motion updates. | `$resource`, `ENV` | P3 | M | Typed `HttpClient` mutation method with contract tests. |
| [`AhjoProposalsSrv`](app/scripts/services/ahjo.proposals.srv.js) | Proposal GET/POST/DELETE resource. | `$resource`, `ENV` | P3 | H | `ProposalApiService`; preserve payload and publication/deletion semantics. |
| [`AhjoRemarkSrv`](app/scripts/services/ahjo.remark.srv.js) | Own-remark GET/POST/DELETE resource. | `$resource`, `ENV` | P3 | M | `RemarkApiService` with typed DTOs and save/error behavior. |
| [`SigningOpenApi`](app/scripts/services/ahjosign.srv.js) | Read and save signing documents. | `$resource`, `ENV` (implicit DI in source) | P2 | M | `SigningApiService` methods for open documents and document updates. |
| [`SigningClosedApi`](app/scripts/services/ahjosign.srv.js) | Query closed signing documents by year. | `$resource`, `ENV` (implicit DI in source) | P2 | M | `SigningApiService` method with typed year/query response. |
| [`SigningPersonInfoApi`](app/scripts/services/ahjosign.srv.js) | Cached person-information lookup. | `$resource`, `ENV` (implicit DI in source) | P2 | M | `SigningApiService` or `PersonInfoService` with explicit cache policy. |
| [`SigningDocSignaturesApi`](app/scripts/services/ahjosign.srv.js) | Fetch signer/signature status for a signing request. | `$resource`, `ENV` (implicit DI in source) | P2 | M | Typed `SigningApiService` signer-status method. |
| [`SigningAttApi`](app/scripts/services/ahjosign.srv.js) | Fetches PDF attachment bytes and transforms them to a `Blob`. | `$resource`, `ENV`, `$log` (implicit DI in source) | P2 | M | `HttpClient` blob/array-buffer method with explicit response and object-URL lifecycle. |
| [`SigningUtil`](app/scripts/services/ahjosign.srv.js) | Parses attachment-info JSON strings returned by signing APIs. | `$log` | P2 | L | Pure typed mapper/parser with malformed-data tests. |
| [`StorageSrv`](app/scripts/services/storage.srv.js) | In-memory key store with selected session-storage persistence and reset/delete semantics. | `CONST`, `$log` | P1 bridge; later port | M | Typed Angular storage service preserving key lifetime and session behavior; bridge temporarily if legacy consumers remain. |
| [`DialogUtils`](app/scripts/services/dialogutils.srv.js) | Help/info/error/progress dialogs, close-all and legacy modal-active flag. | `$log`, `$q`, `$uibModal`, `$timeout`, `$rootScope`, `ngDialog`, `CONST` | P2 | H | Angular dialog service/components; keep a compatibility adapter until old callers are migrated. |
| [`Utils`](app/scripts/services/utils.srv.js) | Device/browser checks, attachment/error parsing, error dialogs, object lookup and new-window helper. | `$log`, `$window`, `CONST`, `AttachmentData`, `DialogUtils` | P2 | H | Split into pure utility functions, `DeviceInfo`, and an error/dialog facade; do not port as one monolithic service. |
| [`AttachmentData`](app/scripts/models/attachment.model.js) | Constructs attachment view models with publicity, button and page metadata. | `$log`, `CONST` | P2 | L | Typed `Attachment` interface/DTO mapper; avoid `instanceof` coupling across framework boundary. |
| [`ListData`](app/scripts/models/list.model.js) | Groups meeting/signing attachments and maps backend data into list models. | `AttachmentData`, `$log`, `ENV`, `Utils` | P2 | M | Typed list/attachment mappers plus a signing attachment URL builder. |
| [`PROPS`](app/scripts/app.constants.js) | Proposal publication/type values and event names. | `CONST` | P3 | L | Typed Angular constants/enums and proposal policy configuration. |

### Shared injected configuration tokens

These are not services, but are dependencies throughout the inventory and must be bridged or typed deliberately:

| Name | Responsibility | Migration note |
|---|---|---|
| `CONST` | Global application states, statuses, roles, keys, API codes and event names. | Move to typed constants/enums by domain; avoid converting the entire object in one pass. |
| `ENV` | Generated environment URLs, HTTP methods and feature flags. | Expose the Grunt-generated value through an Angular injection token initially; do not duplicate environment URLs. |
| `G_APP` | Build-generated application version. | Angular `InjectionToken` or build-time typed config. |
| `MTGD` | Open/closed meeting list view values. | Typed enum in meeting feature. |
| `MTGST` | Meeting/topic status-action mapping. | Typed meeting workflow configuration. |
| `PROP` | Proposal component display/edit modes. | Typed proposal enum. |

## Directives

| Name | Responsibility | Dependencies / coupling | Priority | Complexity | Recommended Angular replacement |
|---|---|---|---|---|---|
| [`adContent`](app/scripts/adcontent.directive.js) | Repeats and renders supplied HTML content. | Isolated `header` and `content` bindings; `ng-bind-html`. No template usage found. | P4 | L | Small presentational component if a live consumer is identified; retain sanitization policy. |
| [`adMeetings`](app/scripts/admeetings.directive.js) | Meeting list, agency/role filters, event polling and meeting selection. | `AhjoMeetingsSrv`, `AhjoMeetingSrv`, `StorageSrv`, `Utils`, `ENV`, `CONST`, `$rootScope`, `$translate`, `$timeout`; bindings for visible state and selection callback. | P3 | H | Angular meeting-list component using a typed `MeetingsApiService`, filter inputs and selection output. |
| [`dbConfirm`](app/scripts/confirm.directive.js) | Confirmation modal with optional checkbox, enabled bypass, accept/reject callbacks. | `$uibModal`, `DialogUtils`, `$rootScope`, `CONST`; direct DOM click binding; used in meeting/proposal/motion views. | P2 | H | Angular confirmation dialog component/service; expose a typed result instead of mutating the legacy config object. |
| [`contenteditable`](app/scripts/contenteditable.directive.js) | Adapts `contenteditable` element HTML to AngularJS `ngModel`. | `ngModel`, declared-but-unused `$log`, `element.html`, DOM events and `$apply`; no template use found. | P4 | M | Angular form control implementing `ControlValueAccessor`; define allowed HTML/sanitization and blur/change semantics first. |
| [`dbDecisions`](app/scripts/decisions.directive.js) | Displays decisions and voting records, tracks selection and applies live updates. | `AhjoMeetingSrv`, `StorageSrv`, `CONST`, `PROPS`, `$rootScope`, `$timeout`; watches and app-wide events. | P3 | H | Angular decisions/voting feature with typed API facade and observable meeting-event stream. |
| [`docSigners`](app/scripts/docsigners.directive.js) | Loads and displays signer roles, names, statuses and timestamps. | `$log`, `$scope`, `$rootScope`, `CONST`, `Utils`, `SigningDocSignaturesApi`; `item` and mobile inputs. | P2 | M | Angular read-only signer-status component with typed input and signing API facade. |
| [`dbImgviewer`](app/scripts/imgviewer.directive.js) | Confidential image-page viewer with paging, zoom and loading state. | `$log`, `$q`, `$http`, `$scope`; mutable file config, scope watch, base64 response rendering. | P3 | H | Angular image/document viewer component plus typed blob/image API; verify security and lifecycle behavior. |
| [`dbLink`](app/scripts/link.directive.js) | Download/open document link with label, CSS class and disabled state. | `$log`; `config`, `uri`, `setDisabled` bindings. | P1 | L | Angular anchor/download component with typed inputs; easiest directive parity slice. |
| [`dbMotions`](app/scripts/motions.directive.js) | Lists motions; submits, supports/removes support, marks read and reflects meeting state. | `$log`, `StorageSrv`, `CONST`, `$rootScope`, `$scope`, `AhjoMeetingSrv`, `Utils`, `$timeout`; root-scope event and storage watches; uses `dbConfirm`/`dbTextarea`. | P3 | H | Angular motion feature with typed mutation service, confirmation component and event stream. |
| [`dbObs`](app/scripts/observer.directive.js) | Reports element size changes after readiness/class changes to parent scope. | `$log`, `$timeout`, parent-scope callbacks, raw DOM element and class/size observation. No template use found. | P4 | H | Replace by CSS/layout or an Angular `ResizeObserver` directive; do not carry the raw-scope callback API forward. |
| [`adOpenSignreqs`](app/scripts/opensignreqs.directive.js) | Lists open/closed signing requests, fetches prior years, filters/sorts and navigates to selected request. | `$log`, `SigningOpenApi`, `SigningClosedApi`, `$scope`, `$state`, `$rootScope`, `CONST`, `StorageSrv`, `Utils`; `closeditems` binding. | P3 | H | Angular signing-request list with typed query/filter state and a route-selection output. |
| [`dbPdf`](app/scripts/pdf.directive.js) | Replaces its contents with a compiled PDF iframe and hides it while legacy modals are active. | `$compile`, `$rootScope.isModalActive`, `CONST`; dynamic DOM replacement; documented legacy-browser workarounds in calling controllers. | P4 | H | Keep AngularJS-owned initially; later use an Angular PDF viewer/iframe component with explicit modal visibility and browser support tests. |
| [`dbProposal`](app/scripts/proposal.directive.js) | Proposal collapse/edit/save/publish/delete workflow with confirmation and unsaved state. | `AhjoProposalsSrv`, `StorageSrv`, `PROPS`, `PROP`, `Utils`, `DialogUtils`, `$rootScope`, `$timeout`; parent callbacks and global proposal events. | P3 | H | Angular proposal editor component backed by `ProposalApiService`; migrate with its list parent as a vertical slice. |
| [`dbProposalList`](app/scripts/proposalList.directive.js) | Loads proposals, creates drafts, tracks counts/unsaved changes and coordinates proposal events. | `$log`, `$scope`, `AhjoProposalsSrv`, `PROPS`, `$rootScope`, `CONST`, `StorageSrv`; `topic` input; contains child `dbProposal`. | P3 | H | Angular proposal-list feature with typed state and child editor outputs; migrate together with `dbProposal`. |
| [`dbRemark`](app/scripts/remark.directive.js) | Loads and edits a topic remark; save/cancel and unsaved-change notification. | `$log`, `$scope`, `AhjoRemarkSrv`, `$rootScope`, `CONST`, `DialogUtils`; `topic` input and deep watch. | P3 | H | Angular remark editor component with typed API state and explicit dirty-state output. |
| [`respDropd`](app/scripts/respdropd.directive.js) | Repositions dropdown based on viewport and parent dimensions. | `$log`, `$window`, `$timeout`, direct geometry reads and parent/element CSS mutations. No template use found. | P4 | H | Replace with CSS or a maintained overlay/positioning primitive if still required. |
| [`dbSelection`](app/scripts/selection.directive.js) | Rebuilds select options by appending supplied DOM nodes and watching array length. | `$compile` injected but unused; `$timeout`, `$log`, raw element mutation and `selItems` binding. No template use found. | P4 | M | Native Angular `<select>`/`@for` control with typed options; do not port DOM-node inputs. |
| [`dbSelectionList`](app/scripts/selectionList.directive.js) | Displays grouped attachment lists, handles selection/new-tab and confidentiality state. | `AttachmentData`, `Utils`, `CONST`, `$rootScope`; `selData` and `onSelect` bindings; `instanceof` checks. | P2 | M | Angular attachment-list component with plain typed DTOs and an output event. |
| [`dbTextarea`](app/scripts/textarea.directive.js) | Resizes textarea to its content height. | `$timeout`, `ngModel` requirement, `$scope` watch and direct style updates. Used by decisions/motions. | P1 | L | Small Angular attribute directive using input events/`ResizeObserver`; test content/model changes and cleanup. |

## Filters

No custom application filter factory/registration was found. These named template filters are in use:

| Name | Responsibility | Dependencies | Priority | Complexity | Recommended Angular replacement |
|---|---|---|---|---|---|
| `date` (AngularJS built-in) | Formats meeting, request and signer timestamps. | AngularJS date filter and locale settings. | P1 | L | Angular `DatePipe`; explicitly preserve FI/SV locale and current formats. |
| `orderBy` (AngularJS built-in) | Sorts meetings, roles, signers, decisions, motions and proposals. | AngularJS comparator/filter semantics; some views provide custom comparators. | P1 | M | Typed sort selectors/computed arrays; preserve custom ordering and avoid an impure generic pipe. |
| `filter` (AngularJS built-in) | Filters decisions, signers/votes and signing request rows. | AngularJS object-predicate/filter semantics and template query scope. | P1 | M | Explicit typed predicates/selectors; test nested/object matching behavior. |
| `translate` (angular-translate third-party) | Resolves UI string IDs and supports runtime Finnish/Swedish switching. | `pascalprecht.translate`, language state and `app/loc/lang-fi.json`, `app/loc/lang-sv.json`. | P1 | M | Runtime translation service/pipe such as `@ngx-translate/core`, reusing the locale JSON and synchronizing language choice. |

## Routes

There are **11 distinct declared states**. Mobile and desktop branches share some state names but attach different named views. State configuration is in [`app.routes.js`](app/scripts/app.routes.js); state-name constants are in [`app.constants.js`](app/scripts/app.constants.js).

| Name | Responsibility | Dependencies | Priority | Complexity | Recommended Angular replacement |
|---|---|---|---|---|---|
| `app` (abstract, URL `''`) | Root shell hosting `home.html`; contains the nested named views. | `homeCtrl`, `CONST`, `ENV`, `UtilsProvider` device/layout detection; `appView` outlet. | P4 | H | Keep as AngularJS host until leaf states have moved; replace last with a hybrid Angular shell. |
| `app.home` (`/home`) | Production landing state; overview in mobile content or desktop right view. | `overviewCtrl`, `CONST`, `homeContent`/`homeRightContent` and empty desktop left outlet. | P3 | H | Angular overview page after meeting/signing API facades are ready. |
| `app.overview` (`/overview`, mobile branch) | Overview filtered to all/selected home mode. | `overviewCtrl`, `CONST.HOMEMODE`, `$stateParams`, `homeContent` outlet. | P3 | M | Angular overview route/state reusing the migrated overview component. |
| `app.meeting` (`/meeting`) | Active meeting workspace; mobile status view, desktop status plus details. | `meetingStatusCtrl`, `meetingDetailsCtrl`, `CONST`, `homeContent` or left/right named views. | P3 | H | Angular meeting workspace composed from migrated status/details feature components. |
| `app.meeting.details` (`/details`, mobile branch) | Nested meeting details pane. | `meetingDetailsCtrl`, parent `app.meeting`, `detailsContent` outlet. | P3 | H | Angular meeting-details child state after attachment/topic workflows are isolated. |
| `app.sign` (`/sign`) | Signing workflow; mobile status view, desktop status plus details. | `signStatusCtrl`, `signDetailsCtrl`, `CONST`, `homeContent` or left/right named views. | P3 | H | Angular signing workspace after API, document-viewer and navigation contracts are ready. |
| `app.sign.docsigners` (`/docsigners`, mobile branch) | Signer list for selected signing document. | `docSignersCtrl`, `docSigners` directive, `StorageSrv`, `SigningDocSignaturesApi`, `childContent` outlet. | P2 | M | Angular signer-list route/component; good read-only route migration candidate. |
| `app.sign.signattlist` (`/signattlist`, mobile branch) | Attachment list for selected signing document. | `listCtrl`, `StorageSrv`, `AttachmentData`, `Utils`, `childContent` outlet. | P2 | M | Angular attachment-list route/component with typed item selection. |
| `app.info` (`/info`) | Static application information/license page. | `homeContent` outlet; inherited root-scope version/environment/navigation values. | P1 | L | First low-risk Angular route/page; pass version, environment and back-navigation inputs explicitly. |
| `error` (`/error`) | Application error landing view. | Root `appView` outlet; root navigation invokes `DialogUtils.clearAll()` before routing. | P2 | L | Angular error page; keep global error transition behavior in a compatibility facade. |
| `app.login` (`/login`, non-production only) | Test-environment login/user-selection route. | `loginCtrl`, `ENV.app_env`, `$urlRouterProvider.otherwise('/login')`, `homeContent` outlet. | P3 | H | Angular login route only if test login remains supported; preserve environment gating and session behavior. |

### Route/configuration risks to carry into migration

- The route config evaluates `UtilsProvider.$get()` to decide whether to register mobile or desktop states; avoid silently changing this bootstrap-time layout decision.
- `APPSTATE.TOPIC`, `APPSTATE.LISTPROPOSALS`, and `APPSTATE.REMARK` are constants but are not declared as states in `app.routes.js`; verify whether they are stale or defined by deployment-specific code.
- The state default differs by environment: non-production routes default to `/login`; production defaults to `/home`.
- UI-Router 0.2.18 and its state-change events are legacy dependencies. Preserve URL/state behavior while moving to a supported hybrid router; specifically audit `$stateChangeStart`/`$stateChangeError` listeners.

## Recommended migration sequence

1. Bridge `ENV`, `CONST`, and only the API/storage services needed by the first Angular feature; do not port every service before feature work starts.
2. Implement `dbLink`/`dbTextarea` equivalents and the `app.info` route as the low-risk component/route proof.
3. Migrate read-only slices (`dbSelectionList`, `docSigners`, signer/attachment routes) after DTOs and API facades are stable.
4. Migrate `adMeetings` and `adOpenSignreqs` with their APIs, filters and route outputs.
5. Migrate meeting/signing editors and workflows (`dbProposalList` + `dbProposal`, `dbRemark`, `dbDecisions`, `dbMotions`) as vertical slices with parity tests.
6. Leave `dbPdf` and other DOM-bound behavior in AngularJS until there is an explicit Angular replacement and browser-support test plan. Verify unused/source-only entries before scheduling any migration.
