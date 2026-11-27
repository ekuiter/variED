package de.ovgu.spldev.varied.kernel;

import clojure.java.api.Clojure;
import clojure.lang.APersistentMap;
import clojure.lang.Atom;
import de.featjar.feature.model.IFeatureModel;
import de.ovgu.spldev.varied.util.FeatureModelUtils;
import org.junit.jupiter.api.Test;

import java.net.URL;
import java.nio.file.Paths;
import java.util.HashMap;
import java.util.Set;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class FeatureModelFormatTest {
    @Test
    void roundTripsFeatureIdeXmlThroughTheKernelRepresentation() throws Exception {
        URL resource = getClass().getClassLoader().getResource("examples/Car.xml");
        IFeatureModel original = FeatureModelUtils.loadFeatureModel(Paths.get(resource.toURI()));
        APersistentMap rawKernelModel = FeatureModelFormat.toKernel(original);
        Object initializedKernelModel = Clojure.var("kernel.core.feature-model", "initialize")
                .invoke(rawKernelModel);

        HashMap<Object, Object> contextValues = new HashMap<>();
        contextValues.put(Kernel.keyword("combined-effect"), new Atom(initializedKernelModel));
        IFeatureModel roundTripped = FeatureModelFormat.toFeatureModel(Kernel.toPersistentMap(contextValues));

        assertEquals(original.getNumberOfFeatures(), roundTripped.getNumberOfFeatures());
        assertEquals(original.getNumberOfConstraints(), roundTripped.getNumberOfConstraints());
        Set<String> originalNames = original.getFeatures().stream()
                .map(feature -> feature.getName().orElseThrow())
                .collect(Collectors.toSet());
        Set<String> roundTrippedNames = roundTripped.getFeatures().stream()
                .map(feature -> feature.getName().orElseThrow())
                .collect(Collectors.toSet());
        assertEquals(originalNames, roundTrippedNames);

        String xml = FeatureModelUtils.serializeFeatureModel(roundTripped);
        assertTrue(xml.contains("<featureModel>"));
        IFeatureModel reparsed = FeatureModelUtils.loadFeatureModel(xml, "Car.xml");
        assertEquals(roundTripped.getNumberOfFeatures(), reparsed.getNumberOfFeatures());
        assertEquals(roundTripped.getNumberOfConstraints(), reparsed.getNumberOfConstraints());
    }
}
