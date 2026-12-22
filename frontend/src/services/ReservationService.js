const getReservations = (tripId, session) => session.request(`/api/trips/${tripId}/reservations`);
const createReservation = (tripId, data, session) => session.request(`/api/trips/${tripId}/reservations`, {
    method: "POST", body: JSON.stringify(data),
});
const updateReservation = (tripId, reservationId, data, session) => session.request(`/api/trips/${tripId}/reservations/${reservationId}`, {
    method: "PATCH", body: JSON.stringify(data),
});
const deleteReservation = (tripId, reservationId, session) => session.request(`/api/trips/${tripId}/reservations/${reservationId}`, { method: "DELETE" });
const uploadReservationAttachment = (tripId, reservationId, file, session) => {
    const body = new FormData();
    body.append("attachment", file);
    return session.request(`/api/trips/${tripId}/reservations/${reservationId}/attachments`, { method: "POST", body });
};
const deleteReservationAttachment = (tripId, reservationId, attachmentId, session) =>
    session.request(`/api/trips/${tripId}/reservations/${reservationId}/attachments/${attachmentId}`, { method: "DELETE" });

export {
    getReservations,
    createReservation,
    updateReservation,
    deleteReservation,
    uploadReservationAttachment,
    deleteReservationAttachment,
};
