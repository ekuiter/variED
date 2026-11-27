# variED revival log

This file is the durable working log for reviving the original variED repository.
It records decisions, progress, verification, and the next useful task so work can
resume after a context reset or in a later session.

## Goal

- Keep the original collaborative Clojure kernel.
- Add a simpler non-collaborative kernel that uses traditional locking.
- Give both kernels the same API so the server/client can select either without
  changing application behavior.
- Replace all FeatureIDE library use with FeatJAR.
- Modernize the obsolete build and runtime dependencies with minimal application
  changes.
- Preserve the feature-diagram implementation and existing behavior. Reordering
  and moving features are explicitly follow-up work.

## Repositories

- Primary repository: `/Users/ek/git/dev-varied`
- Reference rewrite: `/Users/ek/git/dev-varied-ng`

The reference rewrite is used as a source of already-tested migration ideas, but
changes land in the primary repository and should retain the original Clojure
collaboration implementation.

## Initial findings

- The primary worktree was clean when work began on 2026-11-27.
- The reference rewrite worktree was also clean.
- The old application has three Gradle subprojects: `kernel`, `client`, and
  `server`.
- The Java server isolates the Clojure server API behind
  `de.ovgu.spldev.varied.kernel.Kernel`; this is the likely exchange point for
  collaborative and locking implementations.
- FeatureIDE use is concentrated in the Java server's feature-model loading,
  serialization, conversion, reasoning, and utility code.
- `dev-varied-ng` already contains a FeatJAR model/server implementation and a
  React 17 / TypeScript 4.7 migration, but removed the Clojure kernel and supports
  only a subset of the old editing API. It should be ported selectively rather
  than copied wholesale.
- The legacy build uses Gradle-era `compile`/`providedCompile`, JCenter, Gretty
  2.2, Node 8, `react-scripts-ts`, Clojure 1.10, and a checked/generated kernel
  JAR under `server/lib`.
- The current official FeatJAR `develop` branch is a Java 21 Gradle composite
  build. As of 2026-11-27 it has no GitHub release/tag and its modules are not
  published to Maven Central. `dev-varied-ng`'s `unspecified` dependencies
  therefore depend on artifacts previously published to the developer's local
  Maven repository and are not reproducible on a clean machine.
- The current FeatJAR commit inspected is
  `b57d7a97b98c16f10d047d0cf12bec2e6a0b23c8` (2026-11-26). Prefer a pinned
  source/composite-build integration over local `mavenLocal()` state.
- The legacy Gradle 4.9 build cannot start on the available JDK 22, confirming
  that the build-tool upgrade must precede meaningful baseline test execution.

## Architecture decisions

Prefer the existing `kernel.api` namespace as a stable facade, with separate
collaborative and locking implementations behind it. This keeps the Java and
TypeScript callers stable and lets the initialization context select the same
mode on server and clients. The existing WebSocket server already serializes
all callbacks with a global monitor, which supplies the traditional locking
boundary for the simple mode. The wire API should remain stable unless FeatJAR
migration makes a narrowly scoped compatibility change unavoidable.

FeatJAR is consumed as a pinned Git submodule and Gradle composite build because
it currently has no versioned public artifact. The pinned revision is recorded
in Git rather than relying on a developer's `mavenLocal()` cache.

The default kernel mode is `locking`. Set the `varied.kernel` Java system
property or `VARIED_KERNEL` environment variable to `collaborative` to retain
the original conflict-resolution behavior. The initialization context carries
the selected mode to browser clients, so both sides use the same implementation.

## Progress

- [x] Inventory both repositories and locate build/dependency boundaries.
- [x] Locate the existing Java/Clojure kernel seam and FeatureIDE usages.
- [x] Define and test the common kernel API.
- [x] Preserve the original implementation as `kernel.api.collaborative`.
- [x] Implement the lock-based non-collaborative kernel as `kernel.api.locking`.
- [x] Make kernel selection configurable through one `kernel.api` facade.
- [x] Migrate FeatureIDE model I/O and conversion to FeatJAR.
- [x] Remove checked-in FeatureIDE/SAT4J/Guava and other legacy JARs.
- [x] Pin FeatJAR as a reproducible Gradle composite-build submodule.
- [x] Upgrade Gradle to 9.8.0 and make the full build work on JDK 22.
- [x] Upgrade Clojure/ClojureScript, Transit, and Tufte.
- [x] Replace Node 8/Yarn/react-scripts-ts with Node 20/npm/react-scripts 5.
- [x] Run kernel, server, and client unit/integration tests and package the app.
- [x] Replace the abandoned webapp-runner/Tomcat 9.0.8 package with Jetty 12.1.
- [x] Migrate Java WebSocket APIs from `javax` to `jakarta` and tinylog to 2.8.1.
- [x] Upgrade React 16/Fabric UI 6 to React 17/Fluent UI 8 while retaining the
  original collaboration UI.
