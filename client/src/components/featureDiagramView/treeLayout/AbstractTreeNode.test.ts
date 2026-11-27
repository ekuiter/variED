import {select} from 'd3-selection';
import {defaultSettings} from '../../../store/settings';
import {OverlayType} from '../../../types';
import {FeatureNode} from '../../../modeling/types';
import AbstractTreeNode, {getFeatureDropEdge, getFeatureReorderDestination, isValidFeatureDropTarget} from './AbstractTreeNode';

class TestTreeNode extends AbstractTreeNode {
    x = (_node: FeatureNode) => 0;
    y = (_node: FeatureNode) => 0;
    getTextStyle = () => ({fill: 'black'});
    siblingsAreHorizontal = () => true;
}

describe('AbstractTreeNode', () => {
    it('uses stable left, right, and bottom targets in a vertical tree', () => {
        const rect = {left: 50, right: 90, top: 50, bottom: 80, width: 40, height: 30};
        expect(getFeatureDropEdge(rect, {x: 52, y: 55}, true)).toBe('before');
        expect(getFeatureDropEdge(rect, {x: 88, y: 55}, true)).toBe('after');
        expect(getFeatureDropEdge(rect, {x: 70, y: 79}, true)).toBe('child');
        expect(getFeatureDropEdge(rect, {x: 55, y: 84}, true)).toBe('child');
    });

    it('uses stable top, bottom, and right targets in a horizontal tree', () => {
        const rect = {left: 50, right: 90, top: 50, bottom: 80, width: 40, height: 30};
        expect(getFeatureDropEdge(rect, {x: 55, y: 52}, false)).toBe('before');
        expect(getFeatureDropEdge(rect, {x: 55, y: 78}, false)).toBe('after');
        expect(getFeatureDropEdge(rect, {x: 89, y: 65}, false)).toBe('child');
        expect(getFeatureDropEdge(rect, {x: 94, y: 55}, false)).toBe('child');
    });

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

    it('accepts a current parent but rejects self and descendant drop targets', () => {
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

        expect(isValidFeatureDropTarget(child, parent)).toBe(true);
        expect(isValidFeatureDropTarget(parent, child)).toBe(false);
        expect(isValidFeatureDropTarget(child, child)).toBe(false);
        expect(isValidFeatureDropTarget(child, other)).toBe(true);
    });

    it('keeps an after-drop on the immediately previous sibling in place', () => {
        const makeNode = (ID: string): FeatureNode => {
                const node = {} as FeatureNode,
                    feature: any = {ID, node, getFeatureIDsBelow: () => [ID]};
                node.feature = () => feature;
                return node;
            },
            previous = makeNode('previous'),
            dragged = makeNode('dragged'),
            next = makeNode('next');

        expect(getFeatureReorderDestination([previous, dragged, next], dragged, previous, true))
            .toEqual({changed: false, beforeFeatureID: 'next'});
        expect(getFeatureReorderDestination([previous, dragged, next], dragged, next, false))
            .toEqual({changed: false, beforeFeatureID: 'next'});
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

    it('does not snap away from an invalid descendant under the pointer', () => {
        const makeNode = (ID: string, descendants: string[] = [ID]): FeatureNode => {
                const node = {} as FeatureNode,
                    feature: any = {ID, node, getFeatureIDsBelow: () => descendants};
                node.feature = () => feature;
                return node;
            },
            source = makeNode('source', ['source', 'descendant']),
            descendant = makeNode('descendant'),
            valid = makeNode('valid'),
            treeNode = new TestTreeNode(
                defaultSettings, false, false, jest.fn(), jest.fn(), jest.fn(), jest.fn(),
                jest.fn(), jest.fn()),
            svg = select(document.createElementNS('http://www.w3.org/2000/svg', 'svg')),
            groups = svg.selectAll<SVGGElement, FeatureNode>('g.node')
                .data([source, descendant, valid]).enter().append('g').attr('class', 'node').nodes();
        descendant.parent = source;
        Object.defineProperty(document, 'elementsFromPoint', {
            configurable: true,
            value: () => [groups[1]]
        });
        Object.defineProperty(groups[2], 'getBoundingClientRect', {
            configurable: true,
            value: () => ({left: 0, right: 40, top: 0, bottom: 20, width: 40, height: 20})
        });

        expect(treeNode.findDropTarget(groups[0], source,
            new MouseEvent('mousemove', {clientX: 20, clientY: 10}))).toBeUndefined();
    });

    it('grays descendant targets only while their subtree is being dragged', () => {
        const makeNode = (ID: string, descendants: string[] = [ID]): FeatureNode => {
                const node = {} as FeatureNode,
                    feature: any = {ID, node, getFeatureIDsBelow: () => descendants};
                node.feature = () => feature;
                return node;
            },
            source = makeNode('source', ['source', 'descendant']),
            descendant = makeNode('descendant'),
            valid = makeNode('valid'),
            currentParent = makeNode('current-parent'),
            treeNode = new TestTreeNode(
                defaultSettings, false, false, jest.fn(), jest.fn(), jest.fn(), jest.fn(),
                jest.fn(), jest.fn()),
            svg = select(document.createElementNS('http://www.w3.org/2000/svg', 'svg')),
            groups = svg.selectAll<SVGGElement, FeatureNode>('g.node')
                .data([source, descendant, valid, currentParent]).enter().append('g').attr('class', 'node').nodes();
        source.parent = currentParent;
        descendant.parent = source;
        treeNode.draggedElement = groups[0];

        treeNode.markInvalidDropTargets(source);
        expect(groups[1].classList.contains('invalidDropTarget')).toBe(true);
        expect(groups[2].classList.contains('invalidDropTarget')).toBe(false);
        expect(groups[3].classList.contains('invalidDropTarget')).toBe(false);

        treeNode.markInvalidDropTargets(undefined);
        expect(groups[1].classList.contains('invalidDropTarget')).toBe(false);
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
        Object.defineProperty(handles[1].querySelector('rect')!, 'getBoundingClientRect', {
            configurable: true,
            value: () => ({left: 0, right: 40, top: 0, bottom: 30, width: 40, height: 30})
        });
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

    it('uses sibling box edges for reordering and keeps the previous-sibling edge stable', () => {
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
            placeFeature = jest.fn(),
            reorderFeature = jest.fn(),
            treeNode = new TestTreeNode(
                defaultSettings, false, false, jest.fn(), jest.fn(), jest.fn(), jest.fn(),
                placeFeature, reorderFeature);
        source.parent = target.parent = parent;
        parent.actualChildren = [target, source];
        treeNode.x = node => node === source ? 100 : 0;
        treeNode.treeLink = {collapseAnchor: () => ({x: 0, y: 0}), drawGroup: jest.fn()};

        const svg = select(document.createElementNS('http://www.w3.org/2000/svg', 'svg'));
        svg.append('g').attr('class', 'linksInFront');
        treeNode.enter(svg.selectAll('.node').data([source, target]).enter());
        const handles = svg.selectAll<SVGGElement, FeatureNode>('g.rectAndText').nodes();
        Object.defineProperty(handles[1].querySelector('rect')!, 'getBoundingClientRect', {
            configurable: true,
            value: () => ({left: 50, right: 90, top: 50, bottom: 80, width: 40, height: 30})
        });
        Object.defineProperty(document, 'elementsFromPoint', {
            configurable: true,
            value: () => []
        });

        handles[0].dispatchEvent(new MouseEvent('mousedown', {
            bubbles: true, button: 0, clientX: 0, clientY: 0, view: window
        }));
        window.dispatchEvent(new MouseEvent('mousemove', {
            bubbles: true, buttons: 1, clientX: 55, clientY: 65, view: window
        }));
        expect(svg.select<SVGGElement>('g.node.reorderDropTarget').datum()).toBe(target);
        expect(svg.select('path.dropPreview').attr('d')).toBe('M 50 50 L 50 80');
        window.dispatchEvent(new MouseEvent('mouseup', {
            bubbles: true, button: 0, clientX: 55, clientY: 65, view: window
        }));

        expect(placeFeature).toHaveBeenCalledWith('source', 'parent', 'target', true);
        expect(reorderFeature).not.toHaveBeenCalled();
        expect(svg.selectAll('path.dropPreview').size()).toBe(0);

        placeFeature.mockClear();
        handles[0].dispatchEvent(new MouseEvent('mousedown', {
            bubbles: true, button: 0, clientX: 100, clientY: 65, view: window
        }));
        window.dispatchEvent(new MouseEvent('mousemove', {
            bubbles: true, buttons: 1, clientX: 88, clientY: 65, view: window
        }));
        expect(svg.select<SVGGElement>('g.node.reorderDropTarget').datum()).toBe(target);
        expect(svg.select('path.dropPreview').attr('d')).toBe('M 90 50 L 90 80');
        window.dispatchEvent(new MouseEvent('mouseup', {
            bubbles: true, button: 0, clientX: 88, clientY: 65, view: window
        }));
        expect(placeFeature).not.toHaveBeenCalled();
    });

    it('moves across branches directly into a sibling edge position', () => {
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
            sourceParent = makeNode('source-parent'),
            targetParent = makeNode('target-parent'),
            source = makeNode('source'),
            target = makeNode('target'),
            after = makeNode('after'),
            moveFeatureSubtree = jest.fn(),
            treeNode = new TestTreeNode(
                defaultSettings, false, false, jest.fn(), jest.fn(), jest.fn(), jest.fn(),
                moveFeatureSubtree, jest.fn());
        source.parent = sourceParent;
        target.parent = after.parent = targetParent;
        targetParent.actualChildren = [target, after];
        treeNode.x = node => node === source ? 0 : 100;
        // The source and target may be in entirely different layers. Sibling
        // edges must still follow the tree layout, not this coordinate delta.
        treeNode.y = node => node === source ? 0 : 200;
        treeNode.treeLink = {collapseAnchor: () => ({x: 0, y: 0}), drawGroup: jest.fn()};

        const svg = select(document.createElementNS('http://www.w3.org/2000/svg', 'svg'));
        svg.append('g').attr('class', 'linksInFront');
        treeNode.enter(svg.selectAll('.node').data([source, target, after]).enter());
        const handles = svg.selectAll<SVGGElement, FeatureNode>('g.rectAndText').nodes();
        Object.defineProperty(handles[1].querySelector('rect')!, 'getBoundingClientRect', {
            configurable: true,
            value: () => ({left: 50, right: 90, top: 50, bottom: 80, width: 40, height: 30})
        });
        Object.defineProperty(document, 'elementsFromPoint', {configurable: true, value: () => [handles[1]]});

        handles[0].dispatchEvent(new MouseEvent('mousedown', {
            bubbles: true, button: 0, clientX: 0, clientY: 65, view: window
        }));
        window.dispatchEvent(new MouseEvent('mousemove', {
            bubbles: true, buttons: 1, clientX: 88, clientY: 65, view: window
        }));
        window.dispatchEvent(new MouseEvent('mouseup', {
            bubbles: true, button: 0, clientX: 88, clientY: 65, view: window
        }));

        expect(moveFeatureSubtree).toHaveBeenCalledWith('source', 'target-parent', 'after', true);
    });

    it('does not begin dragging or dismiss overlays for ordinary clicks and pointer jitter', () => {
        Object.defineProperty(SVGElement.prototype, 'getBBox', {
            configurable: true,
            value: () => ({x: 0, y: 0, width: 40, height: 16})
        });
        const node = {} as FeatureNode,
            feature: any = {
                ID: 'source', name: 'source', isAbstract: false, isHidden: false, isCollapsed: false,
                node, getNumberOfFeaturesBelow: () => 0,
                getFeatureIDsBelow: () => ['source'], getPropertyString: () => 'no'
            },
            onDragStart = jest.fn(),
            treeNode = new TestTreeNode(
                defaultSettings, false, false, jest.fn(), jest.fn(), jest.fn(), jest.fn(),
                jest.fn(), jest.fn(), onDragStart);
        node.feature = () => feature;
        treeNode.treeLink = {collapseAnchor: () => ({x: 0, y: 0}), drawGroup: jest.fn()};
        const svg = select(document.createElementNS('http://www.w3.org/2000/svg', 'svg'));
        svg.append('g').attr('class', 'linksInFront');
        treeNode.enter(svg.selectAll('.node').data([node]).enter());
        const handle = svg.select<SVGGElement>('g.rectAndText').node()!;

        handle.dispatchEvent(new MouseEvent('mousedown', {
            bubbles: true, button: 0, clientX: 0, clientY: 0, view: window
        }));
        window.dispatchEvent(new MouseEvent('mousemove', {
            bubbles: true, buttons: 1, clientX: 3, clientY: 0, view: window
        }));
        window.dispatchEvent(new MouseEvent('mouseup', {
            bubbles: true, button: 0, clientX: 3, clientY: 0, view: window
        }));

        expect(onDragStart).not.toHaveBeenCalled();
        expect(svg.selectAll('g.node.dragging').size()).toBe(0);
    });

    it('moves an entire sibling subtree below a feature when dropped on its child side', () => {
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
            moveFeatureSubtree = jest.fn(),
            reorderFeature = jest.fn(),
            treeNode = new TestTreeNode(
                defaultSettings, false, false, jest.fn(), jest.fn(), jest.fn(), jest.fn(),
                moveFeatureSubtree, reorderFeature);
        source.parent = target.parent = parent;
        parent.actualChildren = [source, target];
        treeNode.x = node => node === source ? 0 : 100;
        treeNode.treeLink = {collapseAnchor: () => ({x: 0, y: 0}), drawGroup: jest.fn()};

        const svg = select(document.createElementNS('http://www.w3.org/2000/svg', 'svg'));
        svg.append('g').attr('class', 'linksInFront');
        treeNode.enter(svg.selectAll('.node').data([source, target]).enter());
        const handles = svg.selectAll<SVGGElement, FeatureNode>('g.rectAndText').nodes();
        Object.defineProperty(handles[1].querySelector('rect')!, 'getBoundingClientRect', {
            configurable: true,
            value: () => ({left: 50, right: 90, top: 50, bottom: 80, width: 40, height: 30})
        });
        Object.defineProperty(document, 'elementsFromPoint', {
            configurable: true,
            value: () => [handles[1]]
        });

        handles[0].dispatchEvent(new MouseEvent('mousedown', {
            bubbles: true, button: 0, clientX: 0, clientY: 0, view: window
        }));
        window.dispatchEvent(new MouseEvent('mousemove', {
            bubbles: true, buttons: 1, clientX: 70, clientY: 84, view: window
        }));
        expect(svg.select<SVGGElement>('g.node.dropTarget').datum()).toBe(target);
        expect(svg.selectAll('g.node.reorderDropTarget').size()).toBe(0);
        expect(svg.select('path.dropPreview').attr('d')).toBe('M 50 80 L 90 80');
        window.dispatchEvent(new MouseEvent('mouseup', {
            bubbles: true, button: 0, clientX: 70, clientY: 84, view: window
        }));

        expect(moveFeatureSubtree).toHaveBeenCalledWith('source', 'target');
        expect(reorderFeature).not.toHaveBeenCalled();
    });

    it('allows dropping on the current parent and places the feature last', () => {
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
            sibling = makeNode('sibling'),
            moveFeatureSubtree = jest.fn(),
            reorderFeature = jest.fn(),
            treeNode = new TestTreeNode(
                defaultSettings, false, false, jest.fn(), jest.fn(), jest.fn(), jest.fn(),
                moveFeatureSubtree, reorderFeature);
        source.parent = sibling.parent = parent;
        parent.actualChildren = [source, sibling];
        treeNode.treeLink = {collapseAnchor: () => ({x: 0, y: 0}), drawGroup: jest.fn()};

        const svg = select(document.createElementNS('http://www.w3.org/2000/svg', 'svg'));
        svg.append('g').attr('class', 'linksInFront');
        treeNode.enter(svg.selectAll('.node').data([source, parent, sibling]).enter());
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
        expect(svg.select<SVGGElement>('g.node.dropTarget').datum()).toBe(parent);
        expect(svg.selectAll('g.node.invalidDropTarget').size()).toBe(0);
        window.dispatchEvent(new MouseEvent('mouseup', {
            bubbles: true, button: 0, clientX: 20, clientY: 20, view: window
        }));

        expect(moveFeatureSubtree).toHaveBeenCalledWith('source', 'parent');
        expect(reorderFeature).not.toHaveBeenCalled();
    });

    it('finishes and cleans up through pointer capture when D3 misses mouseup', async () => {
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
        Object.defineProperty(handles[1].querySelector('rect')!, 'getBoundingClientRect', {
            configurable: true,
            value: () => ({left: 80, right: 120, top: 0, bottom: 16, width: 40, height: 16})
        });

        handles[0].dispatchEvent(new MouseEvent('mousedown', {
            bubbles: true, button: 0, clientX: 0, clientY: 0, view: window
        }));
        window.dispatchEvent(new MouseEvent('mousemove', {
            bubbles: true, buttons: 1, clientX: 20, clientY: 0, view: window
        }));
        expect(svg.selectAll('g.node.dropTarget').size()).toBe(0);
        handles[0].dispatchEvent(new MouseEvent('pointerup', {
            bubbles: true, button: 0, clientX: 100, clientY: 8, view: window
        }));
        await new Promise(resolve => window.setTimeout(resolve, 0));

        expect(moveFeatureSubtree).toHaveBeenCalledWith('source', 'target');
        expect(handles[0].getAttribute('transform')).toBeNull();
        expect(svg.selectAll('g.node.dragging').size()).toBe(0);
    });
});
