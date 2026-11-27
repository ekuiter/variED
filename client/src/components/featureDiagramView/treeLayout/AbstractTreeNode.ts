/**
 * Nodes for the abstract tree layout.
 */

import {Settings} from '../../../store/settings';
import measureTextWidth from '../../../helpers/measureTextWidth';
import {addStyle, appendCross, attrs, drawCircle, translateTransform, StyleDescriptor, Style} from '../../../helpers/svg';
import styles from './styles';
import {isCommand} from '../../../helpers/withKeys';
import {OverlayType, Rect, D3Selection, Point} from '../../../types';
import {OnShowOverlayFunction, OnExpandFeaturesFunction, OnToggleFeatureGroupTypeFunction} from '../../../store/types';
import {FeatureNode} from '../../../modeling/types';
import {drag as d3Drag, D3DragEvent} from 'd3-drag';
import {select as d3Select} from 'd3-selection';

interface AbstractTreeLink {
    collapseAnchor(_node: FeatureNode): Partial<Point>;
    drawGroup(arcSegment: D3Selection, arcSlice: D3Selection, arcClick: D3Selection): void;
}

function widenBbox({x, y, width, height}: Rect, paddingX: number, paddingY: number): Rect {
    return {x: x - paddingX, y: y - paddingY, width: width + 2 * paddingX, height: height + 2 * paddingY};
}

function makeRect(settings: Settings, textBbox: Rect): Rect {
    const nodeSettings = settings.featureDiagram.treeLayout.node;
    return widenBbox(
        textBbox,
        nodeSettings.paddingX + nodeSettings.strokeWidth,
        nodeSettings.paddingY + nodeSettings.strokeWidth);
}

function addFontStyle(selection: D3Selection, settings: Settings, scale = 1): void {
    selection.call(attrs, {
        'font-family': settings.featureDiagram.font.family,
        'font-size': settings.featureDiagram.font.size * scale
    });
}

function eventPoint(sourceEvent: MouseEvent | TouchEvent | PointerEvent): {clientX: number, clientY: number} {
    const changedTouches = (sourceEvent as TouchEvent).changedTouches;
    return changedTouches && changedTouches.length ? changedTouches[0] : sourceEvent as MouseEvent;
}

function featureBox(node: SVGGElement): SVGGraphicsElement {
    return node.querySelector<SVGGraphicsElement>('g.rectAndText rect') || node;
}

function featureClientRect(node: SVGGElement): ClientRect | DOMRect {
    return featureBox(node).getBoundingClientRect();
}

export type FeatureDropEdge = 'before' | 'after' | 'child';

interface FeatureClientRect {
    left: number;
    right: number;
    top: number;
    bottom: number;
    width: number;
    height: number;
}

function distanceToSegment(point: Point, start: Point, end: Point): number {
    const dx = end.x - start.x,
        dy = end.y - start.y,
        lengthSquared = dx * dx + dy * dy,
        t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1,
            ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared)),
        x = start.x + t * dx,
        y = start.y + t * dy;
    return Math.hypot(point.x - x, point.y - y);
}

export function getFeatureDropEdge(rect: FeatureClientRect, point: Point,
    siblingsAreHorizontal: boolean): FeatureDropEdge {
    const inside = point.x >= rect.left && point.x <= rect.right &&
        point.y >= rect.top && point.y <= rect.bottom;
    if (siblingsAreHorizontal) {
        const siblingEdgeSize = Math.min(rect.width / 2, Math.max(12, rect.width * 0.3)),
            childEdgeSize = Math.min(rect.height / 2, Math.max(6, rect.height * 0.3));
        if (inside) {
            if (point.y >= rect.bottom - childEdgeSize)
                return 'child';
            if (point.x <= rect.left + siblingEdgeSize)
                return 'before';
            if (point.x >= rect.right - siblingEdgeSize)
                return 'after';
            return 'child';
        }
        const distances: Array<[FeatureDropEdge, number]> = [
            ['before', distanceToSegment(point, {x: rect.left, y: rect.top}, {x: rect.left, y: rect.bottom})],
            ['after', distanceToSegment(point, {x: rect.right, y: rect.top}, {x: rect.right, y: rect.bottom})],
            ['child', distanceToSegment(point, {x: rect.left, y: rect.bottom}, {x: rect.right, y: rect.bottom})]
        ];
        return distances.sort((a, b) => a[1] - b[1])[0][0];
    }

    const siblingEdgeSize = Math.min(rect.height / 2, Math.max(12, rect.height * 0.3)),
        childEdgeSize = Math.min(rect.width / 2, Math.max(6, rect.width * 0.3));
    if (inside) {
        if (point.x >= rect.right - childEdgeSize)
            return 'child';
        if (point.y <= rect.top + siblingEdgeSize)
            return 'before';
        if (point.y >= rect.bottom - siblingEdgeSize)
            return 'after';
        return 'child';
    }
    const distances: Array<[FeatureDropEdge, number]> = [
        ['before', distanceToSegment(point, {x: rect.left, y: rect.top}, {x: rect.right, y: rect.top})],
        ['after', distanceToSegment(point, {x: rect.left, y: rect.bottom}, {x: rect.right, y: rect.bottom})],
        ['child', distanceToSegment(point, {x: rect.right, y: rect.top}, {x: rect.right, y: rect.bottom})]
    ];
    return distances.sort((a, b) => a[1] - b[1])[0][0];
}

