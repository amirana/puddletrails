import test from "node:test";
import assert from "node:assert/strict";
import { createSession, restoreSession } from "../src/services/session.js";
import { createTrip, getTrips } from "../src/services/TripService.js";
import { uploadReservationAttachment } from "../src/services/ReservationService.js";

const ok = data => Response.json({ data });
const expired = () => Response.json({ code: "ACCESS_TOKEN_EXPIRED" }, { status: 401 });
const denied = () => Response.json({ message: "Unauthorized" }, { status: 401 });

test("concurrent 401s refresh once and retry JSON and multipart submissions intact", async t => {
    const session = createSession("old", "alice", assert.fail);
    const requests = [];
    let refreshes = 0;
    t.mock.method(globalThis, "fetch", async (path, options) => {
        if (path === "/api/auth/refresh") {
            refreshes++;
            assert.equal(options.credentials, "include");
            assert.deepEqual(JSON.parse(options.body), { userId: "alice" });
            return ok({ accessToken: "new" });
        }
        const bearer = options.headers.get("Authorization");
        requests.push([path, bearer, options]);
        return bearer === "Bearer old" ? expired() : ok("saved");
    });
    await Promise.all([
        createTrip({ title: "Italy" }, session),
        uploadReservationAttachment("trip", "booking", new Blob(["ticket"]), session),
    ]);
    assert.equal(refreshes, 1);
    assert.equal(requests.length, 4);
    for (const [path, , original] of requests.slice(0, 2)) {
        const [, bearer, retry] = requests.slice(2).find(([url]) => url === path);
        assert.equal(bearer, "Bearer new");
        assert.equal(retry.method, "POST");
        assert.equal(original.body, retry.body);
        if (path.endsWith("/attachments")) {
            assert.equal(retry.headers.has("Content-Type"), false);
            assert.equal(await retry.body.get("attachment").text(), "ticket");
        } else {
            assert.equal(retry.headers.get("Content-Type"), "application/json");
            assert.deepEqual(JSON.parse(retry.body), { title: "Italy" });
        }
    }
    await getTrips(session);
    assert.equal(requests.at(-1)[1], "Bearer new");
});

test("a late expiry response uses the token already renewed by another request", async t => {
    const session = createSession("old", "alice", assert.fail);
    const late = Promise.withResolvers();
    let count = 0;
    let refreshes = 0;
    t.mock.method(globalThis, "fetch", async (url, options) => {
        if (url.endsWith("/refresh")) {
            refreshes++;
            return ok({ accessToken: "new" });
        }
        if (options.headers.get("Authorization") === "Bearer new") return ok("done");
        return count++ ? expired() : late.promise;
    });
    const slow = getTrips(session);
    await getTrips(session);
    late.resolve(expired());
    await slow;
    assert.equal(refreshes, 1);
});

test("permission errors never trigger renewal and repeated expiry stops after one retry", async t => {
    const session = createSession("old", "alice", assert.fail);
    let calls = 0;
    t.mock.method(globalThis, "fetch", async path => {
        if (++calls === 1) return denied();
        return path.endsWith("/refresh") ? ok({ accessToken: "new" }) : expired();
    });
    await assert.rejects(getTrips(session), { status: 401 });
    assert.equal(calls, 1);
    await assert.rejects(getTrips(session), { code: "ACCESS_TOKEN_EXPIRED" });
    assert.equal(calls, 4);
});

test("a transient refresh failure leaves the session available for a later attempt", async t => {
    const session = createSession("old", "alice", assert.fail);
    let attempts = 0;
    t.mock.method(globalThis, "fetch", async (url, options) => {
        if (url.endsWith("/refresh")) {
            return attempts++ ? ok({ accessToken: "new" }) : new Response("offline", { status: 503 });
        }
        return options.headers.get("Authorization") === "Bearer new" ? ok("done") : expired();
    });
    await assert.rejects(getTrips(session), { status: 503 });
    assert.deepEqual(await getTrips(session), { data: "done" });
});

test("an expired cookie prompts once, and closing the session prevents pending retries", async t => {
    const ready = Promise.withResolvers();
    const resume = Promise.withResolvers();
    let prompts = 0;
    const session = createSession("old", "alice", () => {
        prompts++;
        ready.resolve();
        return resume.promise;
    });
    let calls = 0;
    t.mock.method(globalThis, "fetch", async path => {
        calls++;
        return path.endsWith("/refresh") ? denied() : expired();
    });
    const pending = getTrips(session);
    await ready.promise;
    const queued = getTrips(session);
    session.close();
    resume.resolve("replacement");
    await Promise.all([assert.rejects(pending), assert.rejects(queued)]);
    assert.equal(prompts, 1);
    assert.equal(calls, 2);
});

test("missing cookies during startup and logout never open a login prompt", async t => {
    t.mock.method(globalThis, "fetch", async path => {
        if (path === "/api/health") return new Response(null, { status: 204 });
        return path.endsWith("/refresh") ? denied() : expired();
    });
    await assert.rejects(restoreSession(), { status: 401 });
    await createSession("old", "alice", assert.fail).logout();
});

test("signing out during a refresh cancels the pending save and uses the fresh token to log out", async t => {
    const session = createSession("old", "alice", assert.fail);
    const refreshing = Promise.withResolvers();
    const finish = Promise.withResolvers();
    const calls = [];
    t.mock.method(globalThis, "fetch", async (path, options) => {
        calls.push(path);
        if (path.endsWith("/refresh")) {
            refreshing.resolve();
            return finish.promise;
        }
        if (path.endsWith("/logout")) {
            assert.equal(options.headers.get("Authorization"), "Bearer new");
            assert.equal(options.credentials, "include");
            return ok(null);
        }
        return expired();
    });
    const save = createTrip({ title: "Italy" }, session);
    await refreshing.promise;
    const logout = session.logout();
    finish.resolve(ok({ accessToken: "new" }));
    await Promise.all([assert.rejects(save, /session has ended/), logout]);
    await assert.rejects(getTrips(session), /session has ended/);
    assert.deepEqual(calls, ["/api/trips/", "/api/auth/refresh", "/api/auth/logout"]);
});

test("a throttled invitation exposes the retry delay without refreshing or replaying email", async t => {
    const session = createSession("token", "alice", assert.fail);
    const delivery = t.mock.method(globalThis, "fetch", async () =>
        Response.json({ code: "INVITATION_RATE_LIMIT", retryAfter: 42 }, { status: 429 }));
    await assert.rejects(session.request("/api/trips/test/invitations", { method: "POST" }), {
        status: 429, code: "INVITATION_RATE_LIMIT", retryAfter: 42,
    });
    assert.equal(delivery.mock.calls.length, 1);
});
