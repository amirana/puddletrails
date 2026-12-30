import { useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, X } from "lucide-react";
import { buttonStyles } from "../ui/buttonStyles.js";
import TripSectionHeading from "./TripSectionHeading.jsx";
import { tripField, tripFormCancel } from "./tripFormStyles.js";
import { invitationProblem, replaceInvitation, travelerName } from "../../services/tripPeople.js";
import {
    leaveTrip, removeTraveler, removeTripMember, resendInvitation, revokeInvitation,
    saveTraveler, sendInvitation, updateTripMember,
} from "../../services/TripService.js";
import posthog, { isPostHogConfigured } from "../../services/posthog.js";

function dialogCopy({ kind, person, invitation }) {
    const name = person && travelerName(person);
    switch (kind) {
        case "signup":
            return { title: "Invite your crew", description: "Sign up and verify your email to save this trip. Then you can send invitations from People." };
        case "name":
            return { title: person ? "Rename traveler" : "Add traveler", description: "A name counts toward the group size without granting access or sending an email.", submit: "Save traveler" };
        case "invite":
            return { title: person ? `Invite ${name}` : "Invite by email", description: person
                ? "When they accept, their account will take the place of this name on the trip."
                : "They’ll get a link to review the invitation. It expires in 7 days.", submit: "Send invite" };
        case "role":
            return { title: "Change role", description: `Choose what ${name} can do on this trip. Changes take effect immediately.`, submit: "Save role" };
        case "remove":
            return { title: `Remove ${name}?`, description: "They’ll lose access to this trip. You can invite them again later.", submit: "Remove member" };
        case "removeName":
            return { title: `Remove ${name}?`, description: invitation ? "This also revokes their pending invitation." : "This removes their name from the traveler count.", submit: "Remove traveler" };
        case "resend":
            return { title: "Resend invitation?", description: `We’ll email a new link to ${invitation.email}. The old link will stop working.`, submit: "Resend invitation" };
        case "revoke":
            return { title: "Revoke invitation?", description: `The link sent to ${invitation.email} will stop working.${person ? " " + name + " will stay on the trip by name only." : ""}`, submit: "Revoke invitation" };
        case "leave":
            return { title: "Leave this trip?", description: "You’ll lose access to the plans. The owner will need to invite you again to rejoin.", submit: "Leave trip" };
    }
}

function requestError({ status, retryAfter }, kind) {
    if (status === 429) {
        const wait = Number.isInteger(retryAfter) && retryAfter > 0
            ? new Date(Date.now() + retryAfter * 1000).toLocaleTimeString()
            : null;
        return wait ? `Invitation limit reached. Try again at ${wait}.` : "Please wait before sending another invitation.";
    }
    if (status === 403) return "You no longer have permission to do this. Refresh the trip to check your access.";
    if (status === 404 || status === 409) return "The list of travelers has changed. Refresh this trip to see the latest members and invitations.";
    if (status === 502 && ["invite", "resend"].includes(kind)) return "We couldn’t send the invitation email. Please try again later.";
    if (status === 400) return "Check the details you entered and try again.";
    return "We couldn’t confirm the change. Check your connection and refresh the trip before trying again.";
}

