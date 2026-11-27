/**
 * The application uses web sockets to communicate with the server.
 */

import constants from '../constants';
import {Message, MessageType} from '../types';
import logger from '../helpers/logger';
import {wait} from '../helpers/wait';
import {State} from '../store/types';
import Sockette from './Sockette';
import {Persistor} from 'redux-persist';
import {getCurrentFeatureModel} from '../store/selectors';

type HandleMessageFunction = (data: Message) => void;

let handleMessage: HandleMessageFunction;
const tag = 'socket';

// this is _not_ good code, but it gets the job done >_<
function getSimulateDelay() {
    const state: State | undefined =
        (window as any).app && (window as any).app.store && (window as any).app.store.getState();
    if (!state)
        logger.warn(() => 'store not accessible, can not simulate message delay');
    return state ? state.settings.developer.simulateDelay : 0;
}

function getSiteID() {
    const state: State | undefined =
        (window as any).app && (window as any).app.store && (window as any).app.store.getState();
    if (!state)
        logger.warn(() => 'store not accessible, can not obtain site ID');
    return state && state.myself ? state.myself.siteID : 'initialize';
}

export function currentWebSocketUrl(): string {
    return constants.server.webSocket(getSiteID());
}

export function isSimulateOffline() {
    const state: State | undefined =
        (window as any).app && (window as any).app.store && (window as any).app.store.getState();
    if (!state)
        logger.warn(() => 'store not accessible, can not simulate offline site');
    return state ? state.settings.developer.simulateOffline : 0;
}

export function isManualSync() {
    const state: State | undefined =
        (window as any).app && (window as any).app.store && (window as any).app.store.getState();
    if (!state)
        logger.warn(() => 'store not accessible, can not synchronize manually');
    return state ? getCurrentFeatureModel(state) && state.settings.featureDiagram.manualSync : false;
}

const getWebSocket = ((): () => Promise<Sockette> => {
    let promise: Promise<Sockette> | undefined;

    function connect(): Promise<Sockette> {
        return promise = new Promise((resolve, reject) => {
            const url = currentWebSocketUrl();
            logger.logTagged({tag}, () => `connecting to ${url}`);

            if (isSimulateOffline()) {
                reject('simulating offline, abort connect');
                return;
            }

            const sockette = new Sockette(url, {
                onopen() {
                    logger.logTagged({tag}, () => `open`);
                    resolve(sockette);
                },

                onclose(e) {
                    logger.warnTagged({tag}, () => `closed with code ${e.code} and reason ${e.reason}`);
                    // Sockette reconnects abnormal closes itself. Keep returning the
                    // same wrapper while it reconnects so callers do not open a
                    // competing socket. Normal closes do not reconnect.
                    if (e.code === 1000 || e.code === 1005)
                        promise = undefined;
                    // TODO: notify user that WebSocket was closed
                },

                onerror(e: any) {
                    logger.warnTagged({tag}, () => e);
                    // TODO: notify user of error
                    reject(e);
                },

                onreconnect() {
                    // TODO: notify user of reconnect
                    const reconnectUrl = currentWebSocketUrl();
                    logger.logTagged({tag}, () => `reconnect to ${reconnectUrl}`);
                    return reconnectUrl;
                },

                onmessage(message) {
                    wait(getSimulateDelay()).then(() => {
                        const data: Message = JSON.parse(message.data);
                        logger.logTagged({tag: 'receive'}, () => data);
                        // TODO: when we have better error handling, revise this
                        if (data.type === MessageType.ERROR && data.error.indexOf('not registered') !== -1) {
                            logger.warn(() => `can not register with site ID ${getSiteID()}, will try to obtain new site ID`);
                            // TODO: this is a duplicate (see CommandPalette)
                            const persistor: Persistor | undefined =
                                (window as any).app && (window as any).app.persistor;
                            if (!persistor)
                                logger.warn(() => 'can not obtain persistor');
                            else {
                                persistor.pause();
                                persistor.purge();
                                window.location.reload();
                            }
                        } else if (handleMessage)
                            handleMessage(data);
                    });
                }
            });
        });
    }

    return () => promise || connect();
})();

export async function openWebSocket(_handleMessage?: HandleMessageFunction): Promise<void> {
    if (typeof _handleMessage === 'function')
        handleMessage = _handleMessage;
    await getWebSocket();
    // return nothing to not expose WebSocket object
}

export async function sendMessage(message: Message): Promise<void> {
    const webSocket = await getWebSocket();
    logger.logTagged({tag: 'send'}, () => message);
    await wait(getSimulateDelay());
    webSocket.send(JSON.stringify(message));
}
