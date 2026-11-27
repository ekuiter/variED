export const REVEAL_FEATURE_EVENT = 'varied:reveal-feature';

export function revealFeatureInDiagram(featureID: string): void {
    window.dispatchEvent(new CustomEvent(REVEAL_FEATURE_EVENT, {detail: {featureID}}));
}
