(ns kernel.api-tests
  (:require [clojure.test :refer :all]
            [kernel.api :as api]
            [kernel.fixtures :refer [example-FM]]))

(defn- combined-effect [context] @(context :combined-effect))

(deftest locking-kernel-uses-the-public-api-and-converges
  (api/setKernelMode "locking")
  (api/serverInitialize (example-FM))
  (let [server-context (api/getContext)
        [context-a _] (seq (api/serverSiteJoined "A"))
        [context-b _] (seq (api/serverSiteJoined "B"))
        _ (api/clientInitialize "A" context-a)
        [context-a [_ operation]]
        (let [PO-sequence (api/operationCreateFeatureBelow :Eclipse)
              result (seq (api/clientGenerateOperation PO-sequence))]
          [(api/getContext) result])
        _ (api/setContext server-context)
        [_ forwarded-operation] (seq (api/serverForwardMessage operation))
        server-context (api/getContext)
        _ (api/clientInitialize "B" context-b)
        _ (api/clientReceiveMessage forwarded-operation)
        context-b (api/getContext)]
    (is (= :locking (:kernel-mode context-a)))
    (is (= (combined-effect context-a)
           (combined-effect context-b)
           (combined-effect server-context)))))
