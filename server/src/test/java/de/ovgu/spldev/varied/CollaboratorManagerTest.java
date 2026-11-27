package de.ovgu.spldev.varied;

import de.ovgu.spldev.varied.messaging.Message;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertTrue;

class CollaboratorManagerTest {
    private static class StubWebSocket extends WebSocket {
        @Override
        void send(Message.IEncodable message) {
            // Registration messages do not need a Jakarta WebSocket session here.
        }
    }

    private final CollaboratorManager manager = CollaboratorManager.getInstance();

    @AfterEach
    void resetManager() {
        manager.resetInstance();
    }

    @Test
    void closingSupersededSocketDoesNotDisconnectReplacement() {
        WebSocket first = new StubWebSocket();
        UUID siteID = manager.register(first, null);
        WebSocket replacement = new StubWebSocket();
        manager.register(replacement, siteID);

        manager.unregister(siteID, first);

        assertTrue(manager.isConnectedWith(siteID, replacement));
    }
}
