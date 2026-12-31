import { env } from "node:process";
import test from "node:test";
import assert from "node:assert/strict";
import ready from "../api/ready.js";

test("readiness checks use a fixed anonymous GET and reject loading pages", async t => {
    const original = env.VITE_API_URL;
    t.after(() => {
        if (original === undefined) delete env.VITE_API_URL;
        else env.VITE_API_URL = original;
    });
    env.VITE_API_URL = "https://backend.example.org";
    const res = { setHeader() {}, end() {} };
    const req = { method: "HEAD", headers: { cookie: "private" }, url: "/?url=https://other.example.org" };
    const probe = t.mock.method(globalThis, "fetch", async () => new Response("Starting"));
    await ready(req, res);
    assert.equal(res.statusCode, 503);
    const [url, options] = probe.mock.calls[0].arguments;
    assert.equal(url.href, "https://backend.example.org/api/health");
    assert.equal(options.headers, undefined);
    assert.equal(options.credentials, "omit");
    assert.equal(options.redirect, "error");
    probe.mock.mockImplementation(async () => new Response(null, { status: 204 }));
    await ready(req, res);
    assert.equal(res.statusCode, 204);
    await ready({ method: "POST" }, res);
    assert.equal(res.statusCode, 405);
    assert.equal(probe.mock.callCount(), 2);
});
