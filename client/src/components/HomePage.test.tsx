import React from 'react';
import {shallow} from 'enzyme';
import {Link} from '@fluentui/react';
import HomePage, {groupArtifactsByProject, HOME_ARTIFACT_LIMIT} from './HomePage';

describe('HomePage', () => {
    const artifactPaths = [
        {project: 'Second', artifact: 'Only'},
        {project: 'First', artifact: 'One'},
        {project: 'First', artifact: 'Two'},
        {project: 'First', artifact: 'Three'},
        {project: 'First', artifact: 'Four'},
        {project: 'First', artifact: 'Five'},
        {project: 'First', artifact: 'Six'}
    ];

    it('groups projects alphabetically', () => {
        expect(groupArtifactsByProject(artifactPaths).map(([project]) => project)).toEqual(['First', 'Second']);
    });

    it('shows every project, five artifacts, and an overflow count', () => {
        const onShowOverlay = jest.fn(),
            wrapper = shallow(<HomePage artifactPaths={artifactPaths} onShowOverlay={onShowOverlay}/>);
        expect(wrapper.find('.projectCard')).toHaveLength(2);
        expect(wrapper.text()).toContain('One');
        expect(wrapper.text()).toContain('Two');
        expect(wrapper.text()).toContain('Five');
        expect(wrapper.text()).not.toContain('Six');
        expect(wrapper.text()).toContain('+1 more…');
        expect(HOME_ARTIFACT_LIMIT).toBe(5);
        wrapper.find('.projectCardOverflow').childAt(0).simulate('click');
        expect(onShowOverlay).toHaveBeenCalledWith({
            overlay: 'commandPalette', overlayProps: {commandPaletteProject: 'First'}
        });
    });

    it('links demo visitors to the documentation and README', () => {
        const wrapper = shallow(<HomePage artifactPaths={[]} onShowOverlay={jest.fn()}/>),
            links = wrapper.find('.homePageResources').find(Link);
        expect(links).toHaveLength(2);
        expect(links.at(0).prop('href')).toBe('https://ekuiter.github.io/variED/');
        expect(links.at(1).prop('href')).toBe('https://github.com/ekuiter/variED#readme');
        expect(links.everyWhere(link => link.prop('target') === '_blank')).toBe(true);
    });
});
