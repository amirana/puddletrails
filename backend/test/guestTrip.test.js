import test from "node:test";
import assert from "node:assert/strict";
import RegisterDto from "../src/modules/auth/dto/register.dto.js";
import { validateDraft } from "../src/modules/trip/import-trip.service.js";
import ImportTripDto from "../src/modules/trip/dto/import-trip.dto.js";

const date = "2030-01-01";
const draft = {
    id: crypto.randomUUID(),
    trip: { title: "Coast", destination: "Italy", startDate: date, endDate: date, owner: "untrusted" },
    activities: [{ title: "Walk", tripDay: "1", order: 0, startTime: "08:00", endTime: "10:00", createdBy: "untrusted" }],
    checklists: [{ type: "packing", title: "Bag", items: [{ text: "Hat", completed: true }] }],
    travelers: [{ name: "Sam", _id: "untrusted" }],
    reservations: [{ title: "Flight", type: "Flight", date, tripDayId: "1", attachments: [{ url: "untrusted" }] }],
    expenses: [],
};

test("imports accept local day numbers but strip ownership, identity and file fields", () => {
    const { value, errors } = ImportTripDto.validate(draft);
    assert.equal(errors, null);
    assert.equal(value.trip.owner, undefined);
    assert.equal(value.activities[0].createdBy, undefined);
    assert.equal(value.activities[0].tripDay, 1);
    assert.equal(value.reservations[0].tripDayId, 1);
    assert.equal(value.reservations[0].attachments, undefined);
    assert.deepEqual(value.travelers, [{ name: "Sam" }]);
    assert.equal(value.checklists[0].items[0].completed, true);
});

test("imports reject malformed activities and external day IDs", () => {
    assert.ok(ImportTripDto.validate({ ...draft, activities: [{}] }).errors);
    const booking = { ...draft.reservations[0], tripDayId: "68d26588fe3dbc5d96000000" };
    assert.ok(ImportTripDto.validate({ ...draft, reservations: [booking] }).errors);
});

test("signup accepts an optional validated snapshot and rejects references outside the trip", () => {
    const account = { firstName: "Sam", lastName: "Lee", email: "sam@example.com", password: "Example123" };
    assert.equal(RegisterDto.validate(account).errors, null);
    const { value, errors } = RegisterDto.validate({ ...account, guestTrip: draft });
    assert.equal(errors, null);
    assert.equal(value.guestTrip.trip.owner, undefined);
    assert.equal(validateDraft(value.guestTrip), 1);
    value.guestTrip.activities[0].tripDay = 2;
    assert.throws(() => validateDraft(value.guestTrip), /Invalid activity day/);
});
