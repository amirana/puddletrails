import Trip from "./trip.model.js";
import TripMember from "./tripmember.model.js";
import { reserveInvitation, releaseCooldown } from "./invitation-limit.js";
import Invitation from "./tripinvitation.model.js";
import User from "../auth/auth.model.js";
import crypto from "crypto";
import ApiError from "../../common/utils/api-error.js";
import { EmailDeliveryError, sendInvitationEmail } from "../../common/config/email.js";
import { deleteExpensesForTrip } from "../budget/budget.service.js";
import { deleteChecklistsForTrip } from "../checklist/checklist.service.js";
import { deleteReservationsForTrip } from "../reservation/reservation.service.js";
import {
    assertDateChangeKeepsActivities,
    deleteTripDays,
    syncTripDays,
} from "../itinerary/itinerary.service.js";

const createTrip = async (tripData, userId) => {
    const trip = await Trip.create({
        title: tripData.title,
        destination: tripData.destination,
        startDate: tripData.startDate,
        endDate: tripData.endDate,
        description: tripData.description,
        owner: userId,
    });

    await TripMember.create({
        trip: trip._id,
        user: userId,
        role: "owner",
    });

    await syncTripDays(trip);

    return trip;
};

const getTrips = async (userId) => {
    const memberships = await TripMember.find({ user: userId }).select("trip role");
    const roles = new Map(memberships.map(member => [String(member.trip), member.role]));
    const trips = await Trip.find({ _id: { $in: memberships.map(member => member.trip) } })
        .select("-travelers");

    return trips.flatMap(trip => {
        const role = roles.get(String(trip._id));
        if (trip.owner.equals(userId) !== (role === "owner")) return [];
        return [{ ...trip.toObject(), role }];
    });
};

const getTrip = async (tripId, userId) => {
    const trip = await Trip.findOne({
        _id: tripId,
    });

    if (!trip) {
        throw ApiError.notFound("Trip not found");
    }

    const member = await TripMember.findOne({
        trip: tripId,
        user: userId,
    });

    const owner = trip.owner.equals(userId);
    if (!member || owner !== (member.role === "owner")) {
        throw ApiError.forbidden("You do not have access to this trip");
    }

    const members = await TripMember.find({ trip: tripId })
        .select("role user")
        .populate("user", owner ? "firstName lastName email avatar" : "firstName lastName avatar")
        .sort({ createdAt: 1 });
    const memberIds = new Set(members.map((membership) => String(membership._id)));

    return {
        ...trip.toObject(),
        role: member.role,
        members,
        ...(owner && {
            pendingInvitations: await Invitation.find({
                trip: tripId, status: "pending", expiresAt: { $gt: new Date() },
            }).select("email role travelerId expiresAt"),
        }),
        // Acceptance can finish between the trip read and the membership read.
        travelers: trip.travelers.filter((traveler) => !memberIds.has(String(traveler._id))),
    };
};

const utcDay = (value) => {
    const date = new Date(value);
    return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
};

const assertChangedTripDatesAreNotPast = (trip, tripData) => {
    const now = new Date();
    const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    for (const field of ["startDate", "endDate"]) {
        if (tripData[field] && utcDay(tripData[field]) !== utcDay(trip[field]) && utcDay(tripData[field]) < today) {
            throw ApiError.badRequest(`${field === "startDate" ? "Start" : "End"} date cannot be before today`);
        }
    }
};

const updateTrip = async (tripId, tripData) => {
    const trip = await Trip.findById(tripId);
    if (!trip) throw ApiError.notFound("Trip not found");
    const { confirmCommentDeletion, ...tripUpdates } = tripData;
    assertChangedTripDatesAreNotPast(trip, tripUpdates);

    await assertDateChangeKeepsActivities(
        trip,
        tripData.startDate ?? trip.startDate,
        tripData.endDate ?? trip.endDate,
        confirmCommentDeletion,
    );

    const updatedTrip = await Trip.findOneAndUpdate(
        {
            _id: tripId,
        },
        tripUpdates,
        {
            returnDocument: "after",
            runValidators: true,
        },
    );

    if (updatedTrip === null) {
        throw ApiError.notFound("Trip not found");
    }

    await syncTripDays(updatedTrip);

    return updatedTrip;
};

const updateTripMember = async (tripId, memberId, role) => {
    if (!["editor", "viewer"].includes(role)) {
        throw ApiError.badRequest("Member role must be editor or viewer");
    }

    const member = await TripMember.findOne({ _id: memberId, trip: tripId });
    if (!member) throw ApiError.notFound("Trip member not found");
    if (member.role === "owner") {
        throw ApiError.forbidden("The trip owner role cannot be changed");
    }

    member.role = role;
    await member.save();
    return member.populate("user", "firstName lastName email avatar");
};