export default function PeopleDialog({ action, trip, setTrip, session, onClose, onSuccess }) {
    const { kind, person, invitation, tripId } = action;
    const { title, description, submit } = dialogCopy(action);
    const navigate = useNavigate();
    const dialog = useRef(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [sent, setSent] = useState("");
    const [role, setRole] = useState(person?.role || "viewer");

    useLayoutEffect(() => {
        const element = dialog.current;
        element.showModal();
        return () => {
            element.close();
            // Some actions remove the triggering row entirely.
            if (document.activeElement === document.body) {
                document.getElementById("trip-tab-people")?.focus({ preventScroll: true });
            }
        };
    }, []);

    useLayoutEffect(() => {
        const target = sent ? "button[data-done]" : "input:not([type=radio]), input:checked, button[data-cancel]";
        dialog.current.querySelector(target)?.focus();
    }, [sent]);

    function update(change) {
        setTrip(current => current?._id === tripId ? change(current) : current);
    }

    async function save(event) {
        event.preventDefault();
        if (busy) return;
        const fields = new FormData(event.currentTarget);
        const email = fields.get("email")?.trim().toLowerCase();
        const name = fields.get("name")?.trim();
        if (kind === "name" && !name) return setError("Enter a traveler name.");
        if (kind === "invite") {
            const problem = invitationProblem(trip, email);
            if (problem) return setError(problem);
        }
        setBusy(true);
        setError("");
        try {
            if (kind === "invite") {
                const { data } = await sendInvitation(tripId, email, role, session, person?._id);
                update(current => replaceInvitation(current, null, data.invitation));
                setSent(email);
                if (isPostHogConfigured) posthog.capture("trip_invitation_sent", { invited_role: role });
            } else if (kind === "resend" || kind === "revoke") {
                const request = kind === "resend" ? resendInvitation : revokeInvitation;
                const { data } = await request(tripId, invitation._id, session);
                update(current => replaceInvitation(current, invitation._id, data?.invitation));
                onSuccess(kind === "resend" ? "New invitation sent. The previous link is no longer valid." : "Invitation revoked.");
            } else if (kind === "name") {
                const { data } = await saveTraveler(tripId, name, session, person?._id);
                update(current => ({ ...current, travelers: person
                    ? current.travelers.map(item => item._id === person._id ? data : item)
                    : [...(current.travelers ?? []), data] }));
                onSuccess(person ? "Traveler renamed." : "Traveler added by name.");
            } else if (kind === "removeName") {
                await removeTraveler(tripId, person._id, session);
                update(current => ({
                    ...current,
                    travelers: current.travelers.filter(item => item._id !== person._id),
                    pendingInvitations: current.pendingInvitations?.filter(item => item.travelerId !== person._id),
                }));
                onSuccess(invitation ? "Traveler removed and invitation revoked." : "Traveler removed.");
            } else if (kind === "role") {
                const { data } = await updateTripMember(tripId, person._id, role, session);
                update(current => ({ ...current, members: current.members.map(item => item._id === person._id ? data : item) }));
                if (isPostHogConfigured) posthog.capture("trip_member_role_updated", { member_role: role });
                onSuccess(`${travelerName(person)} is now ${role === "editor" ? "an editor" : "a viewer"}.`);
            } else if (kind === "remove") {
                await removeTripMember(tripId, person._id, session);
                update(current => ({ ...current, members: current.members.filter(item => item._id !== person._id) }));
                onSuccess("Member removed from this trip.");
            } else if (kind === "leave") {
                await leaveTrip(tripId, session);
                if (isPostHogConfigured) posthog.capture("trip_left");
                navigate("/dashboard", { replace: true });
            }
        } catch (failure) {
            setError(requestError(failure, kind));
        } finally {
            setBusy(false);
        }
    }

    function close() {
        if (!busy) onClose();
    }

    return (
        <dialog ref={dialog} aria-labelledby="people-dialog-title"
            onCancel={event => { event.preventDefault(); close(); }}
            onClick={event => { if (event.target === event.currentTarget) close(); }}
            className="m-auto max-h-[calc(100dvh-24px)] w-[min(480px,100%-24px)] max-w-none overflow-y-auto rounded-[26px] font-copy text-[#342019] shadow-xl backdrop:bg-[#342019]/45 backdrop:backdrop-blur-[3px]">
            <div className="space-y-5 bg-[#fffbf2] p-7 wrap-anywhere phone:p-5">
                <TripSectionHeading title={sent ? "Invitation sent" : title} dialogTitleId="people-dialog-title"
                    description={sent ? undefined : description}>
                    <button type="button" onClick={close} disabled={busy} aria-label="Close dialog"
                        className="grid size-11 shrink-0 place-items-center rounded-full bg-[#fff0df] hover:bg-[#ffe2c3]">
                        <X size={19} aria-hidden="true" />
                    </button>
                </TripSectionHeading>
                {sent ? <>
                    <p role="status" className="flex items-start gap-2 text-[#226653]">
                        <Check className="shrink-0" aria-hidden="true" /> We sent a link to {sent}. You can manage it in People.
                    </p>
                    <div className="flex flex-wrap justify-end gap-2">
                        {!person && <button className={tripFormCancel} onClick={() => { setSent(""); setRole("viewer"); }}>Invite another</button>}
                        <button data-done className={buttonStyles()} onClick={close}>Done</button>
                    </div>
                </> : kind === "signup" ? (
                    <Link className={buttonStyles()} to="/signup">Sign up to invite</Link>
                ) : (
                    <form onSubmit={save} className="space-y-5">
                        {kind === "name" && <label className="block text-sm font-bold">Traveler name
                            <input className={tripField} name="name" required maxLength={80} defaultValue={person?.name} disabled={busy} />
                        </label>}
                        {kind === "invite" && <label className="block text-sm font-bold">Email address
                            <input className={tripField} name="email" type="email" autoComplete="off" required maxLength={322}
                                placeholder="name@example.com" disabled={busy} />
                            <span className="mt-2 block text-sm font-normal text-[#65554d]">Members can see the itinerary, budget, bookings and attached files.</span>
                        </label>}
                        {(kind === "invite" || kind === "role") && (
                            <fieldset className="space-y-2" disabled={busy}>
                                <legend className="mb-2 text-sm font-bold">Trip access</legend>
                                {["viewer", "editor"].map(value => (
                                    <label key={value} className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#dfd1c2] bg-white p-3 has-checked:border-[#b73a2a] has-checked:bg-[#fff0df]">
                                        <input className="mt-1 size-4 shrink-0 accent-[#b73a2a]" type="radio" name="role"
                                            value={value} checked={role === value} onChange={() => setRole(value)} />
                                        <span className="text-sm"><strong className="block capitalize">{value}</strong>
                                            {value === "viewer" ? "Can see plans, comment and check off items." : "Can also edit plans, bookings and the budget."}
                                        </span>
                                    </label>
                                ))}
                            </fieldset>
                        )}
                        {error && <p role="alert" className="rounded-xl bg-[#fff0ed] px-4 py-3 text-sm text-[#a33128]">{error}</p>}
                        <div className="flex flex-wrap justify-end gap-2">
                            <button type="button" data-cancel className={tripFormCancel} disabled={busy} onClick={close}>Cancel</button>
                            <button type="submit" className={buttonStyles({ size: "inline" })} disabled={busy || (kind === "role" && role === person.role)}>
                                {busy ? (kind === "invite" || kind === "resend" ? "Sending…" : "Saving…") : submit}
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </dialog>
    );
}
