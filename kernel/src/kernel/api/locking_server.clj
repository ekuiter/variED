(ns kernel.api.locking-server
  "Internal server startup adapter for the traditional locking kernel.

  This is not a third kernel. It forwards the Java server-facing API directly to
  `kernel.api.locking` so a locking-only server does not eagerly load
  `kernel.api.collaborative` and its collaboration graph/profiling dependencies.
  Avoiding those namespaces matters for cold starts on low-CPU deployments.

  Browser code still uses the common `kernel.api` facade, and the mode stored in
  the initialization context keeps the browser and server implementations in
  sync. These forwarding definitions are a localized startup optimization, not
  the preferred long-term facade design. This namespace can be removed once
  `kernel.api` can resolve or lazily load only the configured implementation
  while preserving its existing public API."
  (:require [kernel.api.locking :as locking]
            [kernel.helpers :as helpers]
            [kernel.shell.context :as context]))

(defn setKernelMode [mode]
  (when-not (= :locking (keyword mode))
    (throw (ex-info (str "locking server cannot select kernel mode " mode) {:mode mode})))
  nil)

(defn serverInitialize [initial-feature-model] (locking/serverInitialize initial-feature-model))
(defn serverGenerateHeartbeat [] (locking/serverGenerateHeartbeat))
(defn serverForwardMessage [message] (locking/serverForwardMessage message))
(defn serverSiteJoined [site-ID] (locking/serverSiteJoined site-ID))
(defn serverSiteLeft [site-ID] (locking/serverSiteLeft site-ID))
(defn serverResolveConflict [version-ID] (locking/serverResolveConflict version-ID))
(defn serverGC [] (locking/serverGC))

(defn getContext [] (context/get-context))
(defn setContext [new-context] (context/set-context new-context))
(defn setLoggerFunction [logger] (helpers/set-logger-fn logger))
(defn logProfile [] nil)
