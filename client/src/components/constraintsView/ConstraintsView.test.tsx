import React from 'react';
import {shallow} from 'enzyme';
import {ContextualMenu, DetailsList, DirectionalHint} from '@fluentui/react';
import ConstraintsView from './ConstraintsView';
import FeatureModel from '../../modeling/FeatureModel';
import {validFeatureModel} from '../../fixtures';
import {TextFieldDialog} from '../../helpers/Dialog';

describe('ConstraintsView', () => {
    const featureModel = FeatureModel.fromKernel(validFeatureModel);
    let onSetConstraint: jest.Mock;
    let onRemoveConstraint: jest.Mock;
    let onReorderConstraint: jest.Mock;

    beforeEach(() => {
        onSetConstraint = jest.fn();
        onRemoveConstraint = jest.fn();
        onReorderConstraint = jest.fn();
    });

    const renderView = () => shallow(
        <ConstraintsView
            featureModel={featureModel}
            onSetConstraint={onSetConstraint}
            onRemoveConstraint={onRemoveConstraint}
            onReorderConstraint={onReorderConstraint}/>
    );

    const openMenu = (wrapper: ReturnType<typeof renderView>) => {
        const constraint = featureModel.constraints[0];
        wrapper.find(DetailsList).prop<any>('onItemContextMenu')(
            constraint, 0, {preventDefault: jest.fn(), stopPropagation: jest.fn(), clientX: 42, clientY: 84});
        wrapper.update();
        return constraint;
    };

    it('opens a contextual menu for a right-clicked constraint', () => {
        const wrapper = renderView();
        openMenu(wrapper);
        expect(wrapper.find(ContextualMenu)).toHaveLength(1);
        expect(wrapper.find(ContextualMenu).prop('target')).toEqual({x: 42, y: 84});
        expect(wrapper.find(ContextualMenu).prop('directionalHint')).toBe(DirectionalHint.bottomLeftEdge);
        expect(wrapper.find(ContextualMenu).prop('items')!.map(item => item.key)).toEqual(['edit', 'remove']);
    });

    it('keeps invalid edits open and displays an error', () => {
        const wrapper = renderView();
        openMenu(wrapper);
        wrapper.find(ContextualMenu).prop('items')![0].onClick!();
        wrapper.update();
        expect(wrapper.find(TextFieldDialog).prop<any>('onSubmit')('not a constraint')).toBe(false);
        wrapper.update();
        expect(wrapper.find(TextFieldDialog).prop<any>('textFieldProps').errorMessage).toBe('Invalid constraint.');
        expect(onSetConstraint).not.toHaveBeenCalled();
    });

    it('removes the right-clicked constraint', () => {
        const wrapper = renderView();
        const constraint = openMenu(wrapper);
        wrapper.find(ContextualMenu).prop('items')![1].onClick!();
        expect(onRemoveConstraint).toHaveBeenCalledWith({constraintID: constraint.ID});
    });

    it('edits the right-clicked constraint', () => {
        const wrapper = renderView();
        const constraint = openMenu(wrapper);
        wrapper.find(ContextualMenu).prop('items')![0].onClick!();
        wrapper.update();
        expect(wrapper.find(TextFieldDialog).prop('defaultValue')).toBe(constraint.toSExpression());
        wrapper.find(TextFieldDialog).simulate('submit', '(imp "FeatureCpp" "JDT")');
        expect(onSetConstraint).toHaveBeenCalledWith({
            constraintID: constraint.ID,
            formula: ['imp', 'FeatureCpp', 'JDT']
        });
    });

    it('reorders a dragged constraint relative to its drop target', () => {
        const wrapper = renderView(),
            constraints = featureModel.constraints,
            instance = wrapper.instance() as any;
        instance.setState({
            draggedConstraintID: constraints[0].ID,
            dropTarget: {constraintID: constraints[1].ID, after: true}
        });
        instance.onDropConstraint();
        expect(onReorderConstraint).toHaveBeenCalledWith({
            constraintID: constraints[0].ID,
            beforeConstraintID: constraints[2].ID
        });
    });
});
