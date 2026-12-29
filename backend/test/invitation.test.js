import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { once } from "node:events";
import tripRoute from "../src/modules/trip/trip.routes.js";
import { generateAccessToken } from "../src/common/utils/jwt.utils.js";
import mongoose from "mongoose";
import User from "../src/modules/auth/auth.model.js";
import Trip from "../src/modules/trip/trip.model.js";
import Member from "../src/modules/trip/tripmember.model.js";
import Invitation from "../src/modules/trip/tripinvitation.model.js";
import * as trips from "../src/modules/trip/trip.service.js";
import InvitationDto from "../src/modules/trip/dto/trip-invitation.dto.js";

test("invite input normalizes email and excludes owner grants and malformed travelers", () => {
    const input = { email: " A@Example.com ", role: "viewer" };
    assert.equal(InvitationDto.schema.validate(input).value.email, "a@example.com");
    for (const invalid of [{ role: "owner" }, { travelerId: "unknown" }]) {
        assert.ok(InvitationDto.schema.validate({ ...input, ...invalid }).error);
    }
});

// Run with INVITATION_TEST_URI pointing at a test replica set.
const uri = process.env.INVITATION_TEST_URI;
test("trip invitations", { skip: !uri }, async (t) => {
    // Advance between independent lifecycle cases without sleeping through delivery limits.
    t.mock.timers.enable({ apis: ["Date"], now: Date.now() });
    t.beforeEach(() => t.mock.timers.tick(3600001));
    const id = () => new mongoose.Types.ObjectId();
    await mongoose.connect(uri, { dbName: "invitation_test_" + id() });
    t.after(async () => {
        await mongoose.connection.dropDatabase();
        await mongoose.disconnect();
    });
    await Promise.all(Object.values(mongoose.models).map(model => model.init()));
    const [owner, user, other] = [id(), id(), id()];
    const email = "guest@example.com";
    await User.collection.insertMany([
        { _id: owner, email: "owner@example.com", isVerified: true },
        { _id: user, email, isVerified: true },
        { _id: other, isVerified: true, email: "other@example.com" },
    ]);
    Object.assign(process.env, { RESEND_API_KEY: "test", RESEND_FROM_EMAIL: "test@example.com", CLIENT_URL: "http://localhost" });
    const request = globalThis.fetch;
    let token, fail = false;
    t.mock.method(globalThis, "fetch", async (_, options) => {
        if (fail) throw new Error("Delivery failed");
        token = JSON.parse(options.body).html.match(/invitations#([a-f0-9]+)/)[1];
        return Response.json({});
    });
    const { _id: trip } = await Trip.create({
        title: "Goa", destination: "Goa", owner, startDate: new Date(), endDate: new Date(),
    });
    await Member.create({ trip, user: owner, role: "owner" });
    const invite = (traveler, address = email) => trips.createInvitation(trip, address, "editor", owner, traveler);
    const missing = { statusCode: 404 };
    const conflict = { statusCode: 409 };

    await t.test("failed send is retryable and failed resend preserves the old link", async () => {
        fail = true;
        await assert.rejects(invite(), { statusCode: 502 });
        fail = false;
        const result = await invite();
        assert.ok(!result.token && !result.invitation.token);
        const first = token;
        t.mock.timers.tick(60001);
        const resend = () => trips.resendInvitation(trip, result.invitation._id, owner);
        fail = true;
        await assert.rejects(resend(), { statusCode: 502 });
        fail = false;
        assert.equal((await trips.getInvitation(first, user)).status, "pending");
        await resend();
        await assert.rejects(trips.getInvitation(first, user), missing);
        await assert.rejects(trips.resolveInvitation(first), missing);
        await assert.rejects(trips.getInvitation(String(result.invitation._id), user), missing);
        await assert.rejects(resend(), missing);
    });

    await t.test("blocks self, duplicates, wrong account and changes after decline", async () => {
        await assert.rejects(invite(null, "owner@example.com"), conflict);
        await assert.rejects(invite(null, email.toUpperCase()), conflict);
        for (const action of [trips.getInvitation, trips.acceptInvitation, trips.declineInvitation]) {
            await assert.rejects(action(token, other), { statusCode: 403 });
        }
        await trips.declineInvitation(token, user);
        await assert.rejects(trips.acceptInvitation(token, user), conflict);
        await assert.rejects(trips.declineInvitation(token, user), conflict);
        await invite();
    });

    await t.test("expired and revoked links cannot be answered or reused", async () => {
        await Invitation.updateOne({ trip }, { expiresAt: new Date(0) });
        await assert.rejects(trips.acceptInvitation(token, user), conflict);
        await assert.rejects(trips.declineInvitation(token, user), conflict);
        const { invitation } = await invite();
        await assert.rejects(trips.revokeInvitation(id(), invitation._id), missing);
        await trips.revokeInvitation(trip, invitation._id);
        await assert.rejects(trips.acceptInvitation(token, user), missing);
    });

    await t.test("double acceptance creates one membership and leaving allows reinvitation", async () => {
        await invite();
        const answers = await Promise.allSettled([1, 2].map(() => trips.acceptInvitation(token, user)));
        assert.equal(answers.filter(r => r.status === "fulfilled").length, 1);
        assert.equal(await Member.countDocuments({ trip, user }), 1);
        await assert.rejects(trips.declineInvitation(token, user), conflict);
        await assert.rejects(invite(), conflict);
        assert.equal((await trips.getTrip(trip, user)).pendingInvitations, undefined);
        await trips.leaveTrip(trip, user);
        await assert.rejects(trips.getInvitation(token, user), missing);
    });

    await t.test("one invitation per traveler, stable roster ID, removal and reinvite", async () => {
        const { _id } = await trips.addTraveler(trip, "Sam");
        await invite(_id);
        await assert.rejects(invite(_id, "other@example.com"), conflict);
        const { member } = await trips.acceptInvitation(token, user);
        assert.ok(member._id.equals(_id));
        assert.equal(member.role, "editor");
        assert.equal((await trips.getTrip(trip, owner)).travelers.length, 0);
        await trips.removeTripMember(trip, member._id);
        t.mock.timers.tick(60001);
        const next = await trips.addTraveler(trip, "Alex");
        await invite(next._id);
        await trips.removeTraveler(trip, next._id);
        await assert.rejects(trips.acceptInvitation(token, user), missing);
    });

    await t.test("concurrent accept and decline have exactly one outcome", async () => {
        const traveler = await trips.addTraveler(trip, "Alex");
        fail = true;
        await assert.rejects(invite(traveler._id), { statusCode: 502 });
        fail = false;
        await invite(traveler._id);
        const results = await Promise.allSettled([
            trips.acceptInvitation(token, user), trips.declineInvitation(token, user),
        ]);
        assert.equal(results.filter(r => r.status === "fulfilled").length, 1);
        const accepted = results[0].status === "fulfilled";
        assert.equal((await trips.getInvitation(token, user)).status, accepted ? "accepted" : "declined");
        assert.equal(await Member.countDocuments({ trip, user }), Number(accepted));
        if (accepted) await trips.leaveTrip(trip, user);
        else await trips.removeTraveler(trip, traveler._id);
    });

    await t.test("only owners can resend or revoke through the API", async () => {
        process.env.JWT_ACCESS_SECRET = "invitation-test-only";
        const app = express();
        app.use(tripRoute);
        app.use((err, req, res, next) => res.sendStatus(err.statusCode || 500));
        const server = app.listen(0, "127.0.0.1");
        await once(server, "listening");
        try {
            const { invitation } = await invite();
            const url = `http://127.0.0.1:${server.address().port}/${trip}/invitations/`;
            const call = (id, path, method) => request(url + path, {
                method, headers: { Authorization: "Bearer " + generateAccessToken({ id }) },
            });
            await Member.create({ trip, user: other, role: "editor" });
            assert.equal((await call(other, invitation._id + "/resend", "POST")).status, 403);
            assert.equal((await call(other, invitation._id, "DELETE")).status, 403);
            t.mock.timers.tick(60001);
            const response = await call(owner, invitation._id + "/resend", "POST");
            assert.equal(response.status, 200);
            const replacement = (await response.json()).data.invitation;
            assert.equal((await call(owner, replacement._id, "DELETE")).status, 200);
        } finally {
            server.close();
        }
    });

    await t.test("trip deletion clears pending links and memberships", async () => {
        await invite();
        assert.equal((await trips.getTrip(trip, owner)).pendingInvitations.length, 1);
        await trips.deleteTrip(trip);
        assert.equal(await Member.countDocuments({ trip }), 0);
        assert.equal(await Invitation.countDocuments({ trip }), 0);
        await assert.rejects(trips.acceptInvitation(token, user), missing);
    });
});

test("verification and password emails resume the selected invitation independently of guest migration", { skip: !uri }, async t => {
    t.mock.timers.enable({ apis: ["Date"], now: Date.now() });
    const auth = await import("../src/modules/auth/auth.service.js");
    const { default: RegisterDto } = await import("../src/modules/auth/dto/register.dto.js");
    const owner = new mongoose.Types.ObjectId();
    await mongoose.connect(uri, { dbName: "invitation_test_" + owner });
    t.after(async () => {
        await mongoose.connection.dropDatabase();
        await mongoose.disconnect();
    });
    await Promise.all(Object.values(mongoose.models).map(model => model.init()));
    Object.assign(process.env, {
        RESEND_API_KEY: "test", RESEND_FROM_EMAIL: "test@example.com", CLIENT_URL: "https://example.org/",
        JWT_ACCESS_SECRET: "test-access", JWT_REFRESH_SECRET: "test-refresh",
    });
    const messages = [];
    t.mock.method(globalThis, "fetch", async (_, options) => {
        const { html, subject } = JSON.parse(options.body);
        assert.doesNotMatch(subject + html, /Traverse|<script>/);
        messages.push(new URL(html.match(/href="([^"]+)"/)[1]));
        return Response.json({});
    });

    const email = "traveler@example.com";
    const password = "Example123";
    const date = "2030-01-01";
    const trip = { destination: "Goa", startDate: date, endDate: date };
    async function invite(title, address = email) {
        const { _id } = await trips.createTrip({ ...trip, title }, owner);
        await trips.createInvitation(_id, address, "editor", owner);
        const token = messages.at(-1).hash.slice(1);
        const { invitationId } = await trips.resolveInvitation(token);
        return { id: String(invitationId), token, trip: _id };
    }
    const first = await invite("Shared <script>");
    await assert.rejects(invite("Too soon"), { statusCode: 429, retryAfter: 60 });
    assert.equal(messages.length, 1);
    t.mock.timers.tick(60000);
    const other = await invite("Second");
    const wrong = await invite("Private", "elsewhere@example.com");
    await assert.rejects(trips.resolveInvitation({ $ne: null }), { statusCode: 400 });

    const { value, errors } = RegisterDto.validate({
        firstName: "Sam", lastName: "Lee", email, password, invitationId: first.id,
        guestTrip: { id: crypto.randomUUID(), trip: { ...trip, title: "Mine" },
            activities: [], travelers: [], checklists: [], expenses: [], reservations: [] },
    });
    assert.equal(errors, null);
    const signup = await auth.register(value);
    assert.equal(signup.guestTripSaved, true);
    assert.equal(signup.verificationInvitation, undefined);
    const pending = await User.findOne({ email });
    await assert.rejects(trips.acceptInvitation(first.id, pending._id), { statusCode: 403 });
    const original = messages.at(-1);
    assert.equal(original.searchParams.get("invite"), first.id);
    assert.ok(!original.href.includes(first.token));
    await assert.rejects(auth.login({ email, password }), { statusCode: 403 });

    await User.updateOne({ email }, { $unset: { verificationEmailSentAt: 1 } });
    await auth.resendVerificationEmail(email);
    const fresh = messages.at(-1);
    assert.equal(fresh.searchParams.get("invite"), first.id);
    await assert.rejects(auth.verifyEmail(original.pathname.split("/").pop()), { statusCode: 400 });
    const verify = () => auth.verifyEmail(fresh.pathname.split("/").pop());
    assert.deepEqual(await verify(), { guestTripImported: true });
    await assert.rejects(verify(), { statusCode: 400 });
    assert.equal(await User.exists({ email, verificationInvitation: { $exists: true } }), null);
    const { user } = await auth.login({ email, password });
    assert.deepEqual((await trips.getTrips(user._id)).map(t => t.role), ["owner"]);
    for (const action of [trips.getInvitation, trips.acceptInvitation, trips.declineInvitation]) {
        await assert.rejects(action(wrong.id, user._id), { statusCode: 403 });
    }

    await auth.forgotPassword(email, wrong.id);
    assert.equal(messages.at(-1).searchParams.has("invite"), false);
    await auth.forgotPassword(email, other.id);
    assert.equal(messages.at(-1).searchParams.get("invite"), other.id);
    await Invitation.updateOne({ _id: other.id }, { expiresAt: new Date(0) });
    assert.deepEqual(await trips.getInvitation(other.id, user._id), { status: "expired" });
    await assert.rejects(trips.acceptInvitation(other.id, user._id), { statusCode: 409 });
    await trips.revokeInvitation(other.trip, other.id);
    await assert.rejects(trips.getInvitation(other.id, user._id), { statusCode: 404 });

    const accept = () => trips.acceptInvitation(fresh.searchParams.get("invite"), user._id);
    const answers = await Promise.allSettled([accept(), accept()]);
    assert.equal(answers.filter(a => a.status === "fulfilled").length, 1);
    assert.equal((await trips.getInvitation(first.id, user._id)).status, "accepted");
    const dashboard = await trips.getTrips(user._id);
    assert.equal(dashboard.length, 2);
    assert.equal(dashboard.find(t => t.title === "Mine").role, "owner");
    assert.equal(dashboard.find(t => t._id.equals(first.trip)).role, "editor");
});
