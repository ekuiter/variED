(ns kernel.api
  "Stable facade shared by the collaborative and traditional-locking kernels."
  (:require [kernel.api.collaborative :as collaborative]
            [kernel.api.locking :as locking]
            [kernel.helpers :as helpers]
            [kernel.shell.context :as context]))

(defonce requested-mode (atom :locking))

(defn- normalize-mode [mode]
  (let [mode (keyword mode)]
    (when-not (#{:collaborative :locking} mode)
      (throw (ex-info (str "unknown kernel mode " mode) {:mode mode})))
    mode))

(defn- current-mode []
  (or (some-> (context/get-context) :kernel-mode) @requested-mode))

(def collaborative-api
  {'clientInitialize collaborative/clientInitialize
   'clientGenerateOperation collaborative/clientGenerateOperation
   'clientGenerateInverseOperation collaborative/clientGenerateInverseOperation
   'clientGenerateHeartbeat collaborative/clientGenerateHeartbeat
   'clientReceiveMessage collaborative/clientReceiveMessage
   'clientResolveConflict collaborative/clientResolveConflict
   'clientGC collaborative/clientGC
   'serverInitialize collaborative/serverInitialize
   'serverGenerateHeartbeat collaborative/serverGenerateHeartbeat
   'serverForwardMessage collaborative/serverForwardMessage
   'serverSiteJoined collaborative/serverSiteJoined
   'serverSiteLeft collaborative/serverSiteLeft
   'serverResolveConflict collaborative/serverResolveConflict
   'serverGC collaborative/serverGC
   'operationCompose collaborative/operationCompose
   'operationCreateFeatureBelow collaborative/operationCreateFeatureBelow
   'operationCreateFeatureAbove collaborative/operationCreateFeatureAbove
   'operationRemoveFeatureSubtree collaborative/operationRemoveFeatureSubtree
   'operationMoveFeatureSubtree collaborative/operationMoveFeatureSubtree
   'operationRemoveFeature collaborative/operationRemoveFeature
   'operationSetFeatureOptional collaborative/operationSetFeatureOptional
   'operationSetFeatureGroupType collaborative/operationSetFeatureGroupType
   'operationSetFeatureProperty collaborative/operationSetFeatureProperty
   'operationReorderFeature collaborative/operationReorderFeature
   'operationCreateConstraint collaborative/operationCreateConstraint
   'operationSetConstraint collaborative/operationSetConstraint
   'operationReorderConstraint collaborative/operationReorderConstraint
   'operationRemoveConstraint collaborative/operationRemoveConstraint})

(def locking-api
  {'clientInitialize locking/clientInitialize
   'clientGenerateOperation locking/clientGenerateOperation
   'clientGenerateInverseOperation locking/clientGenerateInverseOperation
   'clientGenerateHeartbeat locking/clientGenerateHeartbeat
   'clientReceiveMessage locking/clientReceiveMessage
   'clientResolveConflict locking/clientResolveConflict
   'clientGC locking/clientGC
   'serverInitialize locking/serverInitialize
   'serverGenerateHeartbeat locking/serverGenerateHeartbeat
   'serverForwardMessage locking/serverForwardMessage
   'serverSiteJoined locking/serverSiteJoined
   'serverSiteLeft locking/serverSiteLeft
   'serverResolveConflict locking/serverResolveConflict
   'serverGC locking/serverGC
   'operationCompose locking/operationCompose
   'operationCreateFeatureBelow locking/operationCreateFeatureBelow
   'operationCreateFeatureAbove locking/operationCreateFeatureAbove
   'operationRemoveFeatureSubtree locking/operationRemoveFeatureSubtree
   'operationMoveFeatureSubtree locking/operationMoveFeatureSubtree
   'operationRemoveFeature locking/operationRemoveFeature
   'operationSetFeatureOptional locking/operationSetFeatureOptional
   'operationSetFeatureGroupType locking/operationSetFeatureGroupType
   'operationSetFeatureProperty locking/operationSetFeatureProperty
   'operationReorderFeature locking/operationReorderFeature
   'operationCreateConstraint locking/operationCreateConstraint
   'operationSetConstraint locking/operationSetConstraint
   'operationReorderConstraint locking/operationReorderConstraint
   'operationRemoveConstraint locking/operationRemoveConstraint})

(defn- implementation
  ([] (implementation (current-mode)))
  ([mode] (case (normalize-mode mode)
            :collaborative collaborative-api
            :locking locking-api)))

(defn- call [function & args]
  (apply ((implementation) function) args))

(defn- tag-context! [mode]
  (context/set-context (assoc (context/get-context) :kernel-mode (normalize-mode mode))))

(defn ^:export setKernelMode [mode]
  (reset! requested-mode (normalize-mode mode))
  nil)

(defn ^:export clientInitialize [site-ID encoded-context]
  (let [mode (or (:kernel-mode (helpers/decode encoded-context)) @requested-mode)
        result (((implementation mode) 'clientInitialize) site-ID encoded-context)]
    (tag-context! mode)
    result))

(defn ^:export clientGenerateOperation [PO-sequence] (call 'clientGenerateOperation PO-sequence))
(defn ^:export clientGenerateInverseOperation [] (call 'clientGenerateInverseOperation))
(defn ^:export clientGenerateHeartbeat [] (call 'clientGenerateHeartbeat))
(defn ^:export clientReceiveMessage [message] (call 'clientReceiveMessage message))
(defn ^:export clientResolveConflict [version-ID] (call 'clientResolveConflict version-ID))
(defn ^:export clientGC [] (call 'clientGC))

(defn serverInitialize [initial-feature-model]
  (((implementation @requested-mode) 'serverInitialize) initial-feature-model)
  (tag-context! @requested-mode))
(defn serverGenerateHeartbeat [] (call 'serverGenerateHeartbeat))
(defn serverForwardMessage [message] (call 'serverForwardMessage message))

(defn serverSiteJoined [site-ID]
  (let [[encoded-context heartbeat] (seq (call 'serverSiteJoined site-ID))
        tagged-context (assoc (helpers/decode encoded-context) :kernel-mode (current-mode))]
    (into-array [(helpers/encode tagged-context) heartbeat])))

(defn serverSiteLeft [site-ID] (call 'serverSiteLeft site-ID))
(defn serverResolveConflict [version-ID] (call 'serverResolveConflict version-ID))
(defn serverGC [] (call 'serverGC))

(defn ^:export operationCompose [& operations] (apply call 'operationCompose operations))
(defn ^:export operationCreateFeatureBelow [parent-ID] (call 'operationCreateFeatureBelow parent-ID))
(defn ^:export operationCreateFeatureAbove [& IDs] (apply call 'operationCreateFeatureAbove IDs))
(defn ^:export operationRemoveFeatureSubtree [ID] (call 'operationRemoveFeatureSubtree ID))
(defn ^:export operationMoveFeatureSubtree
  ([ID parent-ID] (call 'operationMoveFeatureSubtree ID parent-ID))
  ([ID parent-ID before-ID] (call 'operationMoveFeatureSubtree ID parent-ID before-ID)))
(defn ^:export operationRemoveFeature [ID] (call 'operationRemoveFeature ID))
(defn ^:export operationSetFeatureOptional [ID optional?] (call 'operationSetFeatureOptional ID optional?))
(defn ^:export operationSetFeatureGroupType [ID group-type] (call 'operationSetFeatureGroupType ID group-type))
(defn ^:export operationSetFeatureProperty [ID property value] (call 'operationSetFeatureProperty ID property value))
(defn ^:export operationReorderFeature [ID before-ID] (call 'operationReorderFeature ID before-ID))
(defn ^:export operationCreateConstraint [formula] (call 'operationCreateConstraint formula))
(defn ^:export operationSetConstraint [ID formula] (call 'operationSetConstraint ID formula))
(defn ^:export operationReorderConstraint [ID before-ID] (call 'operationReorderConstraint ID before-ID))
(defn ^:export operationRemoveConstraint [ID] (call 'operationRemoveConstraint ID))

(defn ^:export getContext [] (context/get-context))
(defn ^:export setContext [new-context] (context/set-context new-context))
(defn ^:export setLoggerFunction [logger] (helpers/set-logger-fn logger))
(defn ^:export setGenerateIDFunction [generator] (helpers/set-generate-ID-fn generator))
(defn ^:export setSemanticRulesFunction [rules] (helpers/set-semantic-rules rules))
(defn ^:export logProfile [] (collaborative/logProfile))