- [x] Upgrade the diagram stack to D3 3 and remove `d3-selection-multi`.
- [x] Selectively update the remaining compatible application dependencies.
- [x] Run both kernel modes through live HTTP/WebSocket smoke tests.
- [x] Update the README build, run, FeatJAR, and kernel-mode documentation.
- [x] Restrict import/export UI claims to implemented FeatJAR XML/DIMACS support.
- [x] Update the Heroku process/JDK metadata for the standalone distribution.
- [x] Update direct vulnerable export/ID dependencies without changing the UI.
- [x] Perform an initial visual browser QA pass of the packaged application.
- [x] Repair command icons, panel dismissal, empty-model creation, and constraint
  context-menu editing found during that pass.

## Implemented structure

- `kernel.api` is the stable facade used by Java and ClojureScript.
- `kernel.api.collaborative` is the original Clojure collaboration kernel.
- `kernel.api.locking` applies operations immediately and relies on the server's
  synchronized WebSocket dispatch as the traditional serialization lock.
- Both implementations expose the same client/server API and Transit messages.
- Java feature-model conversion now targets FeatJAR's current
  `de.featjar.feature.model.IFeatureModel` and supports FeatureIDE XML and DIMACS.
- Kernel Clojure sources are packaged as server resources; the obsolete generated
  `kernel-SNAPSHOT-standalone.jar` path has been removed from the normal build.
- The server is now a standalone Jetty 12.1.15 application distribution using
  Jakarta WebSocket. The application archive contains both the UI and examples.
- Example feature models are read as classpath streams so packaged JAR execution
  behaves the same as a source checkout. Static serving is confined to the JAR
  resource root rather than the working directory.
- The browser UI now uses React 17 and Fluent UI 8. Collaboration-specific
  components and the original settings/color dialogs were retained rather than
  copied from the reduced NG client.
- The diagram uses D3 hierarchy/selection/transition/zoom 3. Event handlers use
  D3's current `(event, datum)` API, and a local typed attribute helper replaces
  the obsolete `d3-selection-multi` prototype extension.
- CRA/Jest maps D3's ESM-only packages to their shipped UMD builds during tests;
  optimized browser builds continue to consume the modern ESM entry points.

## Verification log

- `bash lein test`: 6 tests, 1,202 assertions, zero failures/errors. This includes
  all original collaborative tests, a facade/locking convergence test, and sparse
  feature/constraint ordering coverage.
- `./gradlew :server:test`: passes, including FeatJAR XML load, kernel conversion,
  reverse conversion, serialization, reparse of `Car.xml`, and real SAT4J
  valid/void plus core-feature analyses.
- `npm test -- --watchAll=false`: 27 suites, 173 tests, 22 snapshots pass.
- The client suite passes after the React/Fluent and D3 major upgrades. SVG
  snapshots now assert generated DOM instead of D3's private selection class
  representation. A new DOM interaction test exercises D3 3's event/datum
  contract for diagram click, modifier-click, context-menu, and double-click.
- `./gradlew :client:build`: advanced ClojureScript and optimized React bundle
  compile successfully.
- `./gradlew build`: full clean build, all checks, and runnable distribution
  packaging succeeded again on 2026-11-27 after the React/Fluent/D3 upgrades,
  with JDK 22 and Gradle 9.8.0. The output is `build/server.zip`/`server.tar`,
  not a WAR.
- Live Jetty smoke test: `/` and hashed JS/CSS assets return 200; files outside
  the packaged web root return 404; WebSocket initialization returns all 152
  artifact paths.
- Live join of `Examples/Car` succeeds in both modes. The Transit initialization
  contexts contain `:kernel-mode :locking` and `:kernel-mode :collaborative`
  respectively.
