import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const author = { _id: "other", firstName: "Mia" };
const day = {
    _id: "first", dayNumber: 1, date: "2026-10-13",
    activities: [{ _id: "walk", title: "Walk", startTime: "08:30", endTime: "10:00", createdBy: author }],
    reservations: [{ _id: "flight", title: "Morning flight", type: "Flight", confirmed: true, time: "11:00" }],
    comments: [{ _id: "comment", createdBy: author, createdAt: "2026-10-01", text: "Breakfast?" }],
};

test("day cards retain details, movement choices and collaboration permissions", async (t) => {
    const vite = await createServer({
        configFile: false, envDir: false,
        server: { middlewareMode: true, ws: false, hmr: false, watch: null },
        optimizeDeps: { noDiscovery: true },
    });
    t.after(() => vite.close());
    const { default: TripItinerary } = await vite.ssrLoadModule("/src/components/trip/TripItinerary.jsx");
    const render = (props) => renderToStaticMarkup(createElement(TripItinerary, {
        user: { _id: "me" }, days: [day], session: {}, active: false, ...props,
    }));

    const viewer = render({ role: "viewer", canEdit: false });
    const card = viewer.match(/<button\b[^>]*>.*?<\/button>/gs)?.find(button => button.includes("View booking"));
    assert.ok(card?.includes("Morning flight"));
    assert.match(card, /<time>11:00<\/time>/);
    assert.match(card, /Confirmed/);
    const hotel = render({ canEdit: true, days: [{
        ...day, activities: [], reservations: [{ _id: "hotel", title: "Hotel stay", type: "Hotel", confirmed: false }],
    }] });
    assert.match(hotel, /Not confirmed/);
    assert.doesNotMatch(hotel, /Nothing planned yet|Hotel ·/);
    for (const text of ["1h 30m", "Morning flight", "Confirmed", "11:00", "Breakfast?", "Reply", "Send comment"]) {
        assert.ok(viewer.includes(text), text);
    }
    assert.doesNotMatch(viewer, /Edit activity|Delete activity|Add activity|Delete comment|Edit comment|draggable="true"/);

    const owner = render({ role: "owner", canEdit: true });
    assert.match(owner, /Delete comment/);
    assert.match(owner, /Edit activity/);
    assert.doesNotMatch(owner, /Edit comment|Move down|Move up|Move to another day/);

    const editor = render({ role: "editor", user: author, canEdit: true, days: [
        { ...day, activities: [...day.activities, { _id: "meal", title: "Lunch" }] },
        { _id: "second", dayNumber: 2, date: "2026-10-14" },
    ] });
    for (const text of ["Edit comment", "Delete comment", "Move up", "Move down", "Move to another day", 'draggable="true"', "Nothing planned yet"]) {
        assert.ok(editor.includes(text), text);
    }
    assert.doesNotMatch(render({ session: { guest: true }, canEdit: true }), /Breakfast\?|Send comment|Add comment/);
});
