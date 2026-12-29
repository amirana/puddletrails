export function travelerName(person) {
    return person.name || [person.user?.firstName, person.user?.lastName].filter(Boolean).join(" ")
        || person.user?.email || "Traveler";
}

// An invitation linked to a named traveler represents the same person.
// Keep that traveler in the trip total even while their invitation is pending.
export function peopleGroups(trip, now = Date.now()) {
    const travelers = trip.travelers ?? [];
    const byId = new Map(travelers.map(person => [person._id, person]));
    const pending = [];
    if (trip.role === "owner") {
        for (const invitation of trip.pendingInvitations ?? []) {
            if (Date.parse(invitation.expiresAt) <= now) continue;
            const person = byId.get(invitation.travelerId);
            if (invitation.travelerId && !person) continue;
            pending.push({ invitation, person });
            byId.delete(invitation.travelerId);
        }
    }
    return { pending, named: [...byId.values()] };
}

export function invitationProblem(trip, email) {
    const member = trip.members?.find(item => item.user?.email?.toLowerCase() === email);
    if (member?.role === "owner") return "You’re the trip owner. Use another email address.";
    if (member) return "This person already has access. You can change their role in People.";
    if (peopleGroups(trip).pending.some(({ invitation }) => invitation.email === email)) {
        return "An invitation is already pending for this address. You can resend it from People.";
    }
}

export function replaceInvitation(trip, previousId, next) {
    const pendingInvitations = (trip.pendingInvitations ?? []).filter(item =>
        item._id !== previousId && item.email !== next?.email &&
        (!next?.travelerId || item.travelerId !== next.travelerId));
    if (next) pendingInvitations.push(next);
    return { ...trip, pendingInvitations };
}
