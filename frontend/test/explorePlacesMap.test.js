import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

async function renderMap(key, props) {
    const vite = await createServer({
        configFile: false,
        envDir: false,
        define: { "import.meta.env.VITE_GOOGLE_MAPS_API_KEY": JSON.stringify(key) },
        server: { middlewareMode: true, ws: false, hmr: false, watch: null },
        optimizeDeps: { noDiscovery: true },
    });
    try {
        const { default: ExplorePlacesMap } = await vite.ssrLoadModule("/src/components/trip/ExplorePlacesMap.jsx");
        return renderToStaticMarkup(createElement(ExplorePlacesMap, props));
    } finally {
        await vite.close();
    }
}

test("the active itinerary renders the destination map directly without waiting for a probe", async () => {
    const html = await renderMap("test-key", { destination: "  Greece & Türkiye  " });
    const frame = html.match(/<iframe[^>]*>/)?.[0];
    assert.ok(frame);
    const url = new URL(frame.match(/src="([^"]+)"/)[1].replaceAll("&amp;", "&"));
    assert.equal(url.origin + url.pathname, "https://www.google.com/maps/embed/v1/search");
    assert.equal(url.searchParams.get("q"), "attractions in Greece & Türkiye");
    assert.equal(url.searchParams.get("key"), "test-key");
    assert.match(frame, /loading="lazy"/);
    assert.match(frame, /referrerPolicy="strict-origin-when-cross-origin"/i);
    assert.match(html, /Reload map/);
    assert.doesNotMatch(html, /Map preview unavailable/);
});

test("a missing key preserves the external search and hidden tabs load no map", async () => {
    const html = await renderMap("", { destination: "Greece" });
    assert.doesNotMatch(html, /<iframe/);
    assert.match(html, /Map preview unavailable/);
    assert.match(html, /maps\/search\/.*query=attractions\+in\+Greece/);
    assert.doesNotMatch(await renderMap("test-key", { enabled: false }), /<iframe/);
});

test("a browser reporting offline still attempts the embedded map", async (t) => {
    t.mock.getter(globalThis, "navigator", () => ({ onLine: false }));
    const html = await renderMap("test-key", { destination: "Greece" });
    assert.match(html, /<iframe/);
    assert.doesNotMatch(html, /Map preview unavailable/);
});
