import React from 'react';
import {mount} from 'enzyme';
import {primaryViewSize, SplitView, splitAtPointer} from './SplitView';
import {cloneSettings, defaultSettings, Settings} from '../store/settings';

describe('SplitView', () => {
    it('calculates dragging relative to the content viewport rectangle', () => {
        const rect = {left: 100, top: 80, width: 800, height: 500};
        expect(splitAtPointer('horizontal', 297, 324, rect)).toBe(0.25);
        expect(splitAtPointer('vertical', 297, 324, rect)).toBe(0.5);
        expect(primaryViewSize('horizontal', 0.25)).toEqual({width: 'calc(25% - 3px)'});
        expect(primaryViewSize('vertical', 0.5)).toEqual({height: 'calc(50% - 6px)'});
    });

    it('exposes a keyboard-operable separator', () => {
        const settings = cloneSettings(defaultSettings) as Settings,
            onSetSetting = jest.fn(),
            wrapper = mount(<SplitView
                width={1000}
                height={600}
                settings={settings}
                onSetSetting={onSetSetting}
                renderPrimaryView={() => <div/>}
                renderSecondaryView={() => <aside/>}
                enableSecondaryView={() => true}/>);

        const separator = wrapper.find('[role="separator"]');
        expect(separator.prop('aria-orientation')).toBe(
            settings.views.splitDirection === 'horizontal' ? 'vertical' : 'horizontal');
        separator.simulate('keydown', {
            key: settings.views.splitDirection === 'horizontal' ? 'ArrowRight' : 'ArrowDown',
            preventDefault: jest.fn()
        });
        expect(onSetSetting).toHaveBeenCalledWith({
            path: 'views.splitAt', value: settings.views.splitAt + 0.05
        });

        wrapper.unmount();
    });
});
