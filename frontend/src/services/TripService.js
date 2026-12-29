export const createTrip = (data, session) =>
    session.request("/api/trips/", { method: "POST", body: JSON.stringify(data) });

export const getTrip = (tripId, session) =>
    session.request(`/api/trips/${tripId}`);

export const getTripDays = (tripId, session) =>
    session.request(`/api/trips/${tripId}/days`);

export const getTrips = (session) =>
    session.request(`/api/trips`);

export const updateTrip = (tripId, tripData, session) =>
    session.request(`/api/trips/${tripId}`, { method: "PATCH", body: JSON.stringify(tripData) });

export const deleteTrip = (tripId, session) =>
    session.request(`/api/trips/${tripId}`, { method: "DELETE" });

export const updateTripMember = (tripId, memberId, role, session) =>
    session.request(`/api/trips/${tripId}/members/${memberId}`, { method: "PATCH", body: JSON.stringify({ role }) });

export const removeTripMember = (tripId, memberId, session) =>
    session.request(`/api/trips/${tripId}/members/${memberId}`, { method: "DELETE" });

export const leaveTrip = (tripId, session) =>
    session.request(`/api/trips/${tripId}/members/me`, { method: "DELETE" });

export const saveTraveler = (tripId, name, session, travelerId) =>
    session.request(`/api/trips/${tripId}/travelers${travelerId ? `/${travelerId}` : ""}`, { method: travelerId ? "PATCH" : "POST", body: JSON.stringify({ name }) });

export const removeTraveler = (tripId, travelerId, session) =>
    session.request(`/api/trips/${tripId}/travelers/${travelerId}`, { method: "DELETE" });

export const sendInvitation = (tripId, email, role, session, travelerId) =>
    session.request(`/api/trips/${tripId}/invitations`, { method: "POST", body: JSON.stringify({ email, role, travelerId }) });

export const resendInvitation = (tripId, id, session) =>
    session.request(`/api/trips/${tripId}/invitations/${id}/resend`, { method: "POST" });

export const revokeInvitation = (tripId, id, session) =>
    session.request(`/api/trips/${tripId}/invitations/${id}`, { method: "DELETE" });

export const getInvitation = (token, session) =>
    session.request(`/api/trips/invitations/${token}`);

export const acceptInvitation = (token, session) =>
    session.request(`/api/trips/invitations/${token}/accept`, { method: "POST" });

export const declineInvitation = (token, session) =>
    session.request(`/api/trips/invitations/${token}/decline`, { method: "POST" });