export function isValidFeatureDropTarget(dragged: FeatureNode, target: FeatureNode): boolean {
    const draggedID = dragged.feature().ID;
    for (let node: FeatureNode | null = target; node; node = node.parent)
        if (node.feature().ID === draggedID)
            return false;
    return true;
}

export function getFeatureReorderDestination(siblings: FeatureNode[], dragged: FeatureNode,
    target: FeatureNode, dropAfter: boolean): {changed: boolean, beforeFeatureID?: string} {
    const originalIDs = siblings.map(node => node.feature().ID),
        draggedID = dragged.feature().ID,
        targetID = target.feature().ID,
        remainingIDs = originalIDs.filter(ID => ID !== draggedID),
        targetIndex = remainingIDs.indexOf(targetID);
    if (targetIndex < 0)
        return {changed: false};
    const insertionIndex = targetIndex + (dropAfter ? 1 : 0),
        finalIDs = remainingIDs.slice();
    finalIDs.splice(insertionIndex, 0, draggedID);
    return {
        changed: finalIDs.some((ID, index) => ID !== originalIDs[index]),
        beforeFeatureID: remainingIDs[insertionIndex]
    };
}

function makeText(settings: Settings, selection: D3Selection, isGettingRectInfo: boolean, textStyle: StyleDescriptor): Rect | Rect[] | undefined {
    if (isGettingRectInfo) {
        let rectInfo = undefined;
        selection.append('text')
            .call(addFontStyle, settings)
            .text('some text used to determine rect y and height')
            .each(function(this: SVGGraphicsElement) {
                rectInfo = makeRect(settings, this.getBBox());
            }).remove();
        return rectInfo;
    } else {
        const bboxes: Rect[] = [];
        selection.append('text')
            .call(addFontStyle, settings)
            .text((d: FeatureNode) => d.feature().name)
            .call(addStyle, textStyle, styles.node.hidden(settings))
            .each(function(this: SVGGraphicsElement) {
                bboxes.push(this.getBBox());
            });
        return bboxes;
    }
}

export default class {
    rectInfo: Rect;
    treeLink: AbstractTreeLink;
    getWidestTextOnLayer: (node: FeatureNode) => number;
    dropTarget?: SVGGElement;
    dragOffsets = new WeakMap<SVGGElement, Point>();
    draggedNode?: FeatureNode;
    draggedElement?: SVGGElement;
    dragActive = false;
    previewPath?: D3Selection;
    dropEdge?: FeatureDropEdge;
    dropAfter?: boolean;
    reorderDrop = false;

    constructor(public settings: Settings, public isSelectMultipleFeatures: boolean, public debug: boolean,
        public setActiveNode: (overlay: OverlayType | 'select', activeNode: FeatureNode) => void,
        public onShowOverlay: OnShowOverlayFunction, public onExpandFeatures: OnExpandFeaturesFunction,
        public onToggleFeatureGroupType: OnToggleFeatureGroupTypeFunction,
        public onMoveFeatureSubtree: (featureID: string, featureParentID: string,
            beforeFeatureID?: string, atSiblingPosition?: boolean) => void,
        public onReorderFeature: (featureID: string, beforeFeatureID?: string) => void,
        public onDragStart: () => void = () => {}) {}

