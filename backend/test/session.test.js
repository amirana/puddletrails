import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID, createHash } from "node:crypto";
import { authenticate } from "../src/modules/auth/auth.middleware.js";
import { refresh, logout } from "../src/modules/auth/auth.service.js";
import User from "../src/modules/auth/auth.model.js";
import { generateAccessToken, generateRefreshToken, verifyAccessToken } from "../src/common/utils/jwt.utils.js";

process.env.JWT_ACCESS_SECRET = randomUUID();
process.env.JWT_REFRESH_SECRET = randomUUID();
const id = "000000000000000000000001";

test("expired and malformed bearer tokens are rejected before protected handlers run", async () => {
    process.env.JWT_ACCESS_EXPIRES_IN = "-1s";
    const expired = generateAccessToken({ id });
    process.env.JWT_ACCESS_EXPIRES_IN = "15m";
    for (const [token, code] of [[expired, "ACCESS_TOKEN_EXPIRED"], ["invalid", "ACCESS_TOKEN_INVALID"]]) {
        const req = { headers: { authorization: `Bearer ${token}` } };
        await assert.rejects(authenticate(req, {}, assert.fail), { statusCode: 401, code });
    }
});

test("expired, missing and invalid refresh cookies return 401", async () => {
    process.env.JWT_REFRESH_EXPIRES_IN = "-1s";
    const expired = generateRefreshToken({ id });
    process.env.JWT_REFRESH_EXPIRES_IN = "7d";
    await assert.rejects(refresh(expired), { statusCode: 401, code: "REFRESH_TOKEN_EXPIRED" });
    await assert.rejects(refresh("invalid"), { statusCode: 401, code: "REFRESH_TOKEN_INVALID" });
    await assert.rejects(refresh(), { statusCode: 401 });
});

test("refresh checks the account, rotates atomically, and respects logout", async t => {
    const cookie = generateRefreshToken({ id });
    let saved = createHash("sha256").update(cookie).digest("hex");
    t.mock.method(User, "updateOne", async (filter, update) => {
        assert.equal(filter._id, id);
        if (filter.refreshToken !== saved) return { matchedCount: 0 };
        saved = update.$set?.refreshToken;
        return { matchedCount: 1 };
    });
    await assert.rejects(refresh(cookie, "different-account"), { statusCode: 401 });
    const { accessToken, refreshToken } = await refresh(cookie, id);
    assert.equal(verifyAccessToken(accessToken).id, id);
    assert.notEqual(refreshToken, cookie);
    await assert.rejects(refresh(cookie, id), { statusCode: 401 });
    await logout(id, refreshToken);
    await assert.rejects(refresh(refreshToken, id), { statusCode: 401 });
});

test("production refresh migrates the cookie and logout clears both forms", async t => {
    const controller = await import("../src/modules/auth/auth.controller.js");
    const env = process.env;
    t.after(() => { process.env = env; });
    process.env = { ...env, NODE_ENV: "production" };
    t.mock.method(User, "updateOne", async () => ({ matchedCount: 1 }));
    const calls = [];
    const res = {
        clearCookie(name, options) { calls.push(["clear", name, options]); },
        cookie(name, value, options) { calls.push(["set", name, options]); },
        status() { return this; }, json() {},
    };
    const req = { cookies: { refreshToken: generateRefreshToken({ id }) }, user: { id } };
    await controller.refreshToken(req, res);
    await controller.logout(req, res);
    assert.deepEqual(calls.map(([op, name, options]) => [op, name, options.partitioned]), [
        ["clear", "refreshToken", false], ["set", "refreshToken", true],
        ["clear", "refreshToken", false], ["clear", "refreshToken", true],
    ]);
    for (const [, , options] of calls) {
        assert.ok(options.httpOnly && options.secure);
        assert.equal(options.sameSite, "none");
    }
    assert.equal(calls[1][2].maxAge, 7 * 86400000);
});
