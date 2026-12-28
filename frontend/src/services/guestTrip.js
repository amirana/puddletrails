// Read-modify-write in one transaction so two tabs cannot overwrite each other's drafts.
function transact(change) {
    return new Promise((resolve, reject) => {
        const open = indexedDB.open("puddletrails", 1);
        open.onupgradeneeded = () => open.result.createObjectStore("trips");
        open.onerror = () => reject(new Error("Allow site storage to plan as a guest."));
        open.onsuccess = () => {
            const db = open.result;
            const tx = db.transaction("trips", change ? "readwrite" : "readonly");
            db.close();
            const store = tx.objectStore("trips");
            const read = store.get("guest");
            let result;
            read.onsuccess = () => {
                try {
                    result = change ? change(read.result) : read.result;
                    if (change) {
                        if (result) store.put(result, "guest");
                        else store.delete("guest");
                    }
                } catch (error) {
                    reject(error);
                    tx.abort();
                }
            };
            tx.oncomplete = () => resolve(result);
            tx.onabort = () => reject(new Error("Couldn’t save changes. Check your browser storage."));
        };
    });
}

export const getGuestTrip = () => transact();

export function createGuestTrip(trip) {
    return transact(existing => {
        if (existing) throw new Error("You already have a guest trip. Refresh to open it.");
        validateTrip(trip);
        if (trip.description?.length > 10000) throw new Error("Keep the trip description under 10,000 characters.");
        return { id: crypto.randomUUID(), trip, travelers: [], activities: [], reservations: [], checklists: [], expenses: [] };
    });
}

export function removeGuestTrip(id) {
    return transact(draft => draft?.id === id ? null : draft);
}

function tripPayload({ id, trip, travelers, activities, reservations, checklists, budget, expenses }) {
    return { id, trip, travelers, activities, reservations, checklists, budget, expenses };
}

export async function signupSnapshot(id) {
    const draft = await getGuestTrip();
    if (draft?.id !== id || draft.email) throw new Error("Your guest trip changed. Refresh before signing up.");
    return tripPayload(draft);
}

export function linkGuestTrip(id, email, staged) {
    return transact(draft => {
        if (draft?.id === id && !draft.email) {
            draft.email = email.trim().toLowerCase();
            draft.importing = staged;
        }
        return draft;
    });
}

export async function importGuestTrip(id, session, user) {
    const draft = await transact(current => {
        if (current?.id !== id || (current.email && current.email !== user.email.toLowerCase())) {
            throw new Error("This guest trip is no longer available for this account.");
        }
        current.email = user.email.toLowerCase();
        current.importing = true;
        return current;
    });
    const { data } = await session.request("/api/trips/import", {
        method: "POST",
        body: JSON.stringify(tripPayload(draft)),
    });
    if (!data?._id) throw new Error("Trip transfer was not confirmed.");
    await removeGuestTrip(id);
    return data._id;
}

function validateTrip(trip) {
    if (trip.title.trim().length < 2 || trip.destination.trim().length < 2) {
        throw new Error("Enter at least two characters for the trip name and destination.");
    }
    const count = (Date.parse(trip.endDate) - Date.parse(trip.startDate)) / 86400000 + 1;
    if (!Number.isInteger(count) || count < 1 || count > 366) throw new Error("Choose a trip of 1 to 366 days.");
    return count;
}

const guest = { _id: "guest", firstName: "You" };

function days(draft) {
    return Array.from({ length: validateTrip(draft.trip) }, (_, index) => {
        const id = String(index + 1);
        return {
            _id: id, dayNumber: index + 1,
            date: new Date(Date.parse(draft.trip.startDate) + index * 86400000).toISOString(),
            activities: draft.activities.filter(a => a.tripDay === id).sort((a, b) => a.order - b.order),
            reservations: draft.reservations.filter(r => r.tripDayId === id),
        };
    });
}

function updateList(list, method, id, values) {
    if (method === "POST") {
        const item = { ...values, _id: crypto.randomUUID() };
        list.push(item);
        return item;
    }
    const index = list.findIndex(item => item._id === id);
    if (index < 0) throw new Error("This item has changed. Refresh your trip.");
    if (method === "DELETE") return list.splice(index, 1)[0];
    return Object.assign(list[index], values);
}

// Match the existing trip services' response shapes without sending guest data to the API.
export function guestRequest(draft, path, { method = "GET", body } = {}) {
    const [resource, id, child, itemId] = path.split("/");
    const values = body && JSON.parse(body);
    if (values?.title?.trim() === "" || values?.text?.trim() === "" ||
        (resource === "expenses" && values?.description?.trim() === "")) {
        throw new Error("Please enter more than just spaces.");
    }
    if (!resource) {
        if (values) {
            const trip = { ...draft.trip, ...values };
            const count = validateTrip(trip);
            if (draft.activities.some(a => Number(a.tripDay) > count)) throw new Error("Move activities off the days you’re removing first.");
            for (const booking of draft.reservations) if (Number(booking.tripDayId) > count) booking.tripDayId = null;
            draft.trip = trip;
        }
        return { ...draft.trip, _id: "guest", role: "owner", travelers: draft.travelers, members: [{ user: guest, role: "owner", _id: "guest" }] };
    }
    if (resource === "days") {
        if (!id) return days(draft);
        if (child === "activities") return updateList(draft.activities, method, null, {
            ...values, tripDay: id, order: draft.activities.length, createdBy: guest, createdAt: new Date().toISOString(),
        });
    }
    if (resource === "activities") {
        if (id === "reorder") {
            for (const { activityId, tripDayId, order } of values.activities) {
                updateList(draft.activities, method, activityId, { tripDay: tripDayId, order });
            }
            return;
        }
        return updateList(draft.activities, method, id, { ...values, updatedBy: guest, editedAt: new Date().toISOString() });
    }
    if (resource === "budget") {
        if (values) draft.budget = values;
        const spent = draft.expenses.reduce((sum, e) => sum + Math.round(e.amount * 100), 0);
        return { ...draft.budget, expenses: draft.expenses, totalSpent: spent / 100,
            remaining: (Math.round((draft.budget?.totalBudget || 0) * 100) - spent) / 100 };
    }
    if (resource === "checklists" && child === "items") {
        const checklist = draft.checklists.find(list => list._id === id);
        updateList(checklist.items, method, itemId, values);
        return checklist;
    }
    if (["reservations", "expenses", "checklists", "travelers"].includes(resource)) {
        if (method === "GET") return draft[resource];
        if (resource === "checklists" && method === "POST") values.items = [];
        const item = updateList(draft[resource], method, id, values);
        if (resource === "expenses" && item.category !== "transport") delete item.transportType;
        return item;
    }
    throw new Error("Sign up to use this feature.");
}

export function guestSession(id) {
    return {
        guest: true,
        async request(url, options) {
            const prefix = "/api/trips/guest";
            if (!url.startsWith(prefix)) throw new Error("This action requires an account.");
            const path = url.slice(prefix.length + 1);
            const run = draft => {
                if (draft?.id !== id || draft.importing) throw new Error("Your guest trip has changed. Refresh to continue.");
                return guestRequest(draft, path, options);
            };
            if (!options?.method) return { data: run(await getGuestTrip()) };
            let data;
            await transact(draft => {
                data = run(draft);
                if (new Blob([JSON.stringify(draft)]).size > 2_000_000) {
                    throw new Error("This guest trip is full. Save it to an account to keep adding plans.");
                }
                return draft;
            });
            return { data };
        },
    };
}