    x(_node: FeatureNode): number {
        throw new Error('abstract method not implemented');
    }

    y(_node: FeatureNode): number {
        throw new Error('abstract method not implemented');
    }

    getTextStyle(): StyleDescriptor {
        throw new Error('abstract method not implemented');
    }

    siblingsAreHorizontal(): boolean {
        throw new Error('abstract method not implemented');
    }

    createSvgHook(g: D3Selection): void {
        this.rectInfo = makeText(this.settings, g, true, this.getTextStyle()) as Rect;
    }

    enter(node: D3Selection): D3Selection {
        const treeNode = this;
        const nodeEnter = node.append('g')
                .attr('class', 'node')
                .attr('data-feature-id', (d: FeatureNode) => d.feature().ID)
                .call(translateTransform, (d: FeatureNode) => this.x(d), (d: FeatureNode) => this.y(d))
                .attr('opacity', 0),
            rectAndText = nodeEnter.append('g')
                .attr('class', 'rectAndText')
                .on('click', (event: MouseEvent, d: FeatureNode) =>
                    this.setActiveNode(isCommand(event) ? 'select' : OverlayType.featureCallout, d))
                .on('contextmenu', (event: MouseEvent, d: FeatureNode) => {
                    event.preventDefault();
                    this.setActiveNode(isCommand(event) ? 'select' : OverlayType.featureContextualMenu, d);
                })
                .on('dblclick', (_event: MouseEvent, d: FeatureNode) => {
                    if (!this.isSelectMultipleFeatures)
                        this.onShowOverlay({overlay: OverlayType.featurePanel, overlayProps: {featureID: d.feature().ID}});
                })
                .on('pointerdown.dragCapture', function(event: PointerEvent) {
                    if (event.button === 0 && this.setPointerCapture)
                        try {
                            this.setPointerCapture(event.pointerId);
                        } catch (_) {
                            // Some SVG implementations expose but do not support pointer capture.
                        }
                })
                .on('pointerup.dragCapture', function(event: PointerEvent) {
                    // Pointer capture gives us a reliable finalizer even when D3 misses mouseup
                    // after the pointer leaves the SVG or crosses another overlay. Defer it so
                    // D3's normal mouseup finalizer wins instead of being preempted by pointerup.
                    window.setTimeout(() => treeNode.finishDrag(this, event), 0);
                })
                .on('pointercancel.dragCapture', function(event: PointerEvent) {
                    treeNode.finishDrag(this, event, false);
                })
                .call(d3Drag<SVGGElement, FeatureNode>()
                    .clickDistance(5)
                    .on('start', function(event: D3DragEvent<SVGGElement, FeatureNode, FeatureNode>) {
                        event.sourceEvent.stopPropagation();
                        const draggedNode = this.parentElement as unknown as SVGGElement;
                        treeNode.dragOffsets.set(this, {x: 0, y: 0});
                        treeNode.draggedNode = event.subject;
                        treeNode.draggedElement = draggedNode;
                        treeNode.dragActive = false;
                    })
                    .on('drag', function(event: D3DragEvent<SVGGElement, FeatureNode, FeatureNode>, dragged: FeatureNode) {
                        const offset = treeNode.dragOffsets.get(this)!;
                        offset.x += event.dx;
                        offset.y += event.dy;
                        if (!treeNode.dragActive) {
                            if (Math.hypot(offset.x, offset.y) < 5)
                                return;
                            treeNode.dragActive = true;
                            treeNode.onDragStart();
                            d3Select(this.parentElement as unknown as SVGGElement).classed('dragging', true);
                            treeNode.markInvalidDropTargets(dragged);
                        }
                        d3Select(this).attr('transform', `translate(${offset.x}, ${offset.y})`);
                        treeNode.setDropTarget(treeNode.findDropTarget(
                            this.parentElement as unknown as SVGGElement, dragged, event.sourceEvent),
                            dragged, event.sourceEvent);
                        treeNode.updateDropPreview(event.sourceEvent);
                    })
                    .on('end', function(event: D3DragEvent<SVGGElement, FeatureNode, FeatureNode>) {
                        treeNode.finishDrag(this, event.sourceEvent);
                    }) as any);

        let bboxes = makeText(this.settings, rectAndText, false, this.getTextStyle()) as Rect[];

        let i = 0;
        rectAndText.insert('rect', 'text')
            .call(attrs, () => makeRect(this.settings, bboxes[i++]))
            .call(addStyle, styles.node.abstract(this.settings));

        const arcSegment = nodeEnter.insert('path', 'g.rectAndText')
                .attr('class', 'arcSegment')
                .call(addStyle, styles.node.arcSegment(this.settings)),
            arcSlice = nodeEnter.insert('path', 'g.rectAndText')
                .attr('class', 'arcSlice')
                .call(addStyle, styles.node.arcSlice(this.settings)),
            arcClick = nodeEnter.append('path')
                .attr('class', 'arcClick')
                .call(addStyle, styles.node.arcClick(this.settings))
                .on('dblclick', (_event: MouseEvent, d: FeatureNode) =>
                    this.onToggleFeatureGroupType({feature: d.feature()}));
        this.treeLink.drawGroup(arcSegment, arcSlice, arcClick);

        const expandFeature = (_event: MouseEvent, d: FeatureNode) =>
            d.feature().isCollapsed && this.onExpandFeatures({featureIDs: [d.feature().ID]});
        i = 0;
        bboxes = [];
        nodeEnter.insert('text', 'path.arcClick')
            .call(addFontStyle, this.settings)
            .attr('fill', this.settings.featureDiagram.treeLayout.node.visibleFill)
            .attr('class', 'collapse')
            .attr('text-anchor', 'middle')
            .call(attrs, (d: FeatureNode) => this.treeLink.collapseAnchor(d) as Style)
            .call(addStyle, styles.node.collapseText(this.settings))
            .text((d: FeatureNode) => d.feature().getNumberOfFeaturesBelow())
            .attr('opacity', 0)
            .each(function(this: SVGGraphicsElement) {
                bboxes.push(this.getBBox());
            })
            .on('dblclick', expandFeature);

        nodeEnter.insert('circle', 'text.collapse');
        nodeEnter.call(drawCircle, 'circle', {
            center: () => {
                const bbox = bboxes[i++];
                return {x: bbox.x + bbox.width / 2, y: bbox.y + bbox.height / 2};
            },
            style: styles.node.collapseCircle(this.settings),
            radius: 0,
            fn: (circle: D3Selection) => circle.on('dblclick', expandFeature)
        });

        if (this.debug) {
            appendCross(nodeEnter);
            const addDebugText = (text: (d: FeatureNode) => string, y: number) => {
                nodeEnter.append('text')
                    .call(addFontStyle, this.settings, 0.3)
                    .text(text)
                    .call(addStyle, this.getTextStyle())
                    .attr('opacity', 0.5)
                    .attr('y', y);
            };
            addDebugText(d => d.feature().ID.substr(0, 19), 6);
            addDebugText(d => d.feature().ID.substr(19), 11);
        }

        return nodeEnter;
    }

