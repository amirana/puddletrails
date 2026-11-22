import Trip from "./trip.model.js";
import TripMember from "./tripmember.model.js";
import tripInvitation from "./tripinvitation.model.js";
import User from "../auth/auth.model.js";
import crypto from "crypto";
import ApiError from "../../common/utils/api-error.js";
import { sendInvitationEmail } from "../../common/config/email.js";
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
    const memberships = await TripMember.find({
        user: userId,
    });

    const tripIds = memberships.map((member) => member.trip);

    const trips = await Trip.find({
        $or: [{ owner: userId }, { _id: { $in: tripIds } }],
    }).select("-travelers");

    return trips.map((trip) => {
        const membership = memberships.find(
            (member) => member.trip.toString() === trip._id.toString(),
        );

        return {
            ...trip.toObject(),
            role: membership?.role,
        };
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

    if (trip.owner.toString() !== userId.toString() && !member) {
        throw ApiError.unAuthorized("You do not have access to this trip");
    }

    const members = await TripMember.find({ trip: tripId })
        .populate("user", "firstName lastName email avatar")
        .sort({ createdAt: 1 });
    const memberIds = new Set(members.map((membership) => String(membership._id)));

    return {
        ...trip.toObject(),
        role: trip.owner.toString() === userId.toString() ? "owner" : member.role,
        members,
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

const removeTripMember = async (tripId, memberId) => {
    const member = await TripMember.findOne({ _id: memberId, trip: tripId });
    if (!member) throw ApiError.notFound("Trip member not found");
    if (member.role === "owner") {
        throw ApiError.forbidden("The trip owner cannot be removed");
    }

    await member.deleteOne();
    return member;
};

const leaveTrip = async (tripId, userId) => {
    const member = await TripMember.findOne({ trip: tripId, user: userId });
    if (!member) throw ApiError.notFound("Trip membership not found");
    if (member.role === "owner") {
        throw ApiError.forbidden("The trip owner cannot leave their trip");
    }

    await member.deleteOne();
    return member;
};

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

const removeTraveler = async (tripId, travelerId, session) => {
    const result = await Trip.updateOne(
        { _id: tripId, "travelers._id": travelerId },
        { $pull: { travelers: { _id: travelerId } } },
        { session },
    );
    if (!result.matchedCount) throw ApiError.notFound("Traveler not found");
};

const deleteTrip = async (tripId) => {
    const deletedTrip = await Trip.findByIdAndDelete(tripId);

    if (!deletedTrip) {
        throw ApiError.notFound("Trip not found");
    }

    await deleteTripDays(tripId);
    await deleteExpensesForTrip(tripId);
    await deleteChecklistsForTrip(tripId);
    await deleteReservationsForTrip(tripId);

    return deletedTrip;
};

const hashToken = (token) =>
    crypto.createHash("sha256").update(token).digest("hex");

const createInvitation = async (tripId, email, role, userId, travelerId) => {
    const token = crypto.randomBytes(32).toString("hex");
    const trip = await Trip.findOne({
        _id: tripId,
        owner: userId,
    });

    try {
        if (!trip) {
            throw ApiError.notFound("Trip not found");
        }
        if (travelerId && !trip.travelers.id(travelerId)) {
            throw ApiError.notFound("Traveler not found");
        }

        const hashedToken = hashToken(token);

        const invitation = await tripInvitation.create({
            trip: tripId,
            email,
            role,
            travelerId,
            token: hashedToken,
            expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
        });

        try {
            await sendInvitationEmail(email, token, trip.title, role);
        } catch (error) {
            if (travelerId) {
                await tripInvitation.deleteOne({ _id: invitation._id, status: "pending" });
            }
            throw error;
        }

        const invitationData = invitation.toObject();

        delete invitationData.token;

        return {
            invitation: invitationData,
            token,
        };
    } catch (error) {
        if (error.code === 11000) {
            throw ApiError.conflict(
                "An invitation has already been sent to this email.",
            );
        }

        throw error;
    }
};

const getInvitation = async (token, userId) => {
    const hashedToken = hashToken(token);

    const invitation = await tripInvitation.findOne({
        token: hashedToken,
    });

    const user = await User.findById(userId);

    if (!invitation) {
        throw ApiError.notFound("Trip invitation not found");
    }

    if (!user) {
        throw ApiError.notFound("User not found");
    }

    if (invitation.email !== user.email) {
        throw ApiError.unAuthorized("Unauthorized access");
    }

    return {
        status: invitation.status,
        trip: invitation.trip,
        role: invitation.role,
        expiresAt: invitation.expiresAt,
    };
};

const acceptInvitation = async (token, userId) => {
    const hashedToken = hashToken(token);
    const invitation = await tripInvitation.findOne({ token: hashedToken });
    const user = await User.findById(userId);
    const now = Date.now();

    if (!invitation) {
        throw ApiError.notFound("Trip invitation not found");
    }

    if (!user) {
        throw ApiError.notFound("User not found");
    }

    if (invitation.status === "accepted") {
        throw ApiError.badRequest("Invitation has already been accepted");
    }

    if (invitation.expiresAt < now) {
        throw ApiError.notFound("Trip invitation expired");
    }

    if (invitation.email !== user.email) {
        throw ApiError.unAuthorized("Unauthorized access");
    }

    const membership = {
        trip: invitation.trip,
        user: userId,
        role: invitation.role,
    };

    if (invitation.travelerId) {
        try {
            return await Trip.db.transaction(async (session) => {
                const updatedInvitation = await tripInvitation.findOneAndUpdate(
                    { _id: invitation._id, status: "pending", expiresAt: { $gt: new Date() } },
                    { status: "accepted" },
                    { session, returnDocument: "after" },
                );
                if (!updatedInvitation) throw ApiError.badRequest("Invitation is no longer pending");

                await removeTraveler(invitation.trip, invitation.travelerId, session);
                // Keep the roster identity when the name-only entry becomes a member.
                const [member] = await TripMember.create(
                    [{ ...membership, _id: invitation.travelerId }],
                    { session },
                );
                return { member, invitation: updatedInvitation };
            });
        } catch (error) {
            if (error.code === 11000) throw ApiError.conflict("This account already has access to the trip");
            throw error;
        }
    }

    const member = await TripMember.create(membership);

    const updatedInvitation = await tripInvitation.findByIdAndUpdate(
        invitation._id,
        {
            status: "accepted",
        },
        {
            returnDocument: "after",
        },
    );

    return {
        member,
        invitation: updatedInvitation,
    };
};

const declineInvitation = async (token, userId) => {
    const hashedToken = hashToken(token);
    const invitation = await tripInvitation.findOne({ token: hashedToken });
    const user = await User.findById(userId);
    const now = Date.now();

    if (!invitation) {
        throw ApiError.notFound("Trip invitation not found");
    }

    if (!user) {
        throw ApiError.notFound("User not found");
    }

    if (invitation.status === "declined") {
        throw ApiError.badRequest("Invitation has already been declined");
    }

    if (invitation.expiresAt < now) {
        throw ApiError.notFound("Trip invitation expired");
    }

    if (invitation.email !== user.email) {
        throw ApiError.unAuthorized("Unauthorized access");
    }

    const updatedInvitation = await tripInvitation.findOneAndUpdate(
        { _id: invitation._id, ...(invitation.travelerId && { status: "pending" }) },
        {
            status: "declined",
        },
        {
            returnDocument: "after",
        },
    );
    if (!updatedInvitation) throw ApiError.badRequest("Invitation is no longer pending");

    return {
        invitation: updatedInvitation,
    };
};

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
    getInvitation,
    acceptInvitation,
    declineInvitation,
};
