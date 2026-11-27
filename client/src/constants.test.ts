import {webSocketUrl} from './constants';

describe('webSocketUrl', () => {
    it('uses an unencrypted socket for an HTTP page', () => {
        expect(webSocketUrl('site', 'example.test:8080', 'http:'))
            .toBe('ws://example.test:8080/websocket/site');
    });

    it('uses a secure socket for an HTTPS page', () => {
        expect(webSocketUrl('site', 'varied.example.test', 'https:'))
            .toBe('wss://varied.example.test/websocket/site');
    });
});