    findDropTarget(draggedElement: SVGGElement, dragged: FeatureNode,
        sourceEvent: MouseEvent | TouchEvent | PointerEvent):
        SVGGElement | undefined {
        const point = eventPoint(sourceEvent),
            elements = document.elementsFromPoint ? document.elementsFromPoint(point.clientX, point.clientY) : [],
            directTargets = elements
                .map(element => element.closest('g.node') as SVGGElement | null)
                .filter((element, index, all): element is SVGGElement =>
                    !!element && element !== draggedElement && all.indexOf(element) === index);
        if (directTargets.length) {
            const directTarget = directTargets[0],
                target = d3Select(directTarget).datum() as FeatureNode | undefined;
            // Hovering an invalid node is intentional. Do not let nearest-node snapping
            // jump the preview to a different feature behind or beside it.
            return target && isValidFeatureDropTarget(dragged, target) ? directTarget : undefined;
        }

        // SVG hit testing can miss a node by a pixel at different zoom levels. Snap to a
        // nearby valid feature so dropping does not require exact rectangle placement.
        // Sibling gaps can be wider than a feature box, especially after zooming.
        // Keep the insertion zone large enough to support dropping naturally between
        // siblings instead of requiring the pointer to land on another feature.
        const snapDistance = 72,
            candidates = Array.from(draggedElement.ownerSVGElement?.querySelectorAll<SVGGElement>('g.node') || [])
                .filter(element => element !== draggedElement &&
                    isValidFeatureDropTarget(dragged, d3Select(element).datum() as FeatureNode))
                .map(element => {
                    const rect = featureClientRect(element),
                        dx = Math.max(rect.left - point.clientX, 0, point.clientX - rect.right),
                        dy = Math.max(rect.top - point.clientY, 0, point.clientY - rect.bottom);
                    return {element, distance: Math.hypot(dx, dy)};
                })
                .filter(candidate => candidate.distance <= snapDistance)
                .sort((a, b) => a.distance - b.distance);
        return candidates[0]?.element;
    }