const removeMembership = (trip, filter) => Trip.db.transaction(async (session) => {
    const member = await TripMember.findOne({ trip, ...filter }).session(session);
    if (!member) throw ApiError.notFound("Trip membership not found");
    if (member.role === "owner") throw ApiError.forbidden("The trip owner cannot leave or be removed");

    const user = await User.findById(member.user).select("email").session(session);
    if (user) await Invitation.deleteOne({ trip, email: user.email }, { session });
    await member.deleteOne({ session });
    return member;
});

const removeTripMember = (trip, memberId) => removeMembership(trip, { _id: memberId });
const leaveTrip = (trip, user) => removeMembership(trip, { user });

const addTraveler = async (tripId, name) => {
    const trip = await Trip.findByIdAndUpdate(
        tripId,
        { $push: { travelers: { name } } },
        { returnDocument: "after", runValidators: true },
    );
    if (!trip) throw ApiError.notFound("Trip not found");
    return trip.travelers.at(-1);
};

const updateTraveler = async (tripId, travelerId, name) => {
    const trip = await Trip.findOneAndUpdate(
        { _id: tripId, "travelers._id": travelerId },
        { $set: { "travelers.$.name": name } },
        { returnDocument: "after", runValidators: true },
    );
    if (!trip) throw ApiError.notFound("Traveler not found");
    return trip.travelers.id(travelerId);
};

const pullTraveler = async (tripId, travelerId, session) => {
    const result = await Trip.updateOne(
        { _id: tripId, "travelers._id": travelerId },
        { $pull: { travelers: { _id: travelerId } } },
        { session },
    );
    if (!result.matchedCount) throw ApiError.notFound("Traveler not found");
    await Invitation.deleteMany({ trip: tripId, travelerId, status: "pending" }, { session });
};

const removeTraveler = (tripId, travelerId) =>
    Trip.db.transaction((session) => pullTraveler(tripId, travelerId, session));

const deleteTrip = async (tripId) => {
    const deletedTrip = await Trip.db.transaction(async (session) => {
        const trip = await Trip.findByIdAndDelete(tripId, { session });
        if (!trip) throw ApiError.notFound("Trip not found");
        await Invitation.deleteMany({ trip: tripId }, { session });
        await TripMember.deleteMany({ trip: tripId }, { session });
        return trip;
    });

    await deleteTripDays(tripId);
    await deleteExpensesForTrip(tripId);
    await deleteChecklistsForTrip(tripId);
    await deleteReservationsForTrip(tripId);

    return deletedTrip;
};

const hashToken = (token) =>
    crypto.createHash("sha256").update(token).digest("hex");

const issueInvitation = async (tripId, owner, details, resendId) => {
    const token = crypto.randomBytes(32).toString("hex");
    const hash = hashToken(token);
    const delivery = crypto.randomUUID();
    const { invitation, title, previous } = await Trip.db.transaction(async (session) => {
        // Serialize invitations for the same traveler, even across different emails.
        const trip = await Trip.findOneAndUpdate(
            { _id: tripId, owner }, { $inc: { __v: 1 } }, { session, timestamps: false },
        );
        if (!trip) throw ApiError.notFound("Trip not found");

        const previous = await Invitation.findOne({
            trip: tripId, ...(resendId ? { _id: resendId, status: "pending" } : { email: details.email }),
        }).select("+token").session(session).lean();
        if (resendId && !previous) throw ApiError.notFound("Invitation is no longer pending");

        const { email, role, travelerId } = details ?? previous;
        const user = await User.findOne({ email }).select("_id").session(session);
        if (user && (trip.owner.equals(user._id) || await TripMember.exists({ trip: tripId, user: user._id }).session(session))) {
            throw ApiError.conflict("This person already has access to the trip");
        }
        const now = new Date();
        if (!resendId && previous?.status === "pending" && previous.expiresAt > now) {
            throw ApiError.conflict("Invitation already pending. Resend it from People.");
        }
        if (travelerId) {
            if (!trip.travelers.id(travelerId)) throw ApiError.notFound("Traveler not found");
            if (await Invitation.exists({
                trip: tripId, travelerId, email: { $ne: email }, status: "pending", expiresAt: { $gt: now },
            }).session(session)) throw ApiError.conflict("This traveler already has a pending invitation");
        }

        await reserveInvitation(owner, email, delivery, now, session);
        const expiresAt = new Date(now.getTime() + 7 * 86400000);
        if (previous) await Invitation.deleteOne({ _id: previous._id }, { session });
        const [record] = await Invitation.create([{
            // Use an unpredictable record ID for the auth return path.
            _id: crypto.randomBytes(12).toString("hex"),
            trip: tripId, email, role, travelerId, token: hash, expiresAt,
        }], { session });
        const invitation = record.toObject();
        delete invitation.token;
        return { invitation, title: trip.title, previous };
    });

    try {
        await sendInvitationEmail(invitation.email, token, title, invitation.role);
    } catch (error) {
        const reason = error instanceof EmailDeliveryError ? error.message
            : error?.code === "ERR_INVALID_URL" ? "Invalid client URL" : "Unexpected delivery error";
        console.error("Invitation email failed", reason);
        // Never undo an acceptance, revocation or newer resend during delivery.
        await Trip.db.transaction(async (session) => {
            await releaseCooldown(invitation.email, delivery, session);
            const result = await Invitation.deleteOne({ token: hash, status: "pending" }, { session });
            if (result.deletedCount && resendId) await Invitation.create([previous], { session });
        });
        throw new ApiError(502, "Could not send the invitation. Please try again.");
    }
    return { invitation };
};

