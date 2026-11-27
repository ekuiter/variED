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
import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class FeatureModelFormatTest {
    @Test
    void acceptsKeywordNamesSerializedAsStrings() {
        assertEquals("and", FeatureModelFormat.keywordName("and"));
        assertEquals("and", FeatureModelFormat.keywordName(":and"));
        assertEquals("and", FeatureModelFormat.keywordName(clojure.lang.Keyword.intern("and")));
    }

    @Test
    void loadsTheRootOnlyModelUsedForNewArtifacts() throws Exception {
        URL resource = getClass().getClassLoader().getResource("examples/Empty.xml");
        IFeatureModel empty = FeatureModelUtils.loadFeatureModel(Paths.get(resource.toURI()));

        assertEquals(1, empty.getNumberOfFeatures());
        assertEquals(0, empty.getNumberOfConstraints());
        APersistentMap rawKernelModel = FeatureModelFormat.toKernel(empty);
        assertDoesNotThrow(() -> Clojure.var("kernel.core.feature-model", "initialize")
                .invoke(rawKernelModel));
    }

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
        assertTrue(xml.indexOf("name=\"USB\"") < xml.indexOf("name=\"CD\""));
        assertTrue(xml.indexOf("name=\"Europe\"") < xml.indexOf("name=\"USA\""));
        IFeatureModel reparsed = FeatureModelUtils.loadFeatureModel(xml, "Car.xml");
        assertEquals(roundTripped.getNumberOfFeatures(), reparsed.getNumberOfFeatures());
        assertEquals(roundTripped.getNumberOfConstraints(), reparsed.getNumberOfConstraints());
    }

    @Test
    void rejectsDuplicateFeatureNamesBeforeCallingFeatJAR() {
        HashMap<Object, Object> root = new HashMap<>();
        root.put(Kernel.keyword("parent-ID"), null);
        root.put(Kernel.keyword("optional?"), false);
        root.put(Kernel.keyword("group-type"), Kernel.keyword("and"));
        root.put(Kernel.keyword("name"), "Duplicate");
        HashMap<Object, Object> child = new HashMap<>();
        child.put(Kernel.keyword("parent-ID"), "root");
        child.put(Kernel.keyword("optional?"), true);
        child.put(Kernel.keyword("group-type"), Kernel.keyword("and"));
        child.put(Kernel.keyword("name"), "Duplicate");
        HashMap<Object, Object> features = new HashMap<>();
        features.put("root", Kernel.toPersistentMap(root));
        features.put("child", Kernel.toPersistentMap(child));
        HashMap<Object, Object> model = new HashMap<>();
        model.put(Kernel.keyword("features"), Kernel.toPersistentMap(features));
        model.put(Kernel.keyword("constraints"), Kernel.toPersistentMap(new HashMap<>()));
        Object initialized = Clojure.var("kernel.core.feature-model", "initialize")
                .invoke(Kernel.toPersistentMap(model));
        HashMap<Object, Object> context = new HashMap<>();
        context.put(Kernel.keyword("combined-effect"), new Atom(initialized));

        IllegalArgumentException exception = assertThrows(IllegalArgumentException.class,
                () -> FeatureModelFormat.toFeatureModel(Kernel.toPersistentMap(context)));
        assertTrue(exception.getMessage().contains("Feature names must be unique"));
    }
}