- Fresh packaged-runtime check after the client upgrades: `/` and the generated
  `static/js/main.009e668d.js` return 200, while `/settings.gradle` returns 404.
- Interactive visual QA against the packaged Jetty distribution on 2026-11-27
  verified the command palette, Settings panel, `Examples/Car`, and creation of
  a root-only model. All Fluent icon font subsets load, Settings closes through
  both its X button and the light-dismiss overlay, and root-only creation opens
  a visible `Root` diagram without browser-console errors.
- The browser pass found a packaging race: `server:processResources` could run
  before `client:build`, leaving the runnable JAR one client revision behind.
  The task dependency is now explicit, generated web assets replace obsolete
  hashed files, and Fluent icon fonts are synchronized from the installed npm
  package before each client build.
- Permanent regression coverage now includes Fluent panel dismissal, loading and
  initializing the root-only XML template, and right-click edit/remove actions
  for constraints. It also includes a real D3 mouse-drag gesture for moving a
  feature subtree and homepage project/artifact grouping.
- Constraint context menus now suppress the browser-native menu across the entire
  companion view, anchor their Fluent menu at the click point, and keep the edit
  dialog open with inline feedback for invalid formulas. Constraint rows support
  drag reordering with an animated insertion marker.
- Features and constraints now carry optional sparse numeric `order` ranks. FeatJAR
  import records source tree/constraint order, the browser sorts by rank with a
  deterministic ID fallback for old contexts, and FeatJAR export preserves the
  result. A reorder normalizes the affected sibling group so imported models without
  ranks also reorder correctly. Both kernel facades expose the same operation; the
  locking kernel serializes it, while concurrent collaborative changes to the same
  group intentionally conflict. Sibling and parent drops have distinct animated
  previews.
- The homepage now presents every project as a responsive card, links its first
  five artifacts, reports the remaining count, and offers direct create/open
  actions. Deliberately no model thumbnails are shown. User-facing
  session commands now say open/close/switch feature model; internal
  collaboration-oriented identifiers remain unchanged to minimize risk.
- The former fixed constraint pane is now a movable horizontal/vertical companion
  surface with persistent Constraints, Outline, Analysis, and Quality tabs. It can
  be closed from its toolbar and reopened directly to any tab from the View menu.
  The split separator exposes WAI-ARIA separator state and supports arrow-key
  resizing; document drag listeners are removed when the view unmounts.
- Small models (up to 200 features) automatically run FeatJAR SAT4J validity and
  core/dead-feature analysis. Larger models use the explicit Run button. Analysis
  results are invalidated after kernel edits/conflict resolution, and persisted
  settings are migrated when new settings such as the active companion tab are
  introduced.
- A follow-up packaged browser pass verified the tab-as-header layout, explicit
  quality-rule explanations, FeatJAR analysis activation, and Outline collapse
  synchronization plus contextual feature actions. It also exposed and fixed a
  legacy full-viewport child height that made a vertical split taller than its
  container. The final live geometry check moved the pointer to y=450 and measured
  the divider at y=450. Sibling reorder and a subtree move both survived reload.
  File > Home opened the card-based homepage, which showed five artifacts for each
  project and no preview elements.
- The companion tab strip now reserves a fixed right-aligned area for its layout
  and close actions. Outline helper copy was removed; clicking an Outline feature
  animates the diagram pan so that feature is centered before its callout opens.
  A packaged browser check moved `GPSAntenna` off-screen, clicked it in Outline,
  and measured its center at the exact SVG viewport center. Feature and constraint
  expressions use black text.
- Main-diagram drag release now performs a final pointer hit test, fixing fast
  drops that reached a feature after the last move event. A permanent regression
  test covers release-only target acquisition. SVG nodes also capture the pointer
  and finalize independently when D3 misses `mouseup`, with guaranteed removal of
  the temporary transform. Insertion hit zones extend 72 screen pixels so users
  can drop naturally in wide sibling gaps. Packaged browser QA dropped
  `GearboxTest` into the empty gap between `Radio` and `Gearbox`, observed the tree
  transition, and confirmed the new order after reload. The split handle is 4 px
  on desktop and remains 12 px for coarse/mobile pointers.
