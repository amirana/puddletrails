const createDayComment = (tripId, dayId, comment, session) =>
    session.request(`/api/trips/${tripId}/days/${dayId}/comments`, {
        method: "POST",
        body: JSON.stringify(comment),
    });

const updateDayComment = (tripId, commentId, text, session) =>
    session.request(`/api/trips/${tripId}/comments/${commentId}`, {
        method: "PATCH",
        body: JSON.stringify({ text }),
    });

const deleteDayComment = (tripId, commentId, session) =>
    session.request(`/api/trips/${tripId}/comments/${commentId}`, { method: "DELETE" });

export { createDayComment, updateDayComment, deleteDayComment };
