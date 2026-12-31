import assert from "node:assert/strict";
import test from "node:test";
import { checkMap } from "../api/map-status.js";

test("map check sends only the site origin and reports Google errors without exposing details", async t => {
    const headers = { host: "example.org", referer: "https://example.org/trips/private" };
    const res = { setHeader() {}, end(body) { this.result = JSON.parse(body); } };
    const probe = t.mock.method(globalThis, "fetch", async (url, options) => {
        assert.equal(options.headers.Referer, "https://example.org/");
        assert.equal(new URL(url).searchParams.get("q"), "Paris");
        return new Response("Google rejection details", { status: 403 });
    });
    await checkMap({ headers }, res, "test");
    assert.deepEqual(res.result, { available: false });
    probe.mock.mockImplementation(async () => new Response("Google Maps Platform rejected your request."));
    await checkMap({ headers }, res, "test");
    assert.deepEqual(res.result, { available: false });
    probe.mock.mockImplementation(async () => new Response("map", { headers: { "Content-Type": "text/html; charset=utf-8" } }));
    await checkMap({ headers }, res, "test");
    assert.deepEqual(res.result, { available: true });
    await checkMap({ headers }, res, "");
    assert.deepEqual(res.result, { available: null });
    await checkMap({ headers: { ...headers, host: "other.org" } }, res, "test");
    assert.equal(probe.mock.callCount(), 3);
    assert.deepEqual(res.result, { available: null });
    for (const status of [429, 503]) {
        probe.mock.mockImplementation(async () => new Response(null, { status }));
        await checkMap({ headers }, res, "test");
        assert.deepEqual(res.result, { available: null });
    }
    probe.mock.mockImplementation(async () => { throw new Error("timeout"); });
    await checkMap({ headers }, res, "test");
    assert.deepEqual(res.result, { available: null });
});
