import {select} from 'd3-selection';
import {defaultSettings} from '../../../store/settings';
import {OverlayType} from '../../../types';
import {FeatureNode} from '../../../modeling/types';
import AbstractTreeNode, {isValidFeatureDropTarget} from './AbstractTreeNode';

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
            moveFeatureSubtree = jest.fn(),
            treeNode = new TestTreeNode(
                defaultSettings,
                false,
                false,
                setActiveNode,
                showOverlay,
                expandFeatures,
                toggleGroupType,
                moveFeatureSubtree,
                jest.fn()),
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

    it('accepts only different non-descendant drop targets', () => {
        const makeNode = (ID: string, parent?: FeatureNode): FeatureNode => {
            const node = {parent} as unknown as FeatureNode,
                feature: any = {
                    ID,
                    node,
                    getFeatureIDsBelow: () => ID === 'parent' ? ['parent', 'child'] : [ID]
                };
            node.feature = () => feature;
            return node;
        };
        const parent = makeNode('parent'),
            child = makeNode('child', parent),
            other = makeNode('other');

        expect(isValidFeatureDropTarget(child, parent)).toBe(false);
        expect(isValidFeatureDropTarget(parent, child)).toBe(false);
        expect(isValidFeatureDropTarget(child, child)).toBe(false);
        expect(isValidFeatureDropTarget(child, other)).toBe(true);
    });

    it('snaps a drop in the gap between features to a nearby valid feature', () => {
        const makeNode = (ID: string): FeatureNode => {
                const node = {} as FeatureNode,
                    feature: any = {ID, node, getFeatureIDsBelow: () => [ID]};
                node.feature = () => feature;
                return node;
            },
            source = makeNode('source'),
            target = makeNode('target'),
            treeNode = new TestTreeNode(
                defaultSettings, false, false, jest.fn(), jest.fn(), jest.fn(), jest.fn(),
                jest.fn(), jest.fn()),
            svg = select(document.createElementNS('http://www.w3.org/2000/svg', 'svg')),
            groups = svg.selectAll<SVGGElement, FeatureNode>('g.node')
                .data([source, target]).enter().append('g').attr('class', 'node').nodes();
        Object.defineProperty(document, 'elementsFromPoint', {configurable: true, value: () => []});
        Object.defineProperty(groups[1], 'getBoundingClientRect', {
            configurable: true,
            value: () => ({left: 50, right: 90, top: 50, bottom: 80, width: 40, height: 30})
        });

        expect(treeNode.findDropTarget(groups[0], source,
            new MouseEvent('mousemove', {clientX: 46, clientY: 65}))).toBe(groups[1]);
        expect(treeNode.findDropTarget(groups[0], source,
            new MouseEvent('mousemove', {clientX: 5, clientY: 65}))).toBe(groups[1]);
        expect(treeNode.findDropTarget(groups[0], source,
            new MouseEvent('mousemove', {clientX: -30, clientY: 65}))).toBeUndefined();
    });

    it('moves a dragged feature below its drop target', () => {
        Object.defineProperty(SVGElement.prototype, 'getBBox', {
            configurable: true,
            value: () => ({x: 0, y: 0, width: 40, height: 16})
        });
        const makeNode = (ID: string): FeatureNode => {
                const node = {parent: undefined} as unknown as FeatureNode,
                    feature: any = {
                        ID,
                        name: ID,
                        isAbstract: false,
                        isHidden: false,
                        isCollapsed: false,
                        node,
                        getNumberOfFeaturesBelow: () => 0,
                        getFeatureIDsBelow: () => [ID],
                        getPropertyString: () => 'no'
                    };
                node.feature = () => feature;
                return node;
            },
            source = makeNode('source'),
            target = makeNode('target'),
            moveFeatureSubtree = jest.fn(),
            treeNode = new TestTreeNode(
                defaultSettings, false, false, jest.fn(), jest.fn(), jest.fn(), jest.fn(),
                moveFeatureSubtree, jest.fn());
        source.parent = makeNode('source-parent');
        target.parent = makeNode('target-parent');
        treeNode.treeLink = {
            collapseAnchor: () => ({x: 0, y: 0}),
            drawGroup: jest.fn()
        };

        const svg = select(document.createElementNS('http://www.w3.org/2000/svg', 'svg'));
        svg.append('g').attr('class', 'linksInFront');
        treeNode.enter(svg.selectAll('.node').data([source, target]).enter());
        const handles = svg.selectAll<SVGGElement, FeatureNode>('g.rectAndText').nodes();
        Object.defineProperty(document, 'elementsFromPoint', {
            configurable: true,
            value: () => [handles[1]]
        });

        handles[0].dispatchEvent(new MouseEvent('mousedown', {
            bubbles: true, button: 0, clientX: 0, clientY: 0, view: window
        }));
        window.dispatchEvent(new MouseEvent('mousemove', {
            bubbles: true, buttons: 1, clientX: 20, clientY: 0, view: window
        }));
        expect(svg.selectAll('path.dropPreview').size()).toBe(1);
        expect(svg.select<SVGGElement>('g.node.dropTarget').datum()).toBe(target);
        window.dispatchEvent(new MouseEvent('mouseup', {
            bubbles: true, button: 0, clientX: 20, clientY: 0, view: window
        }));

        expect(moveFeatureSubtree).toHaveBeenCalledWith('source', 'target');
        expect(svg.selectAll('path.dropPreview').size()).toBe(0);
    });

    it('reorders a dragged feature when the drop target is a sibling', () => {
        Object.defineProperty(SVGElement.prototype, 'getBBox', {
            configurable: true,
            value: () => ({x: 0, y: 0, width: 40, height: 16})
        });
        const makeNode = (ID: string): FeatureNode => {
                const node = {} as FeatureNode,
                    feature: any = {
                        ID, name: ID, isAbstract: false, isHidden: false, isCollapsed: false,
                        node, getNumberOfFeaturesBelow: () => 0,
                        getFeatureIDsBelow: () => [ID], getPropertyString: () => 'no'
                    };
                node.feature = () => feature;
                return node;
            },
            parent = makeNode('parent'),
            source = makeNode('source'),
            target = makeNode('target'),
            reorderFeature = jest.fn(),
            treeNode = new TestTreeNode(
                defaultSettings, false, false, jest.fn(), jest.fn(), jest.fn(), jest.fn(),
                jest.fn(), reorderFeature);
        source.parent = target.parent = parent;
        parent.actualChildren = [source, target];
        treeNode.treeLink = {collapseAnchor: () => ({x: 0, y: 0}), drawGroup: jest.fn()};

        const svg = select(document.createElementNS('http://www.w3.org/2000/svg', 'svg'));
        svg.append('g').attr('class', 'linksInFront');
        treeNode.enter(svg.selectAll('.node').data([source, target]).enter());
        const handles = svg.selectAll<SVGGElement, FeatureNode>('g.rectAndText').nodes();
        Object.defineProperty(document, 'elementsFromPoint', {
            configurable: true,
            value: () => [handles[1]]
        });

        handles[0].dispatchEvent(new MouseEvent('mousedown', {
            bubbles: true, button: 0, clientX: 0, clientY: 0, view: window
        }));
        window.dispatchEvent(new MouseEvent('mousemove', {
            bubbles: true, buttons: 1, clientX: 20, clientY: 20, view: window
        }));
        expect(svg.select<SVGGElement>('g.node.reorderDropTarget').datum()).toBe(target);
        window.dispatchEvent(new MouseEvent('mouseup', {
            bubbles: true, button: 0, clientX: 20, clientY: 20, view: window
        }));

        expect(reorderFeature).toHaveBeenCalledWith('source', undefined);
        expect(svg.selectAll('path.dropPreview').size()).toBe(0);
    });

    it('finishes and cleans up through pointer capture when D3 misses mouseup', () => {
        Object.defineProperty(SVGElement.prototype, 'getBBox', {
            configurable: true,
            value: () => ({x: 0, y: 0, width: 40, height: 16})
        });
        const makeNode = (ID: string): FeatureNode => {
                const node = {} as FeatureNode,
                    feature: any = {
                        ID, name: ID, isAbstract: false, isHidden: false, isCollapsed: false,
                        node, getNumberOfFeaturesBelow: () => 0,
                        getFeatureIDsBelow: () => [ID], getPropertyString: () => 'no'
                    };
                node.feature = () => feature;
                return node;
            },
            source = makeNode('source'),
            target = makeNode('target'),
            moveFeatureSubtree = jest.fn(),
            treeNode = new TestTreeNode(
                defaultSettings, false, false, jest.fn(), jest.fn(), jest.fn(), jest.fn(),
                moveFeatureSubtree, jest.fn());
        source.parent = makeNode('source-parent');
        target.parent = makeNode('target-parent');
        treeNode.treeLink = {collapseAnchor: () => ({x: 0, y: 0}), drawGroup: jest.fn()};

        const svg = select(document.createElementNS('http://www.w3.org/2000/svg', 'svg'));
        svg.append('g').attr('class', 'linksInFront');
        treeNode.enter(svg.selectAll('.node').data([source, target]).enter());
        const handles = svg.selectAll<SVGGElement, FeatureNode>('g.rectAndText').nodes();
        Object.defineProperty(document, 'elementsFromPoint', {
            configurable: true,
            value: (x: number) => x >= 100 ? [handles[1]] : []
        });
        Object.defineProperty(handles[1].parentElement, 'getBoundingClientRect', {
            configurable: true,
            value: () => ({left: 200, right: 240, top: 0, bottom: 16, width: 40, height: 16})
        });

        handles[0].dispatchEvent(new MouseEvent('mousedown', {
            bubbles: true, button: 0, clientX: 0, clientY: 0, view: window
        }));
        window.dispatchEvent(new MouseEvent('mousemove', {
            bubbles: true, buttons: 1, clientX: 20, clientY: 0, view: window
        }));
        expect(svg.selectAll('g.node.dropTarget').size()).toBe(0);
        handles[0].dispatchEvent(new MouseEvent('pointerup', {
            bubbles: true, button: 0, clientX: 100, clientY: 0, view: window
        }));

        expect(moveFeatureSubtree).toHaveBeenCalledWith('source', 'target');
        expect(handles[0].getAttribute('transform')).toBeNull();
        expect(svg.selectAll('g.node.dragging').size()).toBe(0);
    });
});
