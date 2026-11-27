package de.ovgu.spldev.varied;

import org.eclipse.jetty.ee11.servlet.DefaultServlet;
import org.eclipse.jetty.ee11.servlet.FilterHolder;
import org.eclipse.jetty.ee11.servlet.ServletContextHandler;
import org.eclipse.jetty.ee11.servlet.ServletHolder;
import org.eclipse.jetty.ee11.websocket.jakarta.server.config.JakartaWebSocketServletContainerInitializer;
import org.eclipse.jetty.server.Server;
import org.eclipse.jetty.util.resource.ResourceFactory;
import de.ovgu.spldev.varied.kernel.Kernel;

import java.awt.Desktop;
import java.net.URI;
import java.net.URL;
import java.util.EnumSet;

import jakarta.servlet.DispatcherType;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/** Standalone HTTP and WebSocket entry point. */
public final class Main {
    private Main() {
    }

    public static void main(String[] args) throws Exception {
        Arguments arguments = Arguments.parse(args);
        Kernel.warmUp();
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
        context.addFilter(new FilterHolder((request, response, chain) -> {
            String cacheControl = cacheControlFor(((HttpServletRequest) request).getRequestURI());
            if (cacheControl != null)
                ((HttpServletResponse) response).setHeader("Cache-Control", cacheControl);
            chain.doFilter(request, response);
        }), "/*", EnumSet.of(DispatcherType.REQUEST));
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

    static String cacheControlFor(String requestUri) {
        if ("/".equals(requestUri) || requestUri.endsWith("/index.html"))
            return "no-cache, no-store, must-revalidate";
        if (requestUri.matches(".*/static/(?:js|css)/.+\\.[a-f0-9]{8}\\..+"))
            return "public, max-age=31536000, immutable";
        return null;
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
