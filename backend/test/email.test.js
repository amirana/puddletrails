import test from "node:test";
import assert from "node:assert/strict";
import { EmailDeliveryError, sendInvitationEmail } from "../src/common/config/email.js";

test("invitation errors keep provider diagnostics without exposing private data", async (t) => {
    const env = process.env;
    t.after(() => { process.env = env; });
    process.env = { ...env, RESEND_API_KEY: "mock", RESEND_FROM_EMAIL: "hello@example.org", CLIENT_URL: "https://example.org" };
    const send = () => sendInvitationEmail("guest@example.org", "private-token", "Trip", "viewer");
    const request = t.mock.method(globalThis, "fetch", async () =>
        Response.json({ name: "validation_error", message: "guest@example.org" }, { status: 403 }));
    await assert.rejects(send, new EmailDeliveryError("Resend HTTP 403 (validation_error)"));

    request.mock.mockImplementation(async () => Response.json({ name: "private-token" }, { status: 500 }));
    await assert.rejects(send, new EmailDeliveryError("Resend HTTP 500 (unknown)"));

    request.mock.mockImplementation(async () => { throw new Error("private-token"); });
    await assert.rejects(send, new EmailDeliveryError("Could not reach Resend"));
});
