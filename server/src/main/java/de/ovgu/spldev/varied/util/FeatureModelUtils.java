package de.ovgu.spldev.varied.util;

import de.featjar.base.io.IO;
import de.featjar.feature.model.IFeatureModel;
import de.featjar.feature.model.io.IFeatureModelFormat;
import de.featjar.feature.model.io.dimacs.DimacsFeatureModelFormat;
import de.featjar.feature.model.io.xml.XMLFeatureModelFormat;
import org.tinylog.Logger;

import java.io.IOException;
import java.nio.file.Path;

/** FeatJAR-backed feature-model import and export helpers. */
public final class FeatureModelUtils {
    private FeatureModelUtils() {
    }

    public static IFeatureModel loadFeatureModel(Path path) {
        Logger.debug("loading feature model from {}", path);
        return IO.load(path, new XMLFeatureModelFormat()).orElseThrow();
    }

    public static IFeatureModel loadFeatureModel(String source, String fileName) {
        Logger.debug("loading feature model from a string");
        return IO.load(source, new XMLFeatureModelFormat()).orElseThrow();
    }

    public static String serializeFeatureModel(IFeatureModel featureModel, String legacyFormatName) {
        Logger.debug("serializing feature model with format {}", legacyFormatName);
        if (featureModel == null)
            throw new IllegalArgumentException("no feature model given");
        IFeatureModelFormat format;
        switch (legacyFormatName) {
            case "XmlFeatureModelFormat":
                format = new XMLFeatureModelFormat();
                break;
            case "DIMACSFormat":
                format = new DimacsFeatureModelFormat();
                break;
            default:
                throw new IllegalArgumentException("FeatJAR does not support export format " + legacyFormatName);
        }
        try {
            return IO.print(featureModel, format);
        } catch (IOException exception) {
            throw new RuntimeException("could not serialize feature model", exception);
        }
    }

    public static String serializeFeatureModel(IFeatureModel featureModel) {
        return serializeFeatureModel(featureModel, "XmlFeatureModelFormat");
    }
}
