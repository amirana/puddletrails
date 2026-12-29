import mongoose from "mongoose";
import TripMember from "../../modules/trip/tripmember.model.js";
import Trip from "../../modules/trip/trip.model.js";
import ApiError from "../utils/api-error.js";

export async function loadMembership(req, res, next) {
    const { tripId, memberId } = req.params;
    if (!mongoose.isObjectIdOrHexString(tripId) ||
        (memberId !== undefined && !mongoose.isObjectIdOrHexString(memberId))) {
        throw ApiError.badRequest("Invalid trip or member ID");
    }

    const membership = await TripMember.findOne({ trip: tripId, user: req.user.id }).select("role");
    if (!membership) throw ApiError.forbidden("You do not have access to this trip");
    // Owner privileges require agreement between the roster and the trip.
    const owner = membership.role === "owner" ? req.user.id : { $ne: req.user.id };
    if (!await Trip.exists({ _id: tripId, owner })) {
        throw ApiError.forbidden("You do not have access to this trip");
    }
    req.membership = membership;
    next();
}

export const requireRole = (...allowedRoles) => (req, res, next) => {
    if (!allowedRoles.includes(req.membership?.role)) {
        throw ApiError.forbidden("You do not have permission to perform this action");
    }
    next();
};
