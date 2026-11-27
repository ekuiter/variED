import React from 'react';
import {mount, shallow} from 'enzyme';
import {IconButton, Pivot} from '@fluentui/react';
import CompanionView, {AnalysisView, OutlineView, QualityView} from './CompanionView';
import FeatureModel from '../../modeling/FeatureModel';
import {validFeatureModel} from '../../fixtures';
import {cloneSettings, defaultSettings, Settings} from '../../store/settings';
import {OverlayType} from '../../types';

describe('CompanionView', () => {
    const featureModel = FeatureModel.fromKernel(JSON.parse(JSON.stringify(validFeatureModel))),
        settings = cloneSettings(defaultSettings) as Settings;

    it('provides outline, analysis, and quality views', () => {
        expect(mount(<OutlineView featureModel={featureModel}/>).text()).toContain('FeatureIDE');
        expect(shallow(<AnalysisView featureModel={featureModel}/>).text()).toContain('Features19');
        expect(shallow(<QualityView featureModel={featureModel}/>).text()).toContain('features have no description');
    });

    it('renders FeatJAR validity and core/dead-feature results', () => {
        const wrapper = shallow(<AnalysisView featureModel={featureModel} analysis={{
            valid: true,
            coreFeatures: ['FeatureIDE'],
            deadFeatures: ['Obsolete'],
            durationMs: 12
        }}/>);
        expect(wrapper.text()).toContain('The feature model is valid.');
        expect(wrapper.text()).toContain('Core features: FeatureIDE');
        expect(wrapper.text()).toContain('Dead features: Obsolete');
        expect(wrapper.text()).toContain('Computed by FeatJAR in 12 ms.');
    });

    it('keeps outline collapse and context-menu interactions in sync with the editor', () => {
        const onCollapseFeatures = jest.fn(), onShowOverlay = jest.fn(),
            revealFeature = jest.fn(),
            wrapper = mount(<OutlineView featureModel={featureModel}
                onCollapseFeatures={onCollapseFeatures} onShowOverlay={onShowOverlay}/>);
        window.addEventListener('varied:reveal-feature', revealFeature);
        wrapper.find(IconButton).filterWhere(button => button.prop('ariaLabel') === 'Collapse FeatureIDE')
            .first().simulate('click', {stopPropagation: jest.fn()});
        expect(onCollapseFeatures).toHaveBeenCalledWith({featureIDs: ['FeatureIDE']});

        onShowOverlay.mockClear();
        wrapper.find('.outline-row').first().simulate('contextmenu', {preventDefault: jest.fn()});
        expect(onShowOverlay).toHaveBeenCalledWith(expect.objectContaining({
            overlay: OverlayType.featureContextualMenu,
            overlayProps: {featureID: expect.any(String)}
        }));
        onShowOverlay.mockClear();
        wrapper.find('.outline-row').first().simulate('click');
        expect(revealFeature).toHaveBeenCalledWith(expect.objectContaining({
            detail: {featureID: expect.any(String)}
        }));
        expect(onShowOverlay).toHaveBeenCalledWith(expect.objectContaining({
            overlay: OverlayType.featureCallout
        }));
        window.removeEventListener('varied:reveal-feature', revealFeature);
    });

    it('switches, moves, and closes the companion surface through settings', () => {
        const onSetSetting = jest.fn(),
            wrapper = shallow(<CompanionView
                featureModel={featureModel}
                settings={settings}
                onSetSetting={onSetSetting}
                analysisPending={false}
                onAnalyze={jest.fn()}
                onSetConstraint={jest.fn()}
                onRemoveConstraint={jest.fn()}
                onReorderConstraint={jest.fn()}
                onShowOverlay={jest.fn()}
                onCollapseFeatures={jest.fn()}
                onExpandFeatures={jest.fn()}
                onMoveFeatureSubtree={jest.fn()}
                onReorderFeature={jest.fn()}/>);

        wrapper.find(IconButton).filterWhere(button => button.prop('ariaLabel') === 'Move companion view')
            .simulate('click');
        expect(onSetSetting).toHaveBeenCalledWith({
            path: 'views.splitDirection',
            value: settings.views.splitDirection === 'horizontal' ? 'vertical' : 'horizontal'
        });

        wrapper.find(IconButton).filterWhere(button => button.prop('ariaLabel') === 'Close companion view')
            .simulate('click');
        expect(onSetSetting).toHaveBeenCalledWith({path: 'views.splitAt', value: 1});

        wrapper.find(Pivot).prop<any>('onLinkClick')({props: {itemKey: 'outline'}});
        expect(onSetSetting).toHaveBeenCalledWith({path: 'views.activeCompanionView', value: 'outline'});
        expect(wrapper.find(Pivot).prop('className')).toBe('companion-view-tabs');
    });
});
