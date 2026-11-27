package de.ovgu.spldev.varied.kernel;

import clojure.lang.APersistentMap;
import clojure.lang.APersistentSet;
import clojure.lang.APersistentVector;
import clojure.lang.Atom;
import clojure.lang.IMapEntry;
import clojure.lang.Keyword;
import de.featjar.base.data.identifier.Identifiers;
import de.featjar.feature.model.FeatureModel;
import de.featjar.feature.model.IFeature;
import de.featjar.feature.model.IFeatureModel;
import de.featjar.feature.model.IFeatureTree;
import de.featjar.feature.model.PseudoFeatureTreeRoot;
import de.featjar.formula.structure.IExpression;
import de.featjar.formula.structure.IFormula;
import de.featjar.formula.structure.connective.And;
import de.featjar.formula.structure.connective.BiImplies;
import de.featjar.formula.structure.connective.Implies;
import de.featjar.formula.structure.connective.Not;
import de.featjar.formula.structure.connective.Or;
import de.featjar.formula.structure.predicate.Literal;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;

/** Converts between FeatJAR's model and the stable map representation used by both kernels. */
public final class FeatureModelFormat {
    private FeatureModelFormat() {
    }

    public static APersistentMap toKernel(IFeatureModel featureModel) {
        HashMap<Object, Object> featureModelMap = new HashMap<>();
        HashMap<Object, Object> featuresMap = new HashMap<>();
        HashMap<Object, Object> constraintsMap = new HashMap<>();
        Map<String, String> featureNameToID = new HashMap<>();

        featureModel.getFeatures().forEach(feature ->
                featureNameToID.put(feature.getName().orElseThrow(), feature.getIdentifier().toString()));

        featureModel.getFeatures().forEach(feature -> {
            IFeatureTree tree = feature.getFeatureTree().orElseThrow();
            HashMap<Object, Object> featureMap = new HashMap<>();
            if (tree.getChildren().isEmpty()) {
                featureMap.put(Kernel.keyword("group-type"), Kernel.keyword("and"));
            } else {
                if (tree.getChildrenGroupIDs().length != 1)
                    throw new IllegalArgumentException("variED supports one child group per feature");
                de.featjar.feature.model.FeatureTree.Group group = tree.getChildrenGroup(0).orElseThrow();
                if (group.isAnd())
                    featureMap.put(Kernel.keyword("group-type"), Kernel.keyword("and"));
                else if (group.isOr())
                    featureMap.put(Kernel.keyword("group-type"), Kernel.keyword("or"));
                else if (group.isAlternative())
                    featureMap.put(Kernel.keyword("group-type"), Kernel.keyword("alternative"));
                else
                    throw new IllegalArgumentException("variED does not support cardinality groups");
            }

            IFeatureTree parent = tree.getParent().orElse(null);
            featureMap.put(Kernel.keyword("parent-ID"),
                    parent == null || parent instanceof PseudoFeatureTreeRoot
                            ? null
                            : parent.getFeature().getIdentifier().toString());
            featureMap.put(Kernel.keyword("optional?"), tree.isOptional());
            featureMap.put(Kernel.keyword("name"), feature.getName().orElseThrow());
            featureMap.put(Kernel.keyword("hidden?"), feature.isHidden());
            featureMap.put(Kernel.keyword("abstract?"), feature.isAbstract());
            featureMap.put(Kernel.keyword("description"), feature.getDescription().orElse(null));
            int order = parent == null ? 0 : new ArrayList<>(parent.getChildren()).indexOf(tree);
            featureMap.put(Kernel.keyword("order"), order * 1024);
            featuresMap.put(feature.getIdentifier().toString(), Kernel.toPersistentMap(featureMap));
        });

        AtomicInteger constraintOrder = new AtomicInteger();
        featureModel.getConstraints().forEach(constraint -> {
            HashMap<Object, Object> constraintMap = new HashMap<>();
            constraintMap.put(Kernel.keyword("formula"), toKernelFormula(constraint.getFormula(), featureNameToID));
            constraintMap.put(Kernel.keyword("graveyarded?"), false);
            constraintMap.put(Kernel.keyword("order"), constraintOrder.getAndIncrement() * 1024);
            constraintsMap.put(constraint.getIdentifier().toString(), Kernel.toPersistentMap(constraintMap));
        });

        featureModelMap.put(Kernel.keyword("features"), Kernel.toPersistentMap(featuresMap));
        featureModelMap.put(Kernel.keyword("constraints"), Kernel.toPersistentMap(constraintsMap));
        return Kernel.toPersistentMap(featureModelMap);
    }

