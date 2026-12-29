import test from "node:test";
import assert from "node:assert/strict";
import { invitationContext, invitationLink } from "../src/services/invitation.js";

const first = "a".repeat(24);
const second = "b".repeat(24);
const token = "c".repeat(64);

test("auth links preserve independent invitations through signup, recovery, verification and login", () => {
    for (const id of [first, second, first]) {
        const entry = invitationContext("?invite=" + id);
        for (const route of ["/signup", "/forgot-password", "/verify-email/code", "/reset-password/code", "/login"]) {
            const url = new URL(route + entry.query, "https://example.org");
            const next = invitationContext(url.search);
            assert.equal(next.invitationId, id);
            assert.equal(next.destination, "/invitations/" + id);
        }
    }
});

test("login ignores arbitrary redirects, malformed, duplicate and path-like IDs", () => {
    for (const target of ["//evil.test", "https://evil.test", "javascript:alert(1)", "/dashboard", first + "/..", token]) {
        const search = "?redirect=" + encodeURIComponent(target);
        assert.equal(invitationLink("/login", "", search), undefined);
        assert.equal(invitationContext(search).destination, "/dashboard");
        assert.equal(invitationContext("?invite=" + encodeURIComponent(target)).query, "");
    }
    assert.equal(invitationContext(`?invite=${first}&invite=${second}`).query, "");
});

test("only complete invitation links and legacy login handoffs resolve a secret", () => {
    assert.equal(invitationLink("/invitations", "#" + token), token);
    assert.equal(invitationLink("/invitations/" + token, ""), token);
    assert.equal(invitationLink("/login", "", "?redirect=%2Finvitations%2F" + token), token);
    for (const suffix of ["/other", "?", "#", "..", "%2f"]) {
        assert.equal(invitationLink("/invitations/" + token + suffix, ""), undefined);
    }
});
