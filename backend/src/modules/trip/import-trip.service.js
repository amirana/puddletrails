import mongoose from "mongoose";
import Trip from "./trip.model.js";
import TripMember from "./tripmember.model.js";
import TripDay from "../itinerary/trip-day.model.js";
import Activity from "../itinerary/activity.model.js";
import Reservation from "../reservation/reservation.model.js";
import Checklist from "../checklist/checklist.model.js";
import Expense from "../budget/expense.model.js";
import { toMinorUnits } from "../budget/budget.service.js";
import { validateTimeRange } from "../itinerary/activity.service.js";
import ApiError from "../../common/utils/api-error.js";

export function validateDraft(draft) {
    const { startDate, endDate } = draft.trip;
    const count = (endDate - startDate) / 86400000 + 1;
    if (!Number.isInteger(count) || count < 1 || count > 366) throw ApiError.badRequest("Invalid guest trip dates");
    if (!draft.budget && draft.expenses.length) throw ApiError.badRequest("Missing trip budget");
    const currency = draft.budget?.currency;
    for (const activity of draft.activities) {
        validateTimeRange(activity.startTime, activity.endTime);
        if (activity.tripDay > count) throw ApiError.badRequest("Invalid activity day");
    }
    if (draft.reservations.some(item => item.tripDayId > count)) throw ApiError.badRequest("Invalid booking day");
    toMinorUnits(draft.budget?.totalBudget ?? 0, currency);
    for (const expense of draft.expenses) toMinorUnits(expense.amount, currency);
    return count;
}

export async function saveDraft(draft, owner, session) {
    const count = validateDraft(draft);
    const currency = draft.budget?.currency;
    const trip = new Trip({
        ...draft.trip, owner, guestImportId: draft.id, travelers: draft.travelers, currency,
        totalBudgetMinorUnits: toMinorUnits(draft.budget?.totalBudget ?? 0, currency),
    });
    const days = Array.from({ length: count }, (_, index) => new TripDay({
        trip: trip._id, dayNumber: index + 1, date: new Date(draft.trip.startDate.getTime() + index * 86400000),
    }));
    const activities = draft.activities.map(activity => ({
        ...activity, trip: trip._id, tripDay: days[activity.tripDay - 1]._id, createdBy: owner,
    }));
    const reservations = draft.reservations.map(item => ({
        ...item, trip: trip._id, tripDayId: item.tripDayId ? days[item.tripDayId - 1]._id : null,
    }));
    const expenses = draft.expenses.map(({ amount, ...item }) => ({
        ...item, trip: trip._id, amountMinorUnits: toMinorUnits(amount, currency),
    }));

    await trip.save({ session });
    await TripMember.create([{ trip: trip._id, user: owner, role: "owner" }], { session });
    await TripDay.insertMany(days, { session });
    await Activity.insertMany(activities, { session });
    await Reservation.insertMany(reservations, { session });
    await Checklist.insertMany(draft.checklists.map(item => ({ ...item, trip: trip._id })), { session });
    await Expense.insertMany(expenses, { session });
    return { _id: trip._id };
}

export async function importTrip(draft, owner) {
    const key = { owner, guestImportId: draft.id };
    const existing = await Trip.exists(key);
    if (existing) return existing;

    try {
        return await mongoose.connection.transaction(session => saveDraft(draft, owner, session));
    } catch (error) {
        // Two tabs may try to claim the same draft at once.
        if (error.code === 11000) {
            const saved = await Trip.exists(key);
            if (saved) return saved;
        }
        throw error;
    }
}
