import React, {CSSProperties} from 'react';
import {OnSetSettingFunction} from '../store/types';
import withDimensions from '../helpers/withDimensions';
import {Settings} from '../store/settings';

interface Props {
    width: number,
    height: number,
    settings: Settings,
    onSetSetting: OnSetSettingFunction,
    renderPrimaryView: (style: CSSProperties) => JSX.Element,
    renderSecondaryView: () => JSX.Element,
    enableSecondaryView: () => boolean
};

const DESKTOP_SEPARATOR_SIZE = 4;

export function splitAtPointer(direction: 'horizontal' | 'vertical', clientX: number, clientY: number,
    rect: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>, separatorSize = DESKTOP_SEPARATOR_SIZE): number {
    return direction === 'horizontal'
        ? (clientX - rect.left) / (rect.width - separatorSize)
        : (clientY - rect.top) / (rect.height - separatorSize);
}

export function primaryViewSize(direction: 'horizontal' | 'vertical', splitAt: number): CSSProperties {
    const size = `calc(${splitAt * 100}% - ${splitAt * DESKTOP_SEPARATOR_SIZE}px)`;
    return direction === 'horizontal' ? {width: size} : {height: size};
}

export class SplitView extends React.Component<Props> {
    contentRef = React.createRef<HTMLDivElement>();
    handlerRef = React.createRef<HTMLDivElement>();
    listenerController = new AbortController();

    componentDidMount() {
        let isDragging = false;

        function isTouchEvent(e: MouseEvent | TouchEvent | Touch): e is TouchEvent {
            return (window as any).TouchEvent && e instanceof TouchEvent;
        }

        const dragStart = () => {
                isDragging = true;
            },
            dragMove = (e: MouseEvent | TouchEvent | Touch) => {
                if (!isDragging)
                    return false;

                if (isTouchEvent(e))
                    e = e.touches[0];

                const content = this.contentRef.current!,
                    handler = this.handlerRef.current!,
                    separatorSize = this.props.settings.views.splitDirection === 'horizontal'
                        ? handler.getBoundingClientRect().width : handler.getBoundingClientRect().height,
                    value = splitAtPointer(this.props.settings.views.splitDirection,
                        e.clientX, e.clientY, content.getBoundingClientRect(), separatorSize);
                this.props.onSetSetting!({
                    path: 'views.splitAt',
                    value: Math.min(1, Math.max(0, value))
                });

                return true;
            },
            dragEnd = () => {
                isDragging = false;
            };

        const listenerOptions = {signal: this.listenerController.signal};
        this.handlerRef.current!.addEventListener('mousedown', dragStart, listenerOptions);
        document.addEventListener('mousemove', dragMove, listenerOptions);
        document.addEventListener('mouseup', dragEnd, listenerOptions);

        this.handlerRef.current!.addEventListener('touchstart', dragStart, listenerOptions);
        document.addEventListener('touchmove', dragMove, listenerOptions);
        document.addEventListener('touchend', dragEnd, listenerOptions);

        this.handlerRef.current!.addEventListener('dblclick', () => {
            this.props.onSetSetting!({
                path: 'views.splitDirection',
                value: this.props.settings!.views.splitDirection === 'horizontal' ? 'vertical' : 'horizontal'
            });
        }, listenerOptions);
    }

    componentWillUnmount() {
        this.listenerController.abort();
    }

    moveSeparator = (event: React.KeyboardEvent<HTMLDivElement>) => {
        const horizontal = this.props.settings.views.splitDirection === 'horizontal',
            delta = event.key === (horizontal ? 'ArrowLeft' : 'ArrowUp') ? -0.05
                : event.key === (horizontal ? 'ArrowRight' : 'ArrowDown') ? 0.05 : 0;
        if (!delta)
            return;
        event.preventDefault();
        this.props.onSetSetting({
            path: 'views.splitAt',
            value: Math.min(0.9, Math.max(0.1, this.props.settings.views.splitAt + delta))
        });
    }

    render() {
        const enableSecondaryView = this.props.enableSecondaryView() &&
            this.props.settings.views.splitAt < 0.99;

        return (
            <div className={'content ' + this.props.settings!.views.splitDirection} ref={this.contentRef}>
                {this.props.renderPrimaryView(
                    enableSecondaryView
                        ? {
                            flex: '0 0 auto',
                            ...primaryViewSize(this.props.settings.views.splitDirection,
                                this.props.settings.views.splitAt)
                        }
                        : {})}
                <div className="handler" ref={this.handlerRef}
                    role="separator"
                    aria-label="Resize companion view"
                    aria-orientation={this.props.settings.views.splitDirection === 'horizontal' ? 'vertical' : 'horizontal'}
                    aria-valuemin={10}
                    aria-valuemax={90}
                    aria-valuenow={Math.round(this.props.settings.views.splitAt * 100)}
                    tabIndex={enableSecondaryView ? 0 : -1}
                    onKeyDown={this.moveSeparator}
                    style={{
                    display: enableSecondaryView ? 'block' : 'none'
                }}/>
                {enableSecondaryView && this.props.renderSecondaryView()}
            </div>
        );
    }
}

export default withDimensions<Props>(SplitView);