    setDropTarget(target?: SVGGElement, dragged?: FeatureNode,
        sourceEvent?: MouseEvent | TouchEvent | PointerEvent): void {
        if (this.dropTarget)
            d3Select(this.dropTarget).classed('dropTarget reorderDropTarget', false);
        this.dropTarget = target;
        const targetNode = target && d3Select(target).datum() as FeatureNode;
        this.reorderDrop = false;
        this.dropEdge = undefined;
        this.dropAfter = undefined;
        if (target && targetNode && dragged && sourceEvent) {
            const point = eventPoint(sourceEvent),
                rect = featureClientRect(target),
                dropEdge = targetNode.parent
                    ? getFeatureDropEdge(rect,
                        {x: point.clientX, y: point.clientY}, this.siblingsAreHorizontal())
                    : 'child';
            this.dropEdge = dropEdge;
            this.reorderDrop = !!targetNode.parent && dropEdge !== 'child';
            if (this.reorderDrop)
                this.dropAfter = dropEdge === 'after';
            d3Select(target).classed(this.reorderDrop ? 'reorderDropTarget' : 'dropTarget', true);
        }
    }

    finishDrag(handle: SVGGElement, sourceEvent: MouseEvent | TouchEvent | PointerEvent, commit = true): void {
        const dragged = this.draggedNode,
            draggedElement = this.draggedElement;
        if (!dragged || !draggedElement)
            return;

        if (!this.dragActive) {
            if ((handle as any).hasPointerCapture &&
                (handle as any).hasPointerCapture((sourceEvent as PointerEvent).pointerId))
                (handle as any).releasePointerCapture((sourceEvent as PointerEvent).pointerId);
            this.draggedNode = undefined;
            this.draggedElement = undefined;
            return;
        }

        let targetElement: SVGGElement | undefined;
        if (commit)
            try {
                targetElement = this.findDropTarget(draggedElement, dragged, sourceEvent);
                // The currently displayed green target is authoritative when release-only SVG
                // hit testing misses. Never erase a valid preview at the moment of dropping.
                if (targetElement || !this.dropTarget)
                    this.setDropTarget(targetElement, dragged, sourceEvent);
            } catch (_) {
                // Cleanup must still happen if browser SVG hit testing returns a stale node.
                this.setDropTarget(undefined);
            }

        const target = this.dropTarget && d3Select(this.dropTarget).datum() as FeatureNode,
            reorderDrop = this.reorderDrop,
            dropAfter = this.dropAfter;
        d3Select(handle).attr('transform', null);
        d3Select(draggedElement).classed('dragging', false);
        this.markInvalidDropTargets(undefined);
        if ((handle as any).hasPointerCapture && (handle as any).hasPointerCapture((sourceEvent as PointerEvent).pointerId))
            (handle as any).releasePointerCapture((sourceEvent as PointerEvent).pointerId);
        this.setDropTarget(undefined);
        this.clearDropPreview();
        this.draggedNode = undefined;
        this.draggedElement = undefined;
        this.dragActive = false;

        if (commit && target && isValidFeatureDropTarget(dragged, target)) {
            if (reorderDrop) {
                const siblings = target.parent!.actualChildren || target.parent!.children || [],
                    destination = getFeatureReorderDestination(siblings, dragged, target, !!dropAfter),
                    alreadyInTargetGroup = siblings.some(node => node.feature().ID === dragged.feature().ID);
                if (destination.changed || !alreadyInTargetGroup)
                    this.onMoveFeatureSubtree(dragged.feature().ID, target.parent!.feature().ID,
                        destination.beforeFeatureID, true);
            }
            else
                this.onMoveFeatureSubtree(dragged.feature().ID, target.feature().ID);
        }
    }

