package de.ovgu.spldev.varied.analysis;

import de.featjar.analysis.sat4j.computation.ComputeCoreSAT4J;
import de.featjar.analysis.sat4j.computation.ComputeSatisfiableSAT4J;
import de.featjar.base.computation.Computations;
import de.featjar.feature.model.IFeatureModel;
import de.featjar.feature.model.transformer.ComputeFormula;
import de.featjar.formula.assignment.BooleanAssignment;
import de.featjar.formula.assignment.BooleanAssignmentList;
import de.featjar.formula.assignment.conversion.ComputeBooleanClauseList;
import de.featjar.formula.computation.ComputeCNFFormula;
import de.featjar.formula.computation.ComputeNNFFormula;

import java.util.ArrayList;
import java.util.List;

/** Small, synchronous FeatJAR analyses exposed to the editor. */
public final class FeatJARAnalyzer {
    private FeatJARAnalyzer() {
    }

    public static Result analyze(IFeatureModel featureModel) {
        long started = System.nanoTime();
        ComputeBooleanClauseList clauses = Computations.of(featureModel)
                .map(ComputeFormula::new)
                .map(ComputeNNFFormula::new)
                .map(ComputeCNFFormula::new)
                .map(ComputeBooleanClauseList::new);
        boolean valid = clauses.map(ComputeSatisfiableSAT4J::new).compute();
        List<String> coreFeatures = new ArrayList<>();
        List<String> deadFeatures = new ArrayList<>();
        if (valid) {
            BooleanAssignmentList core = clauses.map(ComputeCoreSAT4J::new).compute();
            if (!core.getAll().isEmpty()) {
                BooleanAssignment assignment = core.getAll().getFirst();
                for (int literal : assignment.get()) {
                    String name = core.getVariableMap().get(Math.abs(literal)).orElse(null);
                    if (name != null) {
                        if (literal > 0)
                            coreFeatures.add(name);
                        else
                            deadFeatures.add(name);
                    }
                }
            }
        }
        return new Result(valid, coreFeatures, deadFeatures,
                (System.nanoTime() - started) / 1_000_000);
    }

    public static final class Result {
        public final boolean valid;
        public final List<String> coreFeatures;
        public final List<String> deadFeatures;
        public final long durationMs;

        Result(boolean valid, List<String> coreFeatures, List<String> deadFeatures, long durationMs) {
            this.valid = valid;
            this.coreFeatures = coreFeatures;
            this.deadFeatures = deadFeatures;
            this.durationMs = durationMs;
        }
    }
}
