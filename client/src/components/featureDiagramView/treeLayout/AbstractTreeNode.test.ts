import {select} from 'd3-selection';
import {defaultSettings} from '../../../store/settings';
import {OverlayType} from '../../../types';
import {FeatureNode} from '../../../modeling/types';
import AbstractTreeNode from './AbstractTreeNode';

class TestTreeNode extends AbstractTreeNode {
    x = () => 0;
    y = () => 0;
    getTextStyle = () => ({fill: 'black'});
}

describe('AbstractTreeNode', () => {
    it('uses the D3 event and datum arguments for feature interactions', () => {
        Object.defineProperty(SVGElement.prototype, 'getBBox', {
            configurable: true,
            value: () => ({x: 0, y: 0, width: 40, height: 16})
        });

        const setActiveNode = jest.fn(),
            showOverlay = jest.fn(),
            expandFeatures = jest.fn(),
            toggleGroupType = jest.fn(),
            treeNode = new TestTreeNode(
                defaultSettings,
                false,
                false,
                setActiveNode,
                showOverlay,
                expandFeatures,
                toggleGroupType),
            feature: any = {
                ID: 'feature-id',
                name: 'Feature',
                isAbstract: false,
                isHidden: false,
                isCollapsed: false,
                getNumberOfFeaturesBelow: () => 0
            },
            node = {
                feature: () => feature
            } as FeatureNode;
        feature.node = node;
        feature.getPropertyString = (property: string) => property === 'isAbstract' || property === 'isHidden' ? 'no' : 'none';
        treeNode.treeLink = {
            collapseAnchor: () => ({x: 0, y: 0}),
            drawGroup: jest.fn()
        };

        const svg = select(document.createElementNS('http://www.w3.org/2000/svg', 'svg')),
            entered = treeNode.enter(svg.selectAll('.node').data([node]).enter()),
            target = svg.select<SVGGElement>('g.rectAndText').node()!;
        expect(entered.size()).toBe(1);

        target.dispatchEvent(new MouseEvent('click', {bubbles: true}));
        expect(setActiveNode).toHaveBeenLastCalledWith(OverlayType.featureCallout, node);

        target.dispatchEvent(new MouseEvent('click', {bubbles: true, ctrlKey: true}));
        expect(setActiveNode).toHaveBeenLastCalledWith('select', node);

        const contextMenu = new MouseEvent('contextmenu', {bubbles: true, cancelable: true});
        target.dispatchEvent(contextMenu);
        expect(contextMenu.defaultPrevented).toBe(true);
        expect(setActiveNode).toHaveBeenLastCalledWith(OverlayType.featureContextualMenu, node);

        target.dispatchEvent(new MouseEvent('dblclick', {bubbles: true}));
        expect(showOverlay).toHaveBeenCalledWith({
            overlay: OverlayType.featurePanel,
            overlayProps: {featureID: feature.ID}
        });
    });
});
