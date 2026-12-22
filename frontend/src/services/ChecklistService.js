const getChecklists = (tripId, session) => session.request(`/api/trips/${tripId}/checklists`);
const createChecklist = (tripId, data, session) => session.request(`/api/trips/${tripId}/checklists`, {
    method: "POST", body: JSON.stringify(data),
});
const updateChecklist = (tripId, checklistId, data, session) => session.request(`/api/trips/${tripId}/checklists/${checklistId}`, {
    method: "PATCH", body: JSON.stringify(data),
});
const deleteChecklist = (tripId, checklistId, session) => session.request(`/api/trips/${tripId}/checklists/${checklistId}`, { method: "DELETE" });
const createChecklistItem = (tripId, checklistId, text, session) => session.request(`/api/trips/${tripId}/checklists/${checklistId}/items`, {
    method: "POST", body: JSON.stringify({ text }),
});
const updateChecklistItem = (tripId, checklistId, itemId, updates, session) => session.request(`/api/trips/${tripId}/checklists/${checklistId}/items/${itemId}`, {
    method: "PATCH", body: JSON.stringify(updates),
});
const deleteChecklistItem = (tripId, checklistId, itemId, session) => session.request(`/api/trips/${tripId}/checklists/${checklistId}/items/${itemId}`, { method: "DELETE" });

export { getChecklists, createChecklist, updateChecklist, deleteChecklist, createChecklistItem, updateChecklistItem, deleteChecklistItem };
