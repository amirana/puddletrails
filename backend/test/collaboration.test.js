import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import mongoose from "mongoose";
import app from "../src/app.js";
import User from "../src/modules/auth/auth.model.js";
import Checklist from "../src/modules/checklist/checklist.model.js";
import Member from "../src/modules/trip/tripmember.model.js";
import Invitation from "../src/modules/trip/tripinvitation.model.js";
import { InvitationWindow } from "../src/modules/trip/invitation-limit.js";
import { createTrip, createInvitation, getInvitation } from "../src/modules/trip/trip.service.js";
import { generateAccessToken } from "../src/common/utils/jwt.utils.js";

const uri = process.env.INVITATION_TEST_URI;

test("collaboration access, privacy and email limits", { skip: !uri }, async t => {
    t.mock.timers.enable({ apis: ["Date"], now: Date.now() });
    Object.assign(process.env, {
        JWT_ACCESS_SECRET: crypto.randomUUID(), CLIENT_URL: "https://example.org",
        RESEND_FROM_EMAIL: "test@example.org", RESEND_API_KEY: "mock",
    });
    const id = () => new mongoose.Types.ObjectId();
    await mongoose.connect(uri, { dbName: "collaboration_test_" + id() });
    t.after(async () => {
        await mongoose.connection.dropDatabase();
        await mongoose.disconnect();
    });
    await Promise.all(Object.values(mongoose.models).map(model => model.init()));
    const [owner, editor, viewer, outsider, unverified, recipient] = Array.from({ length: 6 }, id);
    const email = user => user + "@example.org";
    await User.collection.insertMany([owner, editor, viewer, outsider, unverified, recipient].map(user => ({
        _id: user, firstName: "Sam", lastName: "Lee", email: email(user), isVerified: user !== unverified,
    })));
    const plan = { title: "Coast", destination: "Goa", startDate: "2030-01-01", endDate: "2030-01-01" };
    const { _id: trip } = await createTrip(plan, owner);
    const { _id: otherTrip } = await createTrip(plan, outsider);
    const [editing, viewing] = await Member.create([
        { trip, user: editor, role: "editor" }, { trip, user: viewer, role: "viewer" },
    ]);

    const server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    t.after(() => server.close());
    const request = globalThis.fetch;
    const sent = [];
    t.mock.method(globalThis, "fetch", async (url, options) => {
        assert.equal(url, "https://api.resend.com/emails");
        sent.push(JSON.parse(options.body).html.match(/invitations#([a-f0-9]+)/)[1]);
        return Response.json({});
    });
    const call = async (user, path, method = "GET", body) => {
        const response = await request(`http://127.0.0.1:${server.address().port}/api/trips/${path}`, {
            method, body: JSON.stringify(body), headers: {
                "Content-Type": "application/json",
                ...(user && { Authorization: "Bearer " + generateAccessToken({ id: user }) }),
            },
        });
        assert.equal(response.headers.get("cache-control"), "no-store");
        return { status: response.status, headers: response.headers, ...await response.json() };
    };
    const send = (user, address = email(recipient)) =>
        call(user, trip + "/invitations", "POST", { email: address, role: "viewer" });

    await t.test("membership and verified ownership are required, including on direct API calls", async () => {
        assert.equal((await call(null, trip)).status, 401);
        assert.equal((await call(outsider, trip)).status, 403);
        assert.equal((await call(owner, "invalid")).status, 400);
        assert.equal((await call(owner, trip + "/members/invalid", "DELETE")).status, 400);
        const inconsistent = await Member.create({ trip, user: outsider, role: "owner" });
        assert.equal((await call(outsider, trip, "DELETE")).status, 403);
        assert.deepEqual((await call(outsider, "")).data.map(item => item._id), [String(otherTrip)]);
        assert.equal((await send(outsider)).status, 403);
        await inconsistent.deleteOne();
        assert.equal((await send(unverified)).status, 403);
        for (const user of [viewer, editor]) {
            assert.equal((await send(user)).status, 403);
            assert.equal((await call(user, trip + "/members/" + viewing._id, "PATCH", { role: "editor" })).status, 403);
            assert.equal((await call(user, trip + "/travelers", "POST", { name: "Sam" })).status, 403);
            assert.equal((await call(user, trip, "DELETE")).status, 403);
        }
        assert.equal((await call(owner, trip + "/members/me", "DELETE")).status, 403);
        assert.equal((await call(owner, trip + "/members/" + editing._id, "PATCH", { role: "owner" })).status, 400);
        const foreign = await Member.findOne({ trip: otherTrip });
        assert.equal((await call(owner, trip + "/members/" + foreign._id, "DELETE")).status, 404);
        assert.equal(sent.length, 0);
    });

    await t.test("editor can update plans, viewer can check items but cannot edit text or trip details", async () => {
        const list = await Checklist.create({ trip, title: "Packing", type: "packing", items: [{ text: "Hat" }] });
        const path = trip + "/checklists/" + list._id + "/items/" + list.items[0]._id;
        assert.equal((await call(viewer, path, "PATCH", { completed: true })).status, 200);
        assert.equal((await call(viewer, path, "PATCH", { text: "Bag", completed: false })).status, 403);
        assert.equal((await call(viewer, trip, "PATCH", { title: "New title" })).status, 403);
        const changed = await call(editor, trip, "PATCH", { title: "New title", owner: editor, travelers: [{ name: "Other" }] });
        assert.equal(changed.status, 200);
        assert.equal(changed.data.owner, String(owner));
        assert.deepEqual(changed.data.travelers, []);
    });

    await t.test("only owner sees addresses, throttling preserves links, removed members lose access", async () => {
        const created = await send(owner);
        assert.equal(created.status, 200);
        const invite = created.data.invitation;
        assert.equal(invite.token, undefined);
        const roster = (await call(owner, trip)).data;
        assert.equal(roster.pendingInvitations[0].email, email(recipient));
        assert.ok(roster.members.every(m => m.user.email));
        for (const user of [editor, viewer]) {
            const result = await call(user, trip);
            assert.equal(result.status, 200);
            assert.equal(result.data.pendingInvitations, undefined);
            assert.doesNotMatch(JSON.stringify(result.data), /@example.org/);
        }
        const path = trip + "/invitations/" + invite._id;
        const blocked = await call(owner, path + "/resend", "POST");
        assert.equal(blocked.status, 429);
        assert.equal(blocked.headers.get("retry-after"), "60");
        assert.equal(blocked.retryAfter, 60);
        assert.equal(sent.length, 1);
        assert.equal((await getInvitation(sent[0], recipient)).status, "pending");
        assert.equal((await call(owner, path, "DELETE")).status, 200);
        assert.equal((await send(owner)).status, 429);
        t.mock.timers.tick(60000);
        const retry = await send(owner);
        assert.equal(retry.status, 200);
        const accept = await call(recipient, "invitations/" + retry.data.invitation._id + "/accept", "POST");
        assert.equal(accept.data.member.trip, String(trip));
        assert.doesNotMatch(JSON.stringify(accept.data), /email|token|@/);
        assert.equal((await call(owner, trip + "/members/" + viewing._id, "DELETE")).status, 200);
        assert.equal((await call(viewer, trip)).status, 403);
        assert.equal((await call(viewer, trip + "/days")).status, 403);
    });

    await t.test("parallel sends across trips share a cooldown and do not retain the address in limits", async () => {
        const second = await createTrip(plan, owner);
        const before = sent.length;
        const results = await Promise.allSettled([trip, second._id].map(target =>
            createInvitation(target, "same@example.org", "editor", owner)));
        assert.equal(results.filter(item => item.status === "fulfilled").length, 1);
        assert.equal(results.find(item => item.status === "rejected").reason.statusCode, 429);
        assert.equal(sent.length, before + 1);
        assert.equal(await Invitation.countDocuments({ email: "same@example.org" }), 1);
        assert.doesNotMatch(JSON.stringify(await InvitationWindow.find()), /@example.org/);
    });

    await t.test("hourly recipient and owner limits survive new trips and expire without waiting for TTL cleanup", async () => {
        t.mock.timers.tick(3600001);
        for (let i = 0; i < 5; i++) {
            const next = await createTrip(plan, owner);
            await createInvitation(next._id, "shared@example.org", "viewer", owner);
            t.mock.timers.tick(60000);
        }
        await assert.rejects(createInvitation(otherTrip, "shared@example.org", "viewer", outsider), { statusCode: 429 });
        for (let i = 0; i < 25; i++) {
            assert.equal((await send(owner, `person${i}@example.org`)).status, 200);
        }
        assert.equal((await send(owner, "extra@example.org")).status, 429);
        t.mock.timers.tick(3600001);
        assert.equal((await send(owner, "extra@example.org")).status, 200);
    });
});