- Main-diagram drop intent now comes from the visible feature rectangle rather
  than the much larger SVG node group. A gap along the sibling axis reorders;
  the feature box or its child-facing side reparents the complete subtree.
  Descendants and the current parent are grayed while dragging, and hovering an
  invalid descendant suppresses nearest-target snapping instead of moving the
  preview elsewhere. Preview coordinates are converted from screen space into
  the transformed preview layer, and the sibling marker is exactly one feature
  box high (or wide in the horizontal layout). Regression tests cover all of
  these distinctions. Packaged browser QA rejected a `Gearbox`-to-`Manual`
  cycle, moved `Gearbox` with both children below `GearboxTest`, observed an
  animated sibling reorder, verified persistence after reload, and restored the
  example's original hierarchy and order afterward.
- Feature moves and cross-parent sibling insertion share the existing
  `move-feature-subtree` compound operation; no parallel move operation was
  introduced. Its optional `before-ID` argument atomically changes the parent
  and normalizes the destination sibling ranks, while the original three-argument
  form now explicitly appends instead of retaining a rank from the former parent.
  A kernel regression test covers the append contract.
- Drag validity now follows the current parent chain rather than cached layout
  descendants, so moves made earlier in the session cannot leave stale gray
  targets. The dragged feature itself remains enabled. A five-pixel activation
  threshold separates clicks from drags, feature boxes use the pointer cursor at
  rest, and an open feature callout closes only when an actual canvas or Outline
  drag begins.
- Final packaged browser QA exercised `GearboxTest → Manual → Car`, verified that
  the return appends at the original top-level position and survives reload, then
  moved the feature directly into the sibling position before `Manual` under
  `Gearbox`. An ordinary click still opened the feature callout without moving
  the model, while a real drag closed it. The example hierarchy was restored and
  reload-verified after the checks.
- Canvas drop intent now uses the layout's fixed orientation instead of guessing
  it from the dragged and hovered nodes' coordinate delta. Vertical diagrams
  expose exactly the left, right, and bottom edges; horizontal diagrams expose
  top, bottom, and right. The animated preview always lies on the edge that will
  be applied, and feature-box outline highlighting was removed. Regression tests
  cover both orientations and cross-layer sibling insertion. Packaged browser QA
  placed `GearboxTest` after, before, and below `Automatic`, then restored and
  reload-verified the Car model.
- Sibling feature boxes now expose generous leading/trailing reorder zones (at
  least 12 px and normally 30% of the box), while their center remains the
  subtree-parent target. Reorder destinations are derived once from the complete
  sibling order and unchanged adjacent drops are suppressed, so dropping on the
  right edge of the immediately previous sibling no longer sends a feature to
  the end. Only self and descendants are cycle-invalid: the root/current parent,
  former parents, and unrelated features remain enabled. Dropping onto the
  current parent explicitly places the feature last beneath it. The Outline uses
  the same destination rules. Packaged browser QA exercised both feature edges,
  the previous-sibling no-op, and a root drop, then restored and reload-verified
  the original example order.
- Active feature names are unique across both kernels. Rename dialogs retain focus
  and explain duplicates; sequential duplicate operations are rejected by the
  kernel; simultaneous collaborative renames to the same name create a normal
  vote-resolvable conflict. New features use readable locally unique placeholders
  (`New Feature`, `New Feature 2`, …); simultaneous collaborators choosing the same
  placeholder produce the same vote-resolvable name conflict. FeatJAR conversion
  also rejects legacy duplicate-name models with a clear error before analysis.
- Homepage overflow counts are now links. Selecting `+142 more…` in packaged QA
  opened the command palette directly at that project's artifacts instead of the
  root command list.
- `./gradlew documentation` builds a static documentation site containing Codox
  kernel and Javadoc server references. `.github/workflows/documentation.yml`
  publishes that artifact with GitHub Pages Actions on relevant `main` changes or
  manual dispatch; generated files are not committed to a `gh-pages` branch. The
  repository Pages source is configured for workflow deployments at
  `https://ekuiter.github.io/variED/`.
- README deployment and IDE guidance now matches the revived build: obsolete
  Heroku/AWS buttons and the Tomcat 8.5/Java 8 WAR instructions were removed.
  Deployment uses the generated standalone Jetty archives with `PORT` and
  `VARIED_KERNEL`; development uses the checked-in Gradle/Leiningen tooling and
  current npm/Fluent UI stack rather than Gradle 4.9, Yarn, and Office UI Fabric.
