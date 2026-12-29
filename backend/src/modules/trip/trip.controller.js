import * as tripService from "../trip/trip.service.js";
import ApiResponse from "../../common/utils/api-response.js";

import { importTrip } from "./import-trip.service.js";

export const importGuestTrip = async (req, res) => {
    const trip = await importTrip(req.body, req.user.id);
    ApiResponse.created(res, "Guest trip saved", trip);
};

const createTrip = async (req, res) => {
    const trip = await tripService.createTrip(req.body, req.user.id);

    ApiResponse.created(res, "Trip created successfully", trip);
};

const getTrips = async (req, res) => {
    const trips = await tripService.getTrips(req.user.id);

    ApiResponse.ok(res, "Trips fetched successfully", trips);
};

const getTrip = async (req, res) => {
    const trip = await tripService.getTrip(req.params.tripId, req.user.id);

    ApiResponse.ok(res, "Trip fetched successfully", trip);
};

const updateTrip = async (req, res) => {
    const updatedTrip = await tripService.updateTrip(
        req.params.tripId,
        req.body,
    );

    ApiResponse.ok(res, "Trip updated successfully", updatedTrip);
};

const updateTripMember = async (req, res) => {
    const member = await tripService.updateTripMember(
        req.params.tripId,
        req.params.memberId,
        req.body?.role,
    );
    ApiResponse.ok(res, "Trip member role updated", member);
};

const removeTripMember = async (req, res) => {
    await tripService.removeTripMember(req.params.tripId, req.params.memberId);
    ApiResponse.ok(res, "Trip member removed");
};

const leaveTrip = async (req, res) => {
    await tripService.leaveTrip(req.params.tripId, req.user.id);
    ApiResponse.ok(res, "You left the trip");
};

const addTraveler = async (req, res) => {
    const traveler = await tripService.addTraveler(req.params.tripId, req.body.name);
    ApiResponse.created(res, "Traveler added", traveler);
};

const updateTraveler = async (req, res) => {
    const traveler = await tripService.updateTraveler(
        req.params.tripId,
        req.params.travelerId,
        req.body.name,
    );
    ApiResponse.ok(res, "Traveler updated", traveler);
};

const removeTraveler = async (req, res) => {
    await tripService.removeTraveler(req.params.tripId, req.params.travelerId);
    ApiResponse.ok(res, "Traveler removed");
};

const deleteTrip = async (req, res) => {
    const deletedTrip = await tripService.deleteTrip(
        req.params.tripId,
        req.user.id,
    );

    ApiResponse.ok(res, "Trip deleted successfully", deletedTrip);
};

const tripInvitation = async (req, res) => {
    const invitation = await tripService.createInvitation(
        req.params.tripId,
        req.body.email,
        req.body.role,
        req.user.id,
        req.body.travelerId,
    );

    ApiResponse.ok(res, "Trip invitation sent", invitation);
};

const resendInvitation = async (req, res) => {
    const { tripId, invitationId } = req.params;
    const result = await tripService.resendInvitation(tripId, invitationId, req.user.id);
    ApiResponse.ok(res, "Invitation resent", result);
};

const revokeInvitation = async (req, res) => {
    await tripService.revokeInvitation(req.params.tripId, req.params.invitationId);
    ApiResponse.ok(res, "Invitation revoked");
};

export const resolveInvitation = async (req, res) => {
    const reference = await tripService.resolveInvitation(req.body?.token);
    ApiResponse.ok(res, "Invitation located", reference);
};

const getInvitation = async (req, res) => {
    const invitation = await tripService.getInvitation(
        req.params.token,
        req.user.id,
    );

    ApiResponse.ok(res, "Trip invitation fetched", invitation);
};

const acceptInvitation = async (req, res) => {
    const result = await tripService.acceptInvitation(
        req.params.token,
        req.user.id,
    );

    ApiResponse.ok(res, "Trip invitation accepted", { member: { trip: result.member.trip, role: result.member.role } });
};

const declineInvitation = async (req, res) => {
    await tripService.declineInvitation(
        req.params.token,
        req.user.id,
    );

    ApiResponse.ok(res, "Trip invitation declined");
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
    tripInvitation,
    resendInvitation,
    revokeInvitation,
    getInvitation,
    acceptInvitation,
    declineInvitation,
};
