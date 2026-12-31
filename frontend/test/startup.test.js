import test from "node:test";
import assert from "node:assert/strict";
import { createSession, restoreSession } from "../src/services/session.js";
import { login } from "../src/services/authService.js";

test("normal startup and login skip the health checks and JSON preflights", async t => {
    const calls = [];
    const data = { email: "guest+1@example.org", password: "a+ &=%🌎" };
    t.mock.method(globalThis, "fetch", async (path, options) => {
        calls.push(path);
        assert.equal(options.credentials, "include");
        if (path.endsWith("/refresh")) {
            assert.equal(options.body, undefined);
            assert.equal(options.headers.has("Content-Type"), false);
            return Response.json({}, { status: 401 });
        }
        assert.equal(options.headers, undefined);
        assert.deepEqual(Object.fromEntries(options.body), data);
        return Response.json({ message: "Invalid email or password" }, { status: 401 });
    });
    await assert.rejects(restoreSession(), { status: 401 });
    await assert.rejects(login(data), /Invalid email or password/);
    assert.deepEqual(calls, ["/api/auth/refresh", "/api/auth/login"]);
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
        if (options.method === "HEAD") return new Response(null, { status: throttled ? 429 : 204 });
        assert.equal(path, "/api/auth/login");
        return Response.json({ data: { accessToken: "mock" } });
    });
    await assert.rejects(login({}), /Could not connect/);
    assert.ok(now - start >= 60000 && now - start <= 120000);
    assert.ok(requests.every(method => method === "HEAD"));
    throttled = false;
    await login({});
    assert.deepEqual(requests.slice(-2), ["HEAD", "POST"]);
});

test("one login waits through a blocked refresh and throttled checks, without a second click", async t => {
    let now = Date.now() + 2 * 86400000;
    t.mock.method(Date, "now", () => now);
    t.mock.method(globalThis, "setTimeout", (resolve, delay) => { now += delay; resolve(); });
    const checking = Promise.withResolvers();
    const first = Promise.withResolvers();
    const requests = [];
    let awake = false;
    t.mock.method(globalThis, "fetch", async (path, options) => {
        requests.push(path);
        if (path.endsWith("/refresh")) throw new TypeError("Failed to fetch");
        if (path === "/api/auth/login") return Response.json({ data: { accessToken: "mock" } });
        assert.equal(options.credentials, "omit");
        assert.equal(options.method, "HEAD");
        assert.equal(options.body, undefined);
        if (path === "/api/health" && !awake) {
            checking.resolve();
            return first.promise;
        }
        awake = true;
        return new Response(null, { status: 204 });
    });
    const startup = new AbortController();
    const restoring = assert.rejects(restoreSession(startup.signal), { name: "AbortError" });
    await checking.promise;
    startup.abort();
    const signingIn = login({ email: "guest@example.org", password: "mock" });
    first.resolve(new Response(null, { status: 429 }));
    await restoring;
    assert.equal((await signingIn).data.accessToken, "mock");
    assert.deepEqual(requests, ["/api/auth/refresh", "/api/health", "/api/ready", "/api/health", "/api/auth/login"]);
});

test("an ambiguous login network failure never replays credentials", async t => {
    const requests = [];
    t.mock.method(globalThis, "fetch", async (path, options) => {
        if (options.method === "HEAD") return new Response(null, { status: 204 });
        requests.push(path);
        throw new TypeError("Lost response");
    });
    await assert.rejects(login({}), /Lost response/);
    assert.deepEqual(requests, ["/api/auth/login"]);
});

test("leaving login cancels credentials queued during startup", async t => {
    const controller = new AbortController();
    const probe = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 204 }));
    const signingIn = login({}, controller.signal);
    controller.abort();
    await assert.rejects(signingIn, { name: "AbortError" });
    assert.ok(probe.mock.calls.every(call => call.arguments[1].method === "HEAD"));
});
