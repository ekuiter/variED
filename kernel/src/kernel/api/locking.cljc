(ns kernel.api.locking
  "A traditional, server-serialized kernel implementation.

  Clients apply their own operation immediately. The server processes messages
  under the WebSocket server's lock, applies every operation in arrival order,
  and forwards it to the other clients. There is no conflict graph, voting, or
  garbage collection in this mode."
  (:require [kernel.core.compound-operation :as CO]
            [kernel.core.feature-model :as FM]
            [kernel.helpers :as helpers]
            [kernel.shell.context :refer [*context* set-context]]))

(defn- context [site-ID feature-model]
  {:kernel-mode :locking
   :site-ID site-ID
   :combined-effect (atom feature-model)})

(defn- effect [] @(*context* :combined-effect))
(defn- operation-message [PO-sequence] {:type :operation :PO-sequence PO-sequence})
(defn- heartbeat-message [] {:type :heartbeat})
(defn- leave-message [site-ID] {:type :leave :site-ID site-ID})

(defn clientInitialize [site-ID encoded-context]
  (let [{feature-model :combined-effect} (helpers/decode encoded-context)]
    (set-context (context site-ID feature-model))
    (helpers/combined-effect-encode feature-model)))

(defn clientGenerateOperation [PO-sequence]
  (let [new-effect (swap! (*context* :combined-effect)
                          #(CO/_apply % (operation-message PO-sequence)))]
    #?(:clj (into-array Object [(helpers/combined-effect-encode new-effect)
                                (helpers/encode (operation-message PO-sequence))])
       :cljs (into-array [(helpers/combined-effect-encode new-effect)
                          (helpers/encode (operation-message PO-sequence))]))))

(defn clientGenerateInverseOperation [] (helpers/encode nil))
(defn clientGenerateHeartbeat [] (helpers/encode (heartbeat-message)))

(defn clientReceiveMessage [encoded-message]
  (let [{message-type :type PO-sequence :PO-sequence} (helpers/decode encoded-message)]
    (when (= message-type :operation)
      (swap! (*context* :combined-effect) #(CO/_apply % (operation-message PO-sequence))))
    (helpers/combined-effect-encode (effect))))

(defn clientResolveConflict [_version-ID] (helpers/combined-effect-encode (effect)))
(defn clientGC [] nil)

(defn serverInitialize [initial-feature-model]
  (set-context (context :server (FM/initialize initial-feature-model))))

(defn serverGenerateHeartbeat [] (helpers/encode (heartbeat-message)))

(defn serverForwardMessage [encoded-message]
  (let [{message-type :type PO-sequence :PO-sequence :as message} (helpers/decode encoded-message)]
    (when (= message-type :operation)
      (swap! (*context* :combined-effect) #(CO/_apply % (operation-message PO-sequence))))
    #?(:clj (into-array Object [nil (helpers/encode message)])
       :cljs (into-array [nil (helpers/encode message)]))))

(defn serverSiteJoined [_site-ID]
  (into-array [(helpers/encode {:kernel-mode :locking :combined-effect (effect)})
               (helpers/encode (heartbeat-message))]))

(defn serverSiteLeft [site-ID]
  #?(:clj (into-array Object [nil (helpers/encode (leave-message site-ID))])
     :cljs (into-array [nil (helpers/encode (leave-message site-ID))])))

(defn serverResolveConflict [_version-ID] nil)
(defn serverGC [] nil)

(defn operationCompose [& PO-sequences] (apply CO/compose-PO-sequences PO-sequences))
(defn operationCreateFeatureBelow [parent-ID] (CO/create-feature-below (effect) parent-ID))
(defn operationCreateFeatureAbove [& IDs] (apply CO/create-feature-above (effect) IDs))
(defn operationRemoveFeatureSubtree [ID] (CO/remove-feature-subtree (effect) ID))
(defn operationMoveFeatureSubtree
  ([ID parent-ID] (CO/move-feature-subtree (effect) ID parent-ID))
  ([ID parent-ID before-ID] (CO/move-feature-subtree (effect) ID parent-ID before-ID)))
(defn operationRemoveFeature [ID] (CO/remove-feature (effect) ID))
(defn operationSetFeatureOptional [ID optional?] (CO/set-feature-optional? (effect) ID optional?))
(defn operationSetFeatureGroupType [ID group-type]
  (CO/set-feature-group-type (effect) ID (keyword group-type)))
(defn operationSetFeatureProperty [ID property value]
  (CO/set-feature-property (effect) ID (keyword property) value))
(defn operationReorderFeature [ID before-ID]
  (CO/reorder-feature (effect) ID before-ID))
(defn operationCreateConstraint [formula]
  (CO/create-constraint (effect) (helpers/formula-decode formula)))
(defn operationSetConstraint [ID formula]
  (CO/set-constraint (effect) ID (helpers/formula-decode formula)))
(defn operationReorderConstraint [ID before-ID]
  (CO/reorder-constraint (effect) ID before-ID))
(defn operationRemoveConstraint [ID] (CO/remove-constraint (effect) ID))
