import test from "node:test";
import assert from "node:assert/strict";
import { createSession, restoreSession } from "../src/services/session.js";
import { login } from "../src/services/authService.js";

test("startup and login share a cold start and only retry anonymous HEAD checks", async t => {
    const calls = [];
    t.mock.method(globalThis, "fetch", async (path, options) => {
        calls.push(path);
        if (path === "/api/health") {
            assert.equal(options.credentials, "omit");
            assert.equal(options.method, "HEAD");
            assert.equal(options.body, undefined);
            if (calls.length === 1) throw new TypeError("Failed to fetch");
            return new Response(null, { status: 204 });
        }
        if (path.endsWith("/refresh")) {
            assert.equal(options.credentials, "include");
            assert.equal(options.body, undefined);
            assert.equal(options.headers.has("Content-Type"), false);
            return Response.json({}, { status: 401 });
        }
        throw new TypeError("Connection lost after submit");
    });
    await Promise.all([
        assert.rejects(restoreSession(), { status: 401 }),
        assert.rejects(login({}), /Connection lost after submit/),
    ]);
    assert.deepEqual(calls, ["/api/health", "/api/health", "/api/auth/refresh", "/api/auth/login"]);
});

test("idle saves wait for startup, refresh an expired token and keep the session", async t => {
    let now = Date.now();
    t.mock.method(Date, "now", () => now);
    const session = createSession("old", "alice", assert.fail);
    now += 20 * 60 * 1000;
    const calls = [];
    t.mock.method(globalThis, "fetch", async (path, options) => {
        calls.push(path);
        if (path === "/api/health") return new Response(null, { status: 204 });
        if (path.endsWith("/refresh")) return Response.json({ data: { accessToken: "new" } });
        if (options.headers.get("Authorization") === "Bearer old") {
            return Response.json({ code: "ACCESS_TOKEN_EXPIRED" }, { status: 401 });
        }
        assert.equal(options.headers.get("Authorization"), "Bearer new");
        return Response.json({ data: "saved" });
    });
    await session.request("/save", { method: "POST" });
    assert.deepEqual(calls, ["/api/health", "/save", "/api/auth/refresh", "/save"]);
});

test("a throttled server stops after bounded checks without submitting login, then recovers", async t => {
    let now = Date.now() + 86400000;
    const start = now;
    t.mock.method(Date, "now", () => now);
    t.mock.method(globalThis, "setTimeout", (resolve, delay) => { now += delay; resolve(); });
    const requests = [];
    let throttled = true;
    t.mock.method(globalThis, "fetch", async (path, options) => {
        requests.push(options.method);
        if (path === "/api/health") return new Response(null, { status: throttled ? 429 : 204 });
        assert.equal(path, "/api/auth/login");
        return Response.json({ data: { accessToken: "mock" } });
    });
    await assert.rejects(login({}), /Could not connect/);
    assert.ok(now - start >= 60000 && now - start <= 75000);
    assert.ok(requests.every(method => method === "HEAD"));
    throttled = false;
    await login({});
    assert.deepEqual(requests.slice(-2), ["HEAD", "POST"]);
});

test("login takes priority over a queued restore and shares the page's first connection", async t => {
    t.mock.method(Date, "now", () => 2e12 + 86400000);
    const first = Promise.withResolvers();
    globalThis.puddleTrailsStartup = first.promise;
    t.after(() => { delete globalThis.puddleTrailsStartup; });
    const requests = [];
    t.mock.method(globalThis, "fetch", async path => {
        requests.push(path);
        return Response.json({ data: { accessToken: "mock" } });
    });
    const startup = new AbortController();
    const restoring = assert.rejects(restoreSession(startup.signal), { name: "AbortError" });
    startup.abort();
    const signingIn = login({});
    assert.deepEqual(requests, []);
    first.resolve(new Response(null, { status: 204 }));
    await Promise.all([restoring, signingIn]);
    assert.deepEqual(requests, ["/api/auth/login"]);
    assert.equal(globalThis.puddleTrailsStartup, undefined);
});
