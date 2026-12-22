const createActivity = (tripId, dayId, activity, session) =>
    session.request(`/api/trips/${tripId}/days/${dayId}/activities`, {
        method: "POST",
        body: JSON.stringify(activity),
    });

const updateActivity = (tripId, activityId, activity, session) =>
    session.request(`/api/trips/${tripId}/activities/${activityId}`, {
        method: "PATCH",
        body: JSON.stringify(activity),
    });

const deleteActivity = (tripId, activityId, session) =>
    session.request(`/api/trips/${tripId}/activities/${activityId}`, {
        method: "DELETE",
    });

const reorderActivities = (tripId, activities, session) =>
    session.request(`/api/trips/${tripId}/activities/reorder`, {
        method: "PATCH",
        body: JSON.stringify({ activities }),
    });

export { createActivity, updateActivity, deleteActivity, reorderActivities };
