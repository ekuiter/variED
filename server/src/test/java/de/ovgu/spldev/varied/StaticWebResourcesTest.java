package de.ovgu.spldev.varied;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import org.junit.jupiter.api.Test;

import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;

class StaticWebResourcesTest {
    private static final Pattern FLUENT_FONT = Pattern.compile("fabric-icons-[a-zA-Z0-9-]+\\.woff");

    @Test
    void indexIsNeverCachedWhileHashedAssetsAreImmutable() {
        assertEquals("no-cache, no-store, must-revalidate", Main.cacheControlFor("/"));
        assertEquals("no-cache, no-store, must-revalidate", Main.cacheControlFor("/index.html"));
        assertEquals("public, max-age=31536000, immutable",
                Main.cacheControlFor("/static/js/main.1ca8bdb2.js"));
        assertNull(Main.cacheControlFor("/assets/fabric-icons.woff"));
    }

    @Test
    void clientManifestAndIconFontsArePackaged() throws Exception {
        ClassLoader resources = getClass().getClassLoader();
        JsonObject manifest;
        try (InputStream input = resources.getResourceAsStream("asset-manifest.json")) {
            assertNotNull(input, "asset-manifest.json must be packaged");
            manifest = JsonParser.parseReader(new InputStreamReader(input, StandardCharsets.UTF_8)).getAsJsonObject();
        }

        JsonObject files = manifest.getAsJsonObject("files");
        files.entrySet().forEach(entry -> assertNotNull(
                resources.getResource(stripLeadingSlash(entry.getValue().getAsString())),
                () -> "manifest resource is missing: " + entry.getValue().getAsString()));

        String mainScript = stripLeadingSlash(files.get("main.js").getAsString());
        String script;
        try (InputStream input = resources.getResourceAsStream(mainScript)) {
            assertNotNull(input, "main JavaScript bundle must be packaged");
            script = new String(input.readAllBytes(), StandardCharsets.UTF_8);
        }

        Set<String> fonts = new HashSet<>();
        Matcher matcher = FLUENT_FONT.matcher(script);
        while (matcher.find()) {
            fonts.add(matcher.group());
        }
        assertFalse(fonts.isEmpty(), "main bundle must declare Fluent icon fonts");
        fonts.forEach(font -> assertNotNull(resources.getResource("assets/" + font),
                () -> "Fluent icon font is missing: " + font));
    }

    @Test
    void clojureKernelIsAheadOfTimeCompiled() {
        assertNotNull(getClass().getClassLoader().getResource("kernel/api__init.class"),
                "server distribution must not compile the kernel on first model join");
        assertNotNull(getClass().getClassLoader().getResource("kernel/api/locking_server__init.class"),
                "server distribution must contain the lightweight locking facade");
    }

    private static String stripLeadingSlash(String path) {
        return path.startsWith("/") ? path.substring(1) : path;
    }
}
