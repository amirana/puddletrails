import test from "node:test";
import assert from "node:assert/strict";
import { guestRequest } from "../src/services/guestTrip.js";

function planner() {
    const draft = {
        trip: { title: "Beach", destination: "Goa", startDate: "2030-03-01", endDate: "2030-03-02" },
        activities: [], reservations: [], expenses: [], checklists: [],
    };
    return (path, method, data) => guestRequest(draft, path, { method, body: JSON.stringify(data) });
}

test("guest day changes protect activities and detach bookings", () => {
    const request = planner();
    const activity = request("days/2/activities", "POST", { title: "Walk" });
    request("reservations", "POST", { title: "Lunch", tripDayId: "2" });
    const shorten = () => request("", "PATCH", { endDate: "2030-03-01" });
    assert.throws(shorten, /Move activities/);
    request("activities/reorder", "PATCH", { activities: [{ activityId: activity._id, tripDayId: "1", order: 0 }] });
    shorten();
    assert.equal(request("days").length, 1);
    assert.equal(request("days")[0].activities[0].title, "Walk");
    assert.equal(request("reservations")[0].tripDayId, null);
});

test("guest checklists retain completion and budget totals survive expense edits", () => {
    const request = planner();
    const list = request("checklists", "POST", { title: "Packing", type: "packing" });
    const path = `checklists/${list._id}/items`;
    const [item] = request(path, "POST", { text: "Hat" }).items;
    request(`${path}/${item._id}`, "PATCH", { completed: true });
    assert.equal(request("checklists")[0].items[0].completed, true);
    request("budget", "PATCH", { currency: "EUR", totalBudget: 10 });
    const expense = request("expenses", "POST", { amount: 0.1 });
    request("expenses", "POST", { amount: 0.2 });
    assert.equal(request("budget").totalSpent, 0.3);
    request(`expenses/${expense._id}`, "PATCH", { amount: 1 });
    assert.equal(request("budget").remaining, 8.8);
    request(`expenses/${expense._id}`, "DELETE");
    assert.equal(request("budget").remaining, 9.8);
});
