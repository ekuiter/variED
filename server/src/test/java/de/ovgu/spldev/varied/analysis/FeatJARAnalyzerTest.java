package de.ovgu.spldev.varied.analysis;

import de.featjar.feature.model.IFeatureModel;
import de.ovgu.spldev.varied.util.FeatureModelUtils;
import org.junit.jupiter.api.Test;

import java.net.URL;
import java.nio.file.Paths;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class FeatJARAnalyzerTest {
    @Test
    void computesValidityAndCoreFeaturesWithFeatJARSat4J() throws Exception {
        URL resource = getClass().getClassLoader().getResource("examples/Empty.xml");
        IFeatureModel model = FeatureModelUtils.loadFeatureModel(Paths.get(resource.toURI()));

        FeatJARAnalyzer.Result result = FeatJARAnalyzer.analyze(model);

        assertTrue(result.valid);
        assertTrue(result.coreFeatures.contains("Root"));
        assertTrue(result.durationMs >= 0);
    }

    @Test
    void detectsAVoidFeatureModelWithFeatJARSat4J() throws Exception {
        URL resource = getClass().getClassLoader().getResource("examples/Car.xml");
        IFeatureModel model = FeatureModelUtils.loadFeatureModel(Paths.get(resource.toURI()));

        FeatJARAnalyzer.Result result = FeatJARAnalyzer.analyze(model);

        assertFalse(result.valid);
        assertTrue(result.durationMs >= 0);
    }
}
