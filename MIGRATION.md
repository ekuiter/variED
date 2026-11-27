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
- [ ] Perform visual browser QA of the major diagramming/editing flows.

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

- `bash lein test`: 5 tests, 1,200 assertions, zero failures/errors. This includes
  all original collaborative tests and a new facade/locking convergence test.
- `./gradlew :server:test`: passes, including FeatJAR XML load, kernel conversion,
  reverse conversion, serialization, and reparse of `Car.xml`.
- `npm test -- --watchAll=false`: 23 suites, 154 tests, 22 snapshots pass.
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
- Interactive visual QA was attempted on 2026-11-27, but no in-app or external
  browser was connected to the session. This remains the next validation step;
  no alternative browser automation was substituted.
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

## Next task

Run visual browser QA against the packaged server, especially loading and editing
`Examples/Car`, with extra attention to diagram click/context-menu, zoom, collapse,
and transition behavior after D3 3. Add automated packaged-server smoke coverage
if practical. Treat replacement of CRA 5 and any React 19/Router 7/Redux 5
migration as a separate follow-up rather than part of the minimal revival.

