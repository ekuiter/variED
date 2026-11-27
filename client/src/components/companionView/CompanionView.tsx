import React from 'react';
import {DefaultButton, IconButton, MessageBar, MessageBarType, Pivot, PivotItem, Spinner, SpinnerSize} from '@fluentui/react';
import FeatureModel from '../../modeling/FeatureModel';
import {FeatureNode} from '../../modeling/types';
import {Settings} from '../../store/settings';
import {FeatureModelAnalysis, OnCollapseFeaturesFunction, OnExpandFeaturesFunction, OnHideOverlayFunction, OnMoveFeatureSubtreeFunction, OnRemoveConstraintFunction, OnReorderConstraintFunction, OnReorderFeatureFunction, OnSetConstraintFunction, OnSetSettingFunction, OnShowOverlayFunction} from '../../store/types';
import ConstraintsView from '../constraintsView/ConstraintsView';
import {OverlayType} from '../../types';
import {getFeatureReorderDestination, isValidFeatureDropTarget} from '../featureDiagramView/treeLayout/AbstractTreeNode';
import {revealFeatureInDiagram} from '../featureDiagramView/navigation';

export type CompanionViewKey = 'constraints' | 'outline' | 'analysis' | 'quality';

interface Props {
    featureModel: FeatureModel,
    settings: Settings,
    onSetSetting: OnSetSettingFunction,
    onSetConstraint: OnSetConstraintFunction,
    onRemoveConstraint: OnRemoveConstraintFunction,
    onReorderConstraint: OnReorderConstraintFunction,
    analysis?: FeatureModelAnalysis,
    analysisPending: boolean,
    onAnalyze: () => void,
    onShowOverlay: OnShowOverlayFunction,
    onHideOverlay?: OnHideOverlayFunction,
    overlay?: OverlayType,
    onCollapseFeatures: OnCollapseFeaturesFunction,
    onExpandFeatures: OnExpandFeaturesFunction,
    onMoveFeatureSubtree: OnMoveFeatureSubtreeFunction,
    onReorderFeature: OnReorderFeatureFunction
}

type OutlineDrop = {featureID: string, mode: 'inside' | 'before' | 'after'};

interface OutlineProps {
    featureModel: FeatureModel,
    onShowOverlay?: OnShowOverlayFunction,
    onHideOverlay?: OnHideOverlayFunction,
    overlay?: OverlayType,
    onCollapseFeatures?: OnCollapseFeaturesFunction,
    onExpandFeatures?: OnExpandFeaturesFunction,
    onMoveFeatureSubtree?: OnMoveFeatureSubtreeFunction,
    onReorderFeature?: OnReorderFeatureFunction
}

