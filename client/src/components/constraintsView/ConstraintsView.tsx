import React from 'react';
import FeatureModel, {Constraint, paletteConstraintRenderer} from '../../modeling/FeatureModel';
import {ContextualMenu, DetailsList, DetailsRow, DirectionalHint, IColumn, IDetailsRowProps, SelectionMode} from '@fluentui/react';
import i18n from '../../i18n';
import ConstraintView from './ConstraintView';
import {KernelConflictDescriptor} from '../../modeling/types';
import {OnRemoveConstraintFunction, OnReorderConstraintFunction, OnSetConstraintFunction} from '../../store/types';
import {TextFieldDialog} from '../../helpers/Dialog';
import {preconditions} from '../../modeling/preconditions';

export function enableConstraintsView(featureModel?: FeatureModel, transitionConflictDescriptor?: KernelConflictDescriptor): boolean {
    return featureModel && !transitionConflictDescriptor ? featureModel.constraints.length > 0 : false;
}

interface Props {
    featureModel: FeatureModel,
    onSetConstraint: OnSetConstraintFunction,
    onRemoveConstraint: OnRemoveConstraintFunction,
    onReorderConstraint: OnReorderConstraintFunction
};

interface State {
    contextualMenuTarget?: {x: number, y: number},
    contextualMenuConstraint?: Constraint,
    editedConstraint?: Constraint,
    constraintValidationError?: string,
    draggedConstraintID?: string,
    dropTarget?: {constraintID: string, after: boolean}
}

export default class extends React.Component<Props, State> {
    state: State = {};

    dismissContextualMenu = () => this.setState({
        contextualMenuTarget: undefined,
        contextualMenuConstraint: undefined
    });

    showContextualMenu = (constraint?: Constraint, _index?: number, event?: Event) => {
        if (!constraint || !event)
            return false;
        event.preventDefault();
        event.stopPropagation();
        const mouseEvent = event as MouseEvent;
        this.setState({
            contextualMenuTarget: {x: mouseEvent.clientX, y: mouseEvent.clientY},
            contextualMenuConstraint: constraint
        });
        return false;
    };

    onDropConstraint = () => {
        const {draggedConstraintID, dropTarget} = this.state;
        if (!draggedConstraintID || !dropTarget)
            return;
        const IDs = this.props.featureModel.constraints
            .map(constraint => constraint.ID)
            .filter(ID => ID !== draggedConstraintID);
        const targetIndex = IDs.indexOf(dropTarget.constraintID);
        const beforeConstraintID = IDs[targetIndex + (dropTarget.after ? 1 : 0)];
        this.props.onReorderConstraint({constraintID: draggedConstraintID, beforeConstraintID});
        this.setState({draggedConstraintID: undefined, dropTarget: undefined});
    };

    render(): JSX.Element {
        const columns: IColumn[] = [{
            key: 'constraint',
            name: i18n.t('commandPalette.constraint'),
            minWidth: 0,
            isRowHeader: true,
            onRender: (constraint: Constraint) => <ConstraintView
                key={constraint.getKey()}
                constraint={constraint}/>
        }];

        const {contextualMenuTarget, contextualMenuConstraint, editedConstraint} = this.state;

        return (
            <div data-is-scrollable={true} className="scrollable"
                onContextMenu={event => event.preventDefault()}>
                <DetailsList
                    items={this.props.featureModel.constraints}
                    columns={columns}
                    compact={true}
                    selectionMode={SelectionMode.none}
                    onItemContextMenu={this.showContextualMenu}
                    onRenderRow={(rowProps?: IDetailsRowProps) => rowProps ?
                        <div draggable={true}
                            className={'constraint-drag-row' +
                                (this.state.dropTarget?.constraintID === (rowProps.item as Constraint).ID
                                    ? this.state.dropTarget.after ? ' drop-after' : ' drop-before'
                                    : '')}
                            onDragStart={event => {
                                const constraintID = (rowProps.item as Constraint).ID;
                                event.dataTransfer.effectAllowed = 'move';
                                event.dataTransfer.setData('text/plain', constraintID);
                                this.setState({draggedConstraintID: constraintID});
                            }}
                            onDragOver={event => {
                                event.preventDefault();
                                event.dataTransfer.dropEffect = 'move';
                                const rect = event.currentTarget.getBoundingClientRect();
                                this.setState({dropTarget: {
                                    constraintID: (rowProps.item as Constraint).ID,
                                    after: event.clientY >= rect.top + rect.height / 2
                                }});
                            }}
                            onDrop={event => {
                                event.preventDefault();
                                this.onDropConstraint();
                            }}
                            onDragEnd={() => this.setState({
                                draggedConstraintID: undefined, dropTarget: undefined
                            })}>
                            <DetailsRow {...rowProps}/>
                        </div> : null}
                    isHeaderVisible={false}/>
                {contextualMenuTarget && contextualMenuConstraint &&
                <ContextualMenu
                    target={contextualMenuTarget}
                    directionalHint={DirectionalHint.bottomLeftEdge}
                    onDismiss={this.dismissContextualMenu}
                    items={[{
                        key: 'edit',
                        text: i18n.t('commandPalette.featureDiagram.constraint.set'),
                        iconProps: {iconName: 'Edit'},
                        onClick: () => this.setState({
                            contextualMenuTarget: undefined,
                            contextualMenuConstraint: undefined,
                            editedConstraint: contextualMenuConstraint,
                            constraintValidationError: undefined
                        })
                    }, {
                        key: 'remove',
                        text: i18n.t('commandPalette.featureDiagram.constraint.remove'),
                        iconProps: {iconName: 'Remove'},
                        onClick: () => {
                            if (preconditions.featureDiagram.constraint.remove(
                                contextualMenuConstraint.ID, this.props.featureModel))
                                this.props.onRemoveConstraint({constraintID: contextualMenuConstraint.ID});
                            this.dismissContextualMenu();
                        }
                    }]}/>}
                {editedConstraint &&
                <TextFieldDialog
                    isOpen={true}
                    onDismiss={() => this.setState({editedConstraint: undefined})}
                    title={i18n.t('commandPalette.featureDiagram.constraint.set')}
                    submitText={i18n.t('commandPalette.featureDiagram.constraint.set')}
                    defaultValue={editedConstraint.toSExpression()}
                    textFieldProps={{
                        ariaLabel: i18n.t('commandPalette.newConstraint'),
                        errorMessage: this.state.constraintValidationError
                    }}
                    onSubmit={formulaString => {
                        const {formula} = Constraint.readFormulaFromString(
                            formulaString, this.props.featureModel, paletteConstraintRenderer);
                        if (formula && preconditions.featureDiagram.constraint.set(
                            editedConstraint.ID, formula, this.props.featureModel)) {
                            this.props.onSetConstraint({constraintID: editedConstraint.ID, formula});
                            return true;
                        }
                        this.setState({constraintValidationError:
                            i18n.t('commandPalette.featureDiagram.constraint.invalid')});
                        return false;
                    }}/>}
            </div>
        );
    }
}