    updateDropPreview(_sourceEvent: MouseEvent | TouchEvent | PointerEvent): void {
        if (!this.dropTarget || !this.draggedNode || !this.draggedElement) {
            this.removeDropPreview();
            return;
        }
        const ownerSvg = this.draggedElement.ownerSVGElement;
        if (!ownerSvg)
            return;
        const previewLayer = d3Select<SVGGElement, unknown>(ownerSvg).select<SVGGElement>('g.linksInFront'),
            previewNode = previewLayer.node();
        if (!previewNode)
            return;
        if (!this.previewPath)
            this.previewPath = previewLayer.append('path').attr('class', 'dropPreview');
        const toPreviewPoint = (clientX: number, clientY: number): Point => {
            const matrix = previewNode.getScreenCTM && previewNode.getScreenCTM();
            if (matrix && ownerSvg.createSVGPoint) {
                const point = ownerSvg.createSVGPoint();
                point.x = clientX;
                point.y = clientY;
                return point.matrixTransform(matrix.inverse());
            }
            return {x: clientX, y: clientY};
        };
        const rect = featureClientRect(this.dropTarget);
        if (this.siblingsAreHorizontal()) {
            if (this.dropEdge === 'before' || this.dropEdge === 'after') {
                const x = this.dropEdge === 'after' ? rect.right : rect.left,
                    start = toPreviewPoint(x, rect.top),
                    end = toPreviewPoint(x, rect.bottom);
                this.previewPath.attr('d', `M ${start.x} ${start.y} L ${end.x} ${end.y}`);
            } else {
                const start = toPreviewPoint(rect.left, rect.bottom),
                    end = toPreviewPoint(rect.right, rect.bottom);
                this.previewPath.attr('d', `M ${start.x} ${start.y} L ${end.x} ${end.y}`);
            }
        } else {
            if (this.dropEdge === 'before' || this.dropEdge === 'after') {
                const y = this.dropEdge === 'after' ? rect.bottom : rect.top,
                    start = toPreviewPoint(rect.left, y),
                    end = toPreviewPoint(rect.right, y);
                this.previewPath.attr('d', `M ${start.x} ${start.y} L ${end.x} ${end.y}`);
            } else {
                const start = toPreviewPoint(rect.right, rect.top),
                    end = toPreviewPoint(rect.right, rect.bottom);
                this.previewPath.attr('d', `M ${start.x} ${start.y} L ${end.x} ${end.y}`);
            }
        }
    }

    markInvalidDropTargets(dragged?: FeatureNode): void {
        const ownerSvg = this.draggedElement?.ownerSVGElement;
        if (!ownerSvg)
            return;
        d3Select(ownerSvg).selectAll<SVGGElement, FeatureNode>('g.node')
            .classed('invalidDropTarget', node => !!dragged &&
                node.feature().ID !== dragged.feature().ID &&
                !isValidFeatureDropTarget(dragged, node));
    }

    clearDropPreview(): void {
        this.removeDropPreview();
        this.draggedNode = undefined;
        this.draggedElement = undefined;
    }

    removeDropPreview(): void {
        if (this.previewPath)
            this.previewPath.remove();
        this.previewPath = undefined;
    }

    update(node: D3Selection): void {
        node.call(translateTransform, (d: FeatureNode) => this.x(d), (d: FeatureNode) => this.y(d))
            .attr('opacity', 1);
        node.select('g.rectAndText rect').call(addStyle, styles.node.abstract(this.settings));
        node.select('g.rectAndText text').call(addStyle, styles.node.hidden(this.settings));
        node.select('text.collapse')
            .text((d: FeatureNode) => d.feature().getNumberOfFeaturesBelow())
            .attr('cursor', (d: FeatureNode) => d.feature().isCollapsed ? 'pointer' : null)
            .attr('opacity', (d: FeatureNode) => d.feature().isCollapsed ? 1 : 0);
        node.select('circle').attr('r', (d: FeatureNode) =>
            d.feature().isCollapsed ? this.settings.featureDiagram.font.size : 0);
        this.treeLink.drawGroup(node.select('path.arcSegment'), node.select('path.arcSlice'), node.select('path.arcClick'));
    }

    exit(node: D3Selection): void {
        node.attr('opacity', 0).remove();
    }

    estimateTextWidth(node: FeatureNode): number {
        return measureTextWidth(
            this.settings.featureDiagram.font.family,
            this.settings.featureDiagram.font.size,
            node.feature().name);
    }
}