- HTTPS hosting now works: the client no longer redirects secure pages to HTTP,
  and it derives `wss://` from an HTTPS origin (`ws://` remains for local HTTP).
  Permanent URL tests cover both schemes. This is required for managed TLS,
  reverse proxies, and Cloudflare Tunnel deployments.
- File now exposes **Close feature model** for the active model. It reuses the
  existing leave request and returns to Home, keeping menu and command-palette
  lifecycle behavior identical. A permanent command test covers the dispatched
  artifact path.
- Client audit count after focused upgrades: 30 total (9 low, 4 moderate,
  17 high, 0 critical), down from 39 (including 3 critical). Canvg, svg2pdf,
  jsPDF, UUID, and AJV now use maintained versions. The remaining advisories are
  predominantly inside Create React App 5's build/test dependency tree and need
  a later toolchain migration rather than `npm audit --force`.

Known non-failing warnings: old Leiningen uses a deprecated JVM verification
flag; Tufte reports legacy API warnings; svg2pdf's published source map points to
TypeScript sources absent from its npm package. FeatJAR itself currently uses one
Gradle API scheduled for removal in Gradle 11. These correspond to remaining
upstream/client-toolchain modernization work.

The remaining `npm outdated` majors (React 19, Router 7, Redux 5, TypeScript 7,
and related bindings) require coordinated application or build-tool rewrites and
were intentionally not mixed into this compatibility-focused revival. CRA 5 is
also the source of the remaining audit findings and should eventually be replaced
as a separate toolchain project.

## UI follow-up backlog

The first browser pass fixed the small, high-confidence regressions. Continue in
this order to keep interaction and data-model changes reviewable:

1. [x] Browser-test the new constraint context menu and add packaged static-resource
   smoke coverage so a stale client bundle or missing hashed font cannot recur.
2. [x] Feature drag-and-drop invokes move-subtree for a different parent and ordered
   reorder operations for siblings, rejects cycles/current-parent no-ops, uses a
   normal pointer at rest, and shows animated parent/insertion previews. Permanent
   mouse gesture tests cover sibling reordering and near-miss target snapping; finish
   a fresh packaged round-trip QA pass and later continue touch-device QA.
3. [x] Add transparent feature and constraint ordering without changing the paper's
   parent-ID move semantics. Optional sparse ranks preserve old contexts and FeatJAR
   order while explicit reorder operations remain independently conflict-detectable.
4. [x] The homepage, direct Home navigation, open/close/switch terminology, denser
   project artifact lists, and common File/Edit/View menu coverage are updated.
5. [x] Evolve the fixed feature/constraint split into movable tabbed companion views:
   constraints, outline, FeatJAR analyses, and quality diagnostics. Preserve the
   diagram as the primary surface and add horizontal/vertical layouts.

Quality-of-life candidates still worth a later pass: an explicit dirty/save
status, clearer empty/error states, keyboard discoverability in context menus,
arbitrary VS Code-style docking, and a user-configurable automatic-analysis
threshold. The current threshold is deliberately fixed at 200 features.

Treat replacement of CRA 5 and any React 19/Router 7/Redux 5 migration as a
separate toolchain project rather than part of the compatibility-focused revival.

## Demo deployment

The repository now includes a multi-stage Java 21 `Dockerfile`, a minimal Docker
build context, and a Render Blueprint for a free public demonstration. The
runtime image contains only the installed Jetty distribution, runs without root,
uses a heap cap suitable for the 512 MB demo instance, and explicitly selects the
locking kernel. Render's free service can sleep and restart, so
the deployment is intentionally a demonstration rather than durable hosting.

JVM kernel namespaces are AOT compiled into the server artifact, and locking
mode uses a server-only locking facade rather than initializing collaboration
graphs and profiling code. Kernel warm-up happens before Jetty accepts
connections and logs its duration, so a slow free-tier cold start cannot block
the first `JOIN_REQUEST` while all WebSockets wait behind the server lock.

The deployment investigation also found two WebSocket reconnection races. The
client previously reused its captured `/initialize` URL after it had received a
site ID and could open a competing Sockette while the first was reconnecting.
The server could then process the obsolete socket's close callback after its
replacement connected, removing the replacement from every editing session.
Reconnect URLs are now derived from current state, one Sockette owns an abnormal
reconnect, and stale close callbacks are ignored. Client and server regression
tests cover assigned-site reconnects and replacement-connection identity.