export const OutlineView = (props: OutlineProps) => {
    const [draggedFeatureID, setDraggedFeatureID] = React.useState<string>(),
        [drop, setDrop] = React.useState<OutlineDrop>();

    const showFeatureOverlay = (overlay: OverlayType, featureID: string) =>
        props.onShowOverlay?.({overlay, overlayProps: {featureID}});

    const updateDrop = (event: React.DragEvent, target: FeatureNode) => {
        const dragged = draggedFeatureID && props.featureModel.getNode(draggedFeatureID);
        if (!dragged || !isValidFeatureDropTarget(dragged, target)) {
            setDrop(undefined);
            return;
        }
        event.preventDefault();
        if (target.parent) {
            const rect = event.currentTarget.getBoundingClientRect();
            const edge = Math.min(rect.height / 2, Math.max(8, rect.height * 0.3));
            setDrop({featureID: target.feature().ID, mode: event.clientY <= rect.top + edge
                ? 'before' : event.clientY >= rect.bottom - edge ? 'after' : 'inside'});
        } else
            setDrop({featureID: target.feature().ID, mode: 'inside'});
    };

    const performDrop = (event: React.DragEvent, target: FeatureNode) => {
        event.preventDefault();
        const dragged = draggedFeatureID && props.featureModel.getNode(draggedFeatureID);
        if (!dragged || !drop || drop.featureID !== target.feature().ID ||
            !isValidFeatureDropTarget(dragged, target))
            return;
        if (drop.mode === 'inside') {
            if (dragged.parent?.feature().ID === target.feature().ID)
                props.onReorderFeature?.({featureID: dragged.feature().ID});
            else
                props.onMoveFeatureSubtree?.({featureID: dragged.feature().ID,
                    featureParentID: target.feature().ID});
        }
        else {
            const siblings = target.parent!.actualChildren || target.parent!.children || [],
                destination = getFeatureReorderDestination(siblings, dragged, target, drop.mode === 'after');
            if (dragged.parent?.feature().ID === target.parent!.feature().ID) {
                if (destination.changed)
                    props.onReorderFeature?.({featureID: dragged.feature().ID,
                        beforeFeatureID: destination.beforeFeatureID});
            } else
                props.onMoveFeatureSubtree?.({featureID: dragged.feature().ID,
                    featureParentID: target.parent!.feature().ID,
                    beforeFeatureID: destination.beforeFeatureID,
                    atSiblingPosition: true});
        }
        setDraggedFeatureID(undefined);
        setDrop(undefined);
    };

    const renderNode = (node: FeatureNode): JSX.Element => {
        const feature = node.feature(),
            hasChildren = !!node.actualChildren?.length,
            dropClass = drop?.featureID === feature.ID ? ` outline-drop-${drop.mode}` : '';
        return <li key={feature.ID} role="treeitem" aria-expanded={hasChildren ? !feature.isCollapsed : undefined}>
            <div className={`outline-row${dropClass}`}
                draggable
                onDragStart={event => {
                    if (props.overlay !== undefined)
                        props.onHideOverlay?.({overlay: props.overlay});
                    setDraggedFeatureID(feature.ID);
                    event.dataTransfer.effectAllowed = 'move';
                    event.dataTransfer.setData('text/plain', feature.ID);
                }}
                onDragEnd={() => { setDraggedFeatureID(undefined); setDrop(undefined); }}
                onDragOver={event => updateDrop(event, node)}
                onDragLeave={event => !event.currentTarget.contains(event.relatedTarget as Node) && setDrop(undefined)}
                onDrop={event => performDrop(event, node)}
                onClick={() => {
                    revealFeatureInDiagram(feature.ID);
                    showFeatureOverlay(OverlayType.featureCallout, feature.ID);
                }}
                onDoubleClick={() => showFeatureOverlay(OverlayType.featurePanel, feature.ID)}
                onContextMenu={event => {
                    event.preventDefault();
                    showFeatureOverlay(OverlayType.featureContextualMenu, feature.ID);
                }}>
                {hasChildren
                    ? <IconButton
                        className="outline-collapse"
                        ariaLabel={`${feature.isCollapsed ? 'Expand' : 'Collapse'} ${feature.name}`}
                        iconProps={{iconName: feature.isCollapsed ? 'ChevronRight' : 'ChevronDown'}}
                        onClick={event => {
                            event.stopPropagation();
                            (feature.isCollapsed ? props.onExpandFeatures : props.onCollapseFeatures)?.({featureIDs: [feature.ID]});
                        }}/>
                    : <span className="outline-collapse-placeholder"/>}
                <span>{feature.name}</span>
            </div>
            {hasChildren && !feature.isCollapsed && <ul role="group">
                {node.actualChildren!.map(renderNode)}
            </ul>}
        </li>;
    };

    return <div className="companion-view-content outline-view">
        <ul role="tree" aria-label="Feature model outline">
            {renderNode(props.featureModel.hierarchy)}
        </ul>
    </div>;
};

export const AnalysisView = ({featureModel, analysis, analysisPending = false, onAnalyze}: {
    featureModel: FeatureModel,
    analysis?: FeatureModelAnalysis,
    analysisPending?: boolean,
    onAnalyze?: () => void
}) => {
    const nodes = featureModel.actualNodes,
        optional = nodes.filter(node => node.feature().isOptional).length,
        abstract = nodes.filter(node => node.feature().isAbstract).length,
        maximumDepth = nodes.reduce((depth, node) => Math.max(depth, node.depth), 0);
    React.useEffect(() => {
        if (nodes.length <= 200 && !analysis && !analysisPending)
            onAnalyze?.();
    }, [analysis, analysisPending, nodes.length, onAnalyze]);
    return <div className="companion-view-content analysis-view">
        <h3>Model overview</h3>
        <dl className="analysis-grid">
            <div><dt>Features</dt><dd>{nodes.length}</dd></div>
            <div><dt>Constraints</dt><dd>{featureModel.constraints.length}</dd></div>
            <div><dt>Optional features</dt><dd>{optional}</dd></div>
            <div><dt>Abstract features</dt><dd>{abstract}</dd></div>
            <div><dt>Maximum depth</dt><dd>{maximumDepth}</dd></div>
        </dl>
        <h3>FeatJAR SAT4J</h3>
        {analysisPending
            ? <Spinner size={SpinnerSize.small} label="Analyzing feature model…"/>
            : analysis
                ? <div className="featjar-analysis-results">
                    <MessageBar messageBarType={analysis.valid ? MessageBarType.success : MessageBarType.severeWarning}>
                        {analysis.valid ? 'The feature model is valid.' : 'The feature model is void.'}
                    </MessageBar>
                    <p><strong>Core features:</strong> {analysis.coreFeatures.join(', ') || 'None'}</p>
                    <p><strong>Dead features:</strong> {analysis.deadFeatures.join(', ') || 'None'}</p>
                    <p className="secondary-copy">Computed by FeatJAR in {analysis.durationMs} ms.</p>
                </div>
                : <p className="secondary-copy">Run validity and core/dead-feature analysis using FeatJAR.</p>}
        <DefaultButton text={analysis ? 'Run again' : 'Run FeatJAR analysis'}
            disabled={analysisPending || !onAnalyze} onClick={onAnalyze}/>
    </div>;
};

