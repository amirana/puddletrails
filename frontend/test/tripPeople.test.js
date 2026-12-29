import test from "node:test";
import assert from "node:assert/strict";
import { invitationProblem, peopleGroups, replaceInvitation } from "../src/services/tripPeople.js";
import { guestRequest } from "../src/services/guestTrip.js";

const sam = { _id: "sam", name: "Sam" };
const lee = { _id: "lee", name: "Lee" };
const linked = { _id: "a", travelerId: sam._id, email: "sam@example.com", expiresAt: "2030-01-02T00:00:00Z" };
const direct = { _id: "b", email: "new@example.com", expiresAt: "2030-01-03T00:00:00Z" };
const trip = { role: "owner", travelers: [sam, lee], pendingInvitations: [linked, direct] };
const now = Date.parse("2030-01-01T00:00:00Z");

test("linked travelers appear once and email-only invitations do not affect the roster", () => {
    const { pending, named } = peopleGroups(trip, now);
    assert.deepEqual(named, [lee]);
    assert.deepEqual(pending.map(entry => entry.person), [sam, undefined]);
    assert.equal(trip.travelers.length, 2);
    const removed = peopleGroups({ ...trip, travelers: [lee] }, now);
    assert.deepEqual(removed.pending.map(entry => entry.invitation), [direct]);
});

test("revoke or expiry restores the name, resend replaces only its original invitation", () => {
    assert.deepEqual(peopleGroups(trip, Date.parse(linked.expiresAt)).named, [sam, lee]);
    const replacement = { ...linked, _id: "new", expiresAt: direct.expiresAt };
    const resent = replaceInvitation(trip, linked._id, replacement);
    assert.deepEqual(resent.pendingInvitations, [direct, replacement]);
    const revoked = replaceInvitation(resent, replacement._id);
    assert.deepEqual(peopleGroups(revoked, now).named, [sam, lee]);
    assert.deepEqual(revoked.pendingInvitations, [direct]);
    assert.deepEqual(trip.pendingInvitations, [linked, direct]);
});

test("editors and viewers see names without the owner's invitation details", () => {
    for (const role of ["editor", "viewer"]) {
        assert.deepEqual(peopleGroups({ ...trip, role }, now), { pending: [], named: [sam, lee] });
    }
});

test("invite form flags self, existing members and active duplicates but allows expired addresses", () => {
    const data = { ...trip, members: [
        { role: "owner", user: { email: "Owner@example.com" } },
        { role: "viewer", user: { email: "member@example.com" } },
    ], pendingInvitations: [{ ...linked, expiresAt: new Date(Date.now() + 86400000) }, { ...direct, expiresAt: new Date(0) }] };
    assert.match(invitationProblem(data, "owner@example.com"), /owner/);
    assert.match(invitationProblem(data, "member@example.com"), /already has access/);
    assert.match(invitationProblem(data, linked.email), /resend/);
    assert.equal(invitationProblem(data, direct.email), undefined);
});

test("guest add, rename and remove keep one local identity with no invitation", () => {
    const draft = { trip: {}, travelers: [] };
    const add = guestRequest(draft, "travelers", { method: "POST", body: JSON.stringify({ name: "Lee" }) });
    guestRequest(draft, "travelers/" + add._id, { method: "PATCH", body: JSON.stringify({ name: "Sam" }) });
    const people = peopleGroups(guestRequest(draft, ""));
    assert.deepEqual(people, { pending: [], named: [{ _id: add._id, name: "Sam" }] });
    guestRequest(draft, "travelers/" + add._id, { method: "DELETE" });
    assert.deepEqual(draft.travelers, []);
});