const createInvitation = (tripId, email, role, owner, travelerId) =>
    issueInvitation(tripId, owner, { email: email.trim().toLowerCase(), role, travelerId });

const resendInvitation = (tripId, invitationId, owner) =>
    issueInvitation(tripId, owner, null, invitationId);

const revokeInvitation = async (trip, invitationId) => {
    const result = await Invitation.deleteOne({ _id: invitationId, trip, status: "pending" });
    if (!result.deletedCount) throw ApiError.notFound("Invitation is no longer pending");
};

// Exchange the emailed secret once per visit. The ID only selects a record,
// never authorizes access, and changes whenever the owner replaces the link.
export const resolveInvitation = async token => {
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) {
        throw ApiError.badRequest("Invalid invitation link");
    }
    const match = await Invitation.exists({ token: hashToken(token) });
    if (!match) throw ApiError.notFound("Invitation unavailable");
    return { invitationId: match._id };
};

const lookupInvitation = async (token, userId, session) => {
    // Keep original email links and existing API clients working.
    if (!/^(?:[a-f0-9]{24}|[a-f0-9]{64})$/.test(token)) {
        throw ApiError.notFound("This invitation is no longer available");
    }
    const filter = /^[a-f0-9]{24}$/.test(token) ? { _id: token } : { token: hashToken(token) };
    const invitation = await Invitation.findOne(filter).session(session);
    if (!invitation) {
        throw ApiError.notFound("This invitation is no longer available");
    }
    const user = await User.findById(userId).select("email isVerified").session(session);
    if (!user?.isVerified || invitation.email !== user.email) {
        throw ApiError.forbidden("Sign in with the email address that received this invitation");
    }
    const trip = await Trip.findById(invitation.trip).select("title owner travelers._id").session(session);
    if (!trip || (invitation.status === "pending" && invitation.travelerId && !trip.travelers.id(invitation.travelerId))) {
        throw ApiError.notFound("This invitation is no longer available");
    }
    const member = trip.owner.equals(userId) || await TripMember.exists({ trip: trip._id, user: userId }).session(session);
    return { invitation, title: trip.title, member };
};

const getInvitation = async (token, userId) => {
    const { invitation, title, member } = await lookupInvitation(token, userId);
    const { status, trip, role, expiresAt } = invitation;
    if (status === "accepted" && !member) throw ApiError.notFound("Invitation unavailable");
    const expired = status === "pending" && expiresAt <= new Date();
    if (!member && (expired || status === "declined")) {
        return { status: expired ? "expired" : "declined" };
    }
    return { title, trip, role, expiresAt, status: member ? "accepted" : status };
};

const respond = (token, userId, status) => Trip.db.transaction(async (session) => {
    const { invitation: current, member: existing } = await lookupInvitation(token, userId, session);
    if (existing) throw ApiError.conflict("Already a member");
    const invitation = await Invitation.findOneAndUpdate(
        { _id: current._id, status: "pending", expiresAt: { $gt: new Date() } },
        { status }, { session, returnDocument: "after" },
    );
    if (!invitation) throw ApiError.conflict("This invitation has expired or was already answered");
    if (status === "declined") return { invitation };

    const { trip, travelerId, role } = invitation;
    // Preserve the roster identity when a name-only traveler joins.
    if (travelerId) await pullTraveler(trip, travelerId, session);
    const [member] = await TripMember.create([{ _id: travelerId, trip, user: userId, role }], { session });
    return { member, invitation };
});

const acceptInvitation = async (token, userId) => {
    try {
        return await respond(token, userId, "accepted");
    } catch (error) {
        if (error.code === 11000) throw ApiError.conflict("This account already has access to the trip");
        throw error;
    }
};

const declineInvitation = (token, userId) => respond(token, userId, "declined");

export {
    createTrip,
    getTrips,
    getTrip,
    updateTrip,
    updateTripMember,
    removeTripMember,
    leaveTrip,
    addTraveler,
    updateTraveler,
    removeTraveler,
    deleteTrip,
    createInvitation,
    resendInvitation,
    revokeInvitation,
    getInvitation,
    acceptInvitation,
    declineInvitation,
};