export const QualityView = ({featureModel, analysis}: {featureModel: FeatureModel, analysis?: FeatureModelAnalysis}) => {
    const nodes = featureModel.actualNodes,
        names = new Map<string, number>(),
        wideGroups = nodes.filter(node => (node.actualChildren?.length || 0) > 10),
        deepFeatures = nodes.filter(node => node.depth > 8);
    nodes.forEach(node => {
        const name = node.feature().name.trim().toLocaleLowerCase();
        names.set(name, (names.get(name) || 0) + 1);
    });
    const duplicateNames = Array.from(names.values()).filter(count => count > 1).length,
        missingDescriptions = nodes.filter(node => !node.feature().description).length,
        rules = [
            {
                title: 'Unique feature names',
                explanation: 'Duplicate names make constraints, search results, and discussions ambiguous.',
                problem: duplicateNames ? `${duplicateNames} duplicated normalized name${duplicateNames === 1 ? '' : 's'}.` : undefined
            }, {
                title: 'Manageable group width',
                explanation: 'Groups with more than 10 direct children are difficult to scan in the diagram.',
                problem: wideGroups.length ? `${wideGroups.length} overly wide group${wideGroups.length === 1 ? '' : 's'}.` : undefined
            }, {
                title: 'Manageable hierarchy depth',
                explanation: 'Features below depth 8 are increasingly difficult to navigate and understand in context.',
                problem: deepFeatures.length ? `${deepFeatures.length} feature${deepFeatures.length === 1 ? '' : 's'} below depth 8.` : undefined
            }, {
                title: 'Feature documentation',
                explanation: 'Descriptions are optional, but improve maintenance and review.',
                problem: missingDescriptions ? `${missingDescriptions} of ${nodes.length} features have no description.` : undefined,
                informational: true
            }, {
                title: 'Semantic health',
                explanation: 'FeatJAR checks whether at least one configuration exists and whether features can ever be selected.',
                problem: analysis && (!analysis.valid || analysis.deadFeatures.length)
                    ? (!analysis.valid ? 'The model is void.' : `${analysis.deadFeatures.length} dead feature${analysis.deadFeatures.length === 1 ? '' : 's'}.`)
                    : undefined,
                pending: !analysis
            }
        ];
    return <div className="companion-view-content quality-view">
        <h3>Quality checks</h3>
        <p className="secondary-copy">These are maintainability heuristics, not correctness requirements.</p>
        <dl className="quality-rules">
            {rules.map(rule => <div key={rule.title}>
                <dt>{rule.title}</dt>
                <dd>{rule.explanation}</dd>
                <dd className={rule.problem ? (rule.informational ? 'quality-info' : 'quality-warning') : 'quality-ok'}>
                    {rule.pending ? 'Run Analysis to check.' : rule.problem || 'No issue found.'}
                </dd>
            </div>)}
        </dl>
    </div>;
};

const CompanionView = (props: Props) => {
    const activeView = props.settings.views.activeCompanionView,
        content = activeView === 'constraints'
            ? <ConstraintsView
                featureModel={props.featureModel}
                onSetConstraint={props.onSetConstraint}
                onRemoveConstraint={props.onRemoveConstraint}
                onReorderConstraint={props.onReorderConstraint}/>
            : activeView === 'outline'
                ? <OutlineView
                    featureModel={props.featureModel}
                    onShowOverlay={props.onShowOverlay}
                    onHideOverlay={props.onHideOverlay}
                    overlay={props.overlay}
                    onCollapseFeatures={props.onCollapseFeatures}
                    onExpandFeatures={props.onExpandFeatures}
                    onMoveFeatureSubtree={props.onMoveFeatureSubtree}
                    onReorderFeature={props.onReorderFeature}/>
                : activeView === 'analysis'
                    ? <AnalysisView featureModel={props.featureModel}
                        analysis={props.analysis}
                        analysisPending={props.analysisPending}
                        onAnalyze={props.onAnalyze}/>
                    : <QualityView featureModel={props.featureModel} analysis={props.analysis}/>;
    return <aside className="companion-view" aria-label="Feature model companion views">
        <div className="companion-view-header">
            <Pivot headersOnly className="companion-view-tabs"
                selectedKey={activeView}
                onLinkClick={item => item?.props.itemKey && props.onSetSetting({
                    path: 'views.activeCompanionView', value: item.props.itemKey
                })}>
                <PivotItem headerText="Constraints" itemKey="constraints"/>
                <PivotItem headerText="Outline" itemKey="outline"/>
                <PivotItem headerText="Analysis" itemKey="analysis"/>
                <PivotItem headerText="Quality" itemKey="quality"/>
            </Pivot>
            <div className="companion-view-actions">
            <IconButton
                ariaLabel="Move companion view"
                title="Move companion view"
                iconProps={{iconName: 'Switch'}}
                onClick={() => props.onSetSetting({
                    path: 'views.splitDirection',
                    value: props.settings.views.splitDirection === 'horizontal' ? 'vertical' : 'horizontal'
                })}/>
            <IconButton
                ariaLabel="Close companion view"
                title="Close companion view"
                iconProps={{iconName: 'Cancel'}}
                onClick={() => props.onSetSetting({path: 'views.splitAt', value: 1})}/>
            </div>
        </div>
        <div className="companion-view-body">{content}</div>
    </aside>;
};

export default CompanionView;