    private static Object toKernelFormula(IFormula formula, Map<String, String> featureNameToID) {
        if (formula instanceof Literal) {
            Literal literal = (Literal) formula;
            String featureID = featureNameToID.get(literal.getVariable().getName());
            if (featureID == null)
                throw new IllegalArgumentException("constraint references unknown feature "
                        + literal.getVariable().getName());
            return literal.isPositive() ? featureID : vector("not", featureID);
        }
        if (formula instanceof Not)
            return vector("not", toKernelFormula(child(formula, 0), featureNameToID));
        if (formula instanceof Implies)
            return binary("imp", formula, featureNameToID);
        if (formula instanceof BiImplies)
            return binary("eq", formula, featureNameToID);
        if (formula instanceof And)
            return associative("conj", formula, featureNameToID);
        if (formula instanceof Or)
            return associative("disj", formula, featureNameToID);
        throw new IllegalArgumentException("unsupported constraint operator " + formula.getClass().getName());
    }

    private static IFormula child(IFormula formula, int index) {
        return (IFormula) formula.getChildren().get(index);
    }

    private static Object binary(String operator, IFormula formula, Map<String, String> featureNameToID) {
        if (formula.getChildren().size() != 2)
            throw new IllegalArgumentException(operator + " expects two operands");
        return vector(operator,
                toKernelFormula(child(formula, 0), featureNameToID),
                toKernelFormula(child(formula, 1), featureNameToID));
    }

    private static Object associative(String operator, IFormula formula, Map<String, String> featureNameToID) {
        List<? extends IExpression> children = formula.getChildren();
        if (children.isEmpty())
            throw new IllegalArgumentException(operator + " expects at least one operand");
        Object result = toKernelFormula((IFormula) children.get(0), featureNameToID);
        for (int i = 1; i < children.size(); i++)
            result = vector(operator, result, toKernelFormula((IFormula) children.get(i), featureNameToID));
        return result;
    }

    private static APersistentVector vector(String operator, Object... operands) {
        ArrayList<Object> values = new ArrayList<>();
        values.add(Kernel.keyword(operator));
        java.util.Collections.addAll(values, operands);
        return Kernel.toPersistentVector(values);
    }

    public static IFeatureModel toFeatureModel(Object kernelContext) {
        APersistentMap features;
        APersistentMap constraints;
        APersistentMap childrenCache;
        try {
            APersistentMap context = (APersistentMap) kernelContext;
            Atom combinedEffect = (Atom) context.get(Kernel.keyword("combined-effect"));
            APersistentMap model = (APersistentMap) combinedEffect.deref();
            features = (APersistentMap) model.get(Kernel.keyword("features"));
            constraints = (APersistentMap) model.get(Kernel.keyword("constraints"));
            childrenCache = (APersistentMap) model.get(Kernel.keyword("children-cache"));
        } catch (Throwable throwable) {
            throw new IllegalStateException("feature model not available in kernel context", throwable);
        }

        FeatureModel featureModel = new FeatureModel(Identifiers.newUUIDIdentifier());
        Map<String, IFeature> featuresByKernelID = new LinkedHashMap<>();
        Map<String, String> featureIDsByName = new HashMap<>();
        APersistentSet roots = (APersistentSet) childrenCache.get(null);
        if (roots == null || roots.count() != 1)
            throw new IllegalStateException("variED feature models must have exactly one root");
        parseFeatures(featureModel, features, childrenCache, roots, null, featuresByKernelID, featureIDsByName);

        List<IMapEntry> orderedConstraints = new ArrayList<>();
        for (Object item : constraints)
            orderedConstraints.add((IMapEntry) item);
        orderedConstraints.sort(Comparator.<IMapEntry>comparingDouble(
                entry -> orderOf((APersistentMap) entry.val()))
                .thenComparing(entry -> entry.key().toString()));
        for (IMapEntry entry : orderedConstraints) {
            APersistentMap constraint = (APersistentMap) entry.val();
            if (Boolean.TRUE.equals(constraint.get(Kernel.keyword("graveyarded?"))))
                continue;
            try {
                featureModel.addConstraint(parseConstraint(
                        constraint.get(Kernel.keyword("formula")), featuresByKernelID));
            } catch (GraveyardedFeatureException ignored) {
                // Constraints referencing removed features are intentionally omitted from exports.
            }
        }
        return featureModel;
    }

