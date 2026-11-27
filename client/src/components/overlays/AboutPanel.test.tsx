import React from 'react';
import {shallow} from 'enzyme';
import AboutPanel from './AboutPanel';
import {Panel} from '@fluentui/react';

describe('AboutPanel', () => {
    it('renders correctly', () => {
        const mock = jest.fn(),
            wrapper = shallow(
                <AboutPanel
                    isOpen={true}
                    onDismissed={mock}/>
            );
        expect(wrapper).toMatchSnapshot();
        expect(wrapper.find(Panel).prop('onDismiss')).toBe(mock);
        wrapper.find(Panel).prop<() => void>('onDismiss')();
        expect(mock).toHaveBeenCalledTimes(1);
    });
});
