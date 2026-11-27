(defproject kernel "SNAPSHOT"
  :description
  "Interchangeable feature-modeling kernels for variED.
  `kernel.api` is the stable facade consumed by both the JVM server and the
  ClojureScript browser client. It exposes the same editing and synchronization
  API for two implementations:

  * `kernel.api.locking` applies operations immediately. The server serializes
    access with its traditional lock; this is the default mode.
  * `kernel.api.collaborative` retains variED's original optimistic, real-time
    collaboration and conflict-resolution algorithm.

  The server selects `:locking` or `:collaborative` before initialization and
  includes that mode in the initialization context, so every client transparently
  selects the matching implementation.

  Written in Clojure to allow for a functional core, imperative shell architecture.
  Can be run in the JVM (on the server) or transpiled to JavaScript (on the client).

  Run `lein repl` and `(require '[kernel.api :as api])` to access the facade.
  Call `(api/setKernelMode :collaborative)` before `serverInitialize` to select
  the collaborative implementation; otherwise the locking implementation is used.
  Run `lein test` to run the integration tests.
  Run `lein codox` to generate this documentation.

  Start with the `kernel.api` namespace, then consult `kernel.api.locking` or
  `kernel.api.collaborative` for implementation details."
  :url "https://github.com/ekuiter/variED"
  :license {:name "LGPL v3"
            :url  "https://github.com/ekuiter/variED/blob/main/LICENSE.txt"}
  :dependencies [[org.clojure/clojure "1.12.7"]
                 [com.cognitect/transit-clj "1.2.372"]
                 [com.taoensso/tufte "3.1.0"]]
  :plugins [[lein-codox "0.10.8" :scope "test"]]
  ;; The server packages these classes so a low-CPU deployment does not compile
  ;; the entire kernel while the first WebSocket JOIN_REQUEST is waiting.
  :aot [#"^kernel\."]
  :clean-non-project-classes true
  :codox {:metadata    {:doc/format :markdown}
          :output-path "../build/kernel-documentation"
          :source-uri  "https://github.com/ekuiter/variED/blob/{git-commit}/kernel/{filepath}#L{line}"}
  :profiles {:client {:dependencies [[org.clojure/clojurescript "1.12.145"]
                                     [com.cognitect/transit-cljs "0.8.280"]]
                      :plugins      [[lein-cljsbuild "1.1.7"]]
                      :cljsbuild    {:builds [{:source-paths ["src"]
                                               :compiler     {:optimizations :advanced
                                                              :output-to "../client/src/modeling/_kernel.js"}}]}}})
