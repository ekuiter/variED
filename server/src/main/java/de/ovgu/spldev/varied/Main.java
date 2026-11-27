package de.ovgu.spldev.varied;

import org.eclipse.jetty.ee11.servlet.DefaultServlet;
import org.eclipse.jetty.ee11.servlet.ServletContextHandler;
import org.eclipse.jetty.ee11.servlet.ServletHolder;
import org.eclipse.jetty.ee11.websocket.jakarta.server.config.JakartaWebSocketServletContainerInitializer;
import org.eclipse.jetty.server.Server;
import org.eclipse.jetty.util.resource.ResourceFactory;

import java.awt.Desktop;
import java.net.URI;
import java.net.URL;

/** Standalone HTTP and WebSocket entry point. */
public final class Main {
    private Main() {
    }

    public static void main(String[] args) throws Exception {
        Arguments arguments = Arguments.parse(args);
        Server server = new Server(arguments.port);
        ServletContextHandler context = new ServletContextHandler("/");

        URL index = Main.class.getClassLoader().getResource("index.html");
        if (index == null) {
            throw new IllegalStateException("Client resources are missing; run :client:build first");
        }
        URI indexUri = index.toURI();
        URI resourceBase = "jar".equals(indexUri.getScheme())
                ? URI.create(indexUri.toString().substring(0, indexUri.toString().indexOf("!/") + 2))
                : indexUri.resolve(".");
        context.setBaseResource(ResourceFactory.of(context).newResource(resourceBase));
        context.addServlet(new ServletHolder("default", DefaultServlet.class), "/");

        JakartaWebSocketServletContainerInitializer.configure(context, (servletContext, container) -> {
            container.setDefaultMaxSessionIdleTimeout(0);
            container.addEndpoint(WebSocket.class);
        });

        server.setHandler(context);
        server.start();
        if (arguments.browse && Desktop.isDesktopSupported()) {
            Desktop.getDesktop().browse(new URI("http://localhost:" + arguments.port));
        }
        server.join();
    }

    private record Arguments(int port, boolean browse) {
        private static Arguments parse(String[] args) {
            int port = Integer.parseInt(System.getenv().getOrDefault("PORT", "8080"));
            boolean browse = true;
            for (int i = 0; i < args.length; i++) {
                if ("--no-browse".equals(args[i])) {
                    browse = false;
                } else if ("--port".equals(args[i]) && i + 1 < args.length) {
                    port = Integer.parseInt(args[++i]);
                } else if (args[i].matches("\\d+")) {
                    port = Integer.parseInt(args[i]);
                } else {
                    throw new IllegalArgumentException("Unknown argument: " + args[i]);
                }
            }
            return new Arguments(port, browse);
        }
    }
}