    private static void parseFeatures(
            FeatureModel featureModel,
            APersistentMap featureMaps,
            APersistentMap childrenCache,
            APersistentSet children,
            IFeatureTree parent,
            Map<String, IFeature> featuresByKernelID,
            Map<String, String> featureIDsByName) {
        List<Object> orderedChildren = new ArrayList<>();
        for (Object child : children)
            orderedChildren.add(child);
        orderedChildren.sort(Comparator
                .comparingDouble(child -> orderOf((APersistentMap) featureMaps.get(child)))
                .thenComparing(Object::toString));
        for (Object child : orderedChildren) {
            String featureID = (String) child;
            APersistentMap values = (APersistentMap) featureMaps.get(featureID);
            String featureName = (String) values.get(Kernel.keyword("name"));
            String duplicateID = featureIDsByName.putIfAbsent(featureName, featureID);
            if (duplicateID != null)
                throw new IllegalArgumentException("Feature names must be unique; '" + featureName
                        + "' is used by " + duplicateID + " and " + featureID);
            IFeature feature = featureModel.addFeature(featureName);
            featuresByKernelID.put(featureID, feature);
            feature.mutate().setAbstract(Boolean.TRUE.equals(values.get(Kernel.keyword("abstract?"))));
            feature.mutate().setHidden(Boolean.TRUE.equals(values.get(Kernel.keyword("hidden?"))));
            String description = (String) values.get(Kernel.keyword("description"));
            if (description != null && !description.trim().isEmpty())
                feature.mutate().setDescription(description.replace("\r", ""));

            IFeatureTree tree = parent == null
                    ? featureModel.addFeatureTreeRoot(feature)
                    : parent.mutate().addFeatureBelow(feature);
            if (parent == null || !Boolean.TRUE.equals(values.get(Kernel.keyword("optional?"))))
                tree.mutate().makeMandatory();
            else
                tree.mutate().makeOptional();

            APersistentSet grandchildren = (APersistentSet) childrenCache.get(featureID);
            if (grandchildren != null)
                parseFeatures(featureModel, featureMaps, childrenCache, grandchildren, tree,
                        featuresByKernelID, featureIDsByName);

            String groupType = keywordName(values.get(Kernel.keyword("group-type")));
            if ("and".equals(groupType))
                tree.mutate().toAndGroup();
            else if ("or".equals(groupType))
                tree.mutate().toOrGroup();
            else if ("alternative".equals(groupType))
                tree.mutate().toAlternativeGroup();
            else
                throw new IllegalArgumentException("unknown group type " + groupType);
        }
    }

    private static double orderOf(APersistentMap values) {
        Object order = values.get(Kernel.keyword("order"));
        return order instanceof Number ? ((Number) order).doubleValue() : Double.POSITIVE_INFINITY;
    }

    static String keywordName(Object value) {
        if (value instanceof Keyword)
            return ((Keyword) value).getName();
        if (value instanceof String)
            return ((String) value).startsWith(":") ? ((String) value).substring(1) : (String) value;
        throw new IllegalArgumentException("expected keyword or string, got " + value);
    }

    private static IFormula parseConstraint(Object formula, Map<String, IFeature> featuresByKernelID)
            throws GraveyardedFeatureException {
        if (formula instanceof String) {
            IFeature feature = featuresByKernelID.get(formula);
            if (feature == null)
                throw new GraveyardedFeatureException();
            return new Literal(feature.getName().orElseThrow());
        }
        if (!(formula instanceof APersistentVector))
            throw new IllegalArgumentException("invalid kernel constraint formula");

        APersistentVector values = (APersistentVector) formula;
        String operator = keywordName(values.get(0));
        IFormula first = parseConstraint(values.get(1), featuresByKernelID);
        if ("not".equals(operator))
            return new Not(first);
        IFormula second = parseConstraint(values.get(2), featuresByKernelID);
        switch (operator) {
            case "disj":
                return new Or(first, second);
            case "conj":
                return new And(first, second);
            case "eq":
                return new BiImplies(first, second);
            case "imp":
                return new Implies(first, second);
            default:
                throw new IllegalArgumentException("unknown constraint operator " + operator);
        }
    }

    private static final class GraveyardedFeatureException extends Exception {
    }
}
