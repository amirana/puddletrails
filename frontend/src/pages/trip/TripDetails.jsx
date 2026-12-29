import { lazy, Suspense, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
    ArrowLeft,
    CalendarDays,
    ClipboardList,
    Mail,
    MapPin,
    Pencil,
    Plus,
    ReceiptText,
    Users,
    X,
} from "lucide-react";
import { useForm } from "react-hook-form";
import AuthContext from "../../context/AuthContext.jsx";
import coast from "../../assets/illustration1.webp";
import BrandLink from "../../components/layout/BrandLink.jsx";
import { buttonStyles } from "../../components/ui/buttonStyles.js";
import { AccountControls } from "../../components/layout/AppHeader.jsx";
import Footer from "../../components/layout/Footer.jsx";
import TripSectionHeading from "../../components/trip/TripSectionHeading.jsx";
import TripTravelers from "../../components/trip/TripTravelers.jsx";
import { tripField } from "../../components/trip/tripFormStyles.js";
import posthog, { isPostHogConfigured } from "../../services/posthog.js";
import {
    getTrip as getTripService,
    getTripDays as getTripDaysService,
    leaveTrip as leaveTripService,
    removeTripMember as removeTripMemberService,
    resendInvitation,
    revokeInvitation,
    sendInvitation as sendInvitationService,
    updateTripMember as updateTripMemberService,
} from "../../services/TripService.js";

const EditTripForm = lazy(() => import("./EditTripForm.jsx"));
const TripItinerary = lazy(
    () => import("../../components/trip/TripItinerary.jsx"),
);
const TripBudget = lazy(() => import("../../components/trip/TripBudget.jsx"));
const TripChecklists = lazy(
    () => import("../../components/trip/TripChecklists.jsx"),
);
const TripReservations = lazy(
    () => import("../../components/trip/TripReservations.jsx"),
);

const tripTabs = [
    { id: "itinerary", label: "Itinerary", icon: CalendarDays },
    { id: "details", label: "Trip details", icon: Pencil },
    { id: "budget", label: "Budget", icon: ReceiptText },
    { id: "checklists", label: "Checklists", icon: ClipboardList },
    { id: "reservations", label: "Bookings", icon: MapPin },
    { id: "people", label: "People", icon: Users },
];

function travelerName(member) {
    return member.name || [member.user?.firstName, member.user?.lastName].filter(Boolean).join(" ")
        || member.user?.email || "Traveler";
}

function TravelerAvatar({ member }) {
    const name = travelerName(member);
    const style = "grid size-[36px] shrink-0 place-items-center rounded-full border-2 border-white bg-[#ffe1d6] object-cover text-[12px] font-bold text-[#943528]";
    if (member.user?.avatar) return <img className={style} src={member.user.avatar} alt={name} title={name} />;
    const initials = name.split(/[\s._-]+/).filter(Boolean).slice(0, 2).map(part => part[0].toUpperCase()).join("");
    return <span className={style} title={name} aria-label={name}>{initials}</span>;
}

const formatDate = (date) =>
    date
        ? new Date(date).toLocaleDateString("en-GB", {
              day: "numeric",
              month: "short",
              year: "numeric",
          })
        : "Date TBD";

const TripDetails = ({ guest, onDiscard }) => {
    const { tripId = "guest" } = useParams();
    const { session: accountSession, user } = useContext(AuthContext);
    const session = guest || accountSession;
    const navigate = useNavigate();
    const {
        register,
        handleSubmit,
        reset,
        formState: { errors },
    } = useForm({ mode: "onTouched", defaultValues: { role: "viewer" } });

    const [trip, setTrip] = useState(null);
    const [tripDays, setTripDays] = useState([]);
    const [daysLoading, setDaysLoading] = useState(true);
    const [daysError, setDaysError] = useState("");
    const tripReady = trip?._id === tripId;
    const [loading, setLoading] = useState(true);
    const [pageError, setPageError] = useState("");
    const [inviteState, setInviteState] = useState({
        busy: false,
        message: "",
        error: "",
    });
    const [memberBusyId, setMemberBusyId] = useState("");
    const [inviteNotice, setInviteNotice] = useState("");
    const [memberError, setMemberError] = useState("");
    const inviteRef = useRef(null);
    const [inviteDialog, setInviteDialog] = useState(null);
    const [activeTab, setActiveTab] = useState("itinerary");
    const [visitedTabs, setVisitedTabs] = useState(["itinerary"]);
    const travelers = trip?.travelers ?? [];
    const travelerCount = travelers.length + (trip?.members?.length ?? 0);

    const setTravelers = (update) => setTrip((current) => current?._id === tripId
        ? { ...current, travelers: update(current.travelers ?? []) }
        : current);

    useLayoutEffect(() => {
        if (!inviteDialog) return;
        const dialog = inviteRef.current;
        dialog.showModal();
        dialog.querySelector("input").focus();
        return () => dialog.close();
    }, [inviteDialog]);

    const openInvite = (traveler = null) => {
        if (guest) return navigate("/signup");
        reset({ email: "", role: "viewer" });
        setInviteState({ busy: false, message: "", error: "" });
        setInviteDialog({ traveler });
    };

    const closeInvite = () => {
        if (!inviteState.busy) setInviteDialog(null);
    };

    const selectTab = (tabId) => {
        setActiveTab(tabId);
        setVisitedTabs((current) =>
            current.includes(tabId) ? current : [...current, tabId],
        );
    };

    useEffect(() => {
        let cancelled = false;
        const fetchTrip = async () => {
            setLoading(true);
            setPageError("");
            try {
                const response = await getTripService(tripId, session);
                if (!cancelled) setTrip(response.data);
            } catch (error) {
                if (!cancelled) setPageError(error.message);
            } finally {
                if (!cancelled) setLoading(false);
            }
        };
        if (session) fetchTrip();
        return () => {
            cancelled = true;
        };
    }, [tripId, session]);

    useEffect(() => {
        let cancelled = false;
        const fetchDays = async () => {
            setDaysLoading(true);
            setDaysError("");
            try {
                const response = await getTripDaysService(tripId, session);
                if (!cancelled) setTripDays(response.data);
            } catch (error) {
                if (!cancelled) setDaysError(error.message);
            } finally {
                if (!cancelled) setDaysLoading(false);
            }
        };
        if (session && tripReady) fetchDays();
        return () => {
            cancelled = true;
        };
    }, [tripId, session, tripReady, trip?.startDate, trip?.endDate]);

    const updateInvitations = (id, next) => setTrip(current => {
        if (current?._id !== tripId) return current;
        const pendingInvitations = (current.pendingInvitations ?? []).filter(item =>
            item._id !== id && item.email !== next?.email);
        if (next) pendingInvitations.push(next);
        return { ...current, pendingInvitations };
    });

    const handlePendingInvite = async (invite, resend) => {
        if (!resend && !window.confirm(`Revoke the invitation for ${invite.email}?`)) return;
        setMemberBusyId(invite._id);
        setMemberError("");
        setInviteNotice("");
        try {
            const action = resend ? resendInvitation : revokeInvitation;
            const result = await action(tripId, invite._id, session);
            updateInvitations(invite._id, result.data?.invitation);
            setInviteNotice(resend ? "Invitation resent." : "Invitation revoked.");
        } catch (error) {
            setMemberError(error.message);
        } finally {
            setMemberBusyId("");
        }
    };

    const handleSendInvitation = async (data) => {
        setInviteState({ busy: true, message: "", error: "" });
        try {
            const result = await sendInvitationService(
                tripId,
                data.email,
                data.role,
                session,
                inviteDialog.traveler?._id,
            );
            updateInvitations(null, result.data.invitation);
            setInviteNotice("");
            if (isPostHogConfigured) {
                posthog.capture("trip_invitation_sent", {
                    invited_role: data.role,
                });
            }
            setInviteState({
                busy: false,
                message: `Invitation sent to ${data.email}.`,
                error: "",
            });
            reset({ email: "", role: "viewer" });
        } catch (error) {
            setInviteState({ busy: false, message: "", error: error.message });
        }
    };

    const handleRoleChange = async (memberId, role) => {
        setMemberBusyId(memberId);
        setMemberError("");
        try {
            const response = await updateTripMemberService(
                tripId,
                memberId,
                role,
                session,
            );
            setTrip((current) => ({
                ...current,
                members: current.members.map((member) =>
                    member._id === memberId ? response.data : member,
                ),
            }));
            if (isPostHogConfigured) {
                posthog.capture("trip_member_role_updated", {
                    member_role: role,
                });
            }
        } catch (error) {
            setMemberError(error.message);
        } finally {
            setMemberBusyId("");
        }
    };

    const handleRemoveMember = async (member) => {
        const name =
            [member.user?.firstName, member.user?.lastName]
                .filter(Boolean)
                .join(" ") ||
            member.user?.email ||
            "this member";
        if (!window.confirm(`Remove ${name} from this trip?`)) return;
        setMemberBusyId(member._id);
        setMemberError("");
        try {
            await removeTripMemberService(tripId, member._id, session);
            setTrip((current) => ({
                ...current,
                members: current.members.filter(
                    (item) => item._id !== member._id,
                ),
            }));
        } catch (error) {
            setMemberError(error.message);
        } finally {
            setMemberBusyId("");
        }
    };

    const handleLeaveTrip = async () => {
        if (
            !window.confirm(
                "Leave this trip? You will lose access to its plans.",
            )
        )
            return;
        setMemberBusyId("me");
        setMemberError("");
        try {
            await leaveTripService(tripId, session);
            if (isPostHogConfigured) {
                posthog.capture("trip_left");
            }
            navigate("/dashboard", { replace: true });
        } catch (error) {
            setMemberError(error.message);
            setMemberBusyId("");
        }
    };

    const canEdit = trip?.role === "owner" || trip?.role === "editor";
    const owner = trip?.role === "owner";
    const pending = trip?.pendingInvitations?.filter(invite =>
        !invite.travelerId || travelers.some(person => person._id === invite.travelerId));

    function moveTab(event, index) {
        const count = tripTabs.length;
        const target = {
            ArrowLeft: (index + count - 1) % count,
            ArrowRight: (index + 1) % count,
            Home: 0,
            End: count - 1,
        }[event.key];
        if (target === undefined) return;
        event.preventDefault();
        selectTab(tripTabs[target].id);
        event.currentTarget.parentElement.children[target].focus();
    }

    const panels = trip && {
        itinerary: (
            <TripItinerary tripId={tripId} session={session} user={user} role={trip.role} canEdit={canEdit}
                days={tripDays} setDays={setTripDays} loading={daysLoading} error={daysError}
                destination={trip.destination} active={activeTab === "itinerary"} />
        ),
        details: <EditTripForm session={session} trip={trip} setTrip={setTrip} days={tripDays} />,
        budget: <TripBudget tripId={tripId} session={session} canEdit={canEdit} />,
        checklists: <TripChecklists tripId={tripId} session={session} role={trip.role} />,
        reservations: <TripReservations tripId={tripId} session={session} role={trip.role} days={tripDays} setDays={setTripDays} />,
        people: (
            <section className="space-y-5">
                <TripSectionHeading title="People" />
                <TripTravelers tripId={tripId} session={session} travelers={travelers} setTravelers={setTravelers}
                    canManage={owner} onInvite={openInvite}>
                    {trip.members?.map(member => {
                        const name = travelerName(member);
                        const busy = memberBusyId === member._id;
                        return (
                            <div key={member._id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                                <div className="flex min-w-0 items-center gap-3">
                                    <TravelerAvatar member={member} />
                                    <div className="min-w-0">
                                        <p className="truncate text-[16px] font-bold">
                                            {name}{member.user?._id === user?._id && <span className="font-normal text-[#786a62]"> (you)</span>}
                                        </p>
                                        {member.user?.email && (
                                            <p className="flex items-center gap-1 text-[14px] text-[#65554d]">
                                                <Mail size={15} className="shrink-0" aria-hidden="true" />
                                                <span className="truncate">{member.user.email}</span>
                                            </p>
                                        )}
                                    </div>
                                </div>
                                {owner && member.role !== "owner" ? (
                                    <div className="flex items-center gap-2">
                                        <select aria-label={`Role for ${name}`} value={member.role} disabled={busy}
                                            onChange={event => handleRoleChange(member._id, event.target.value)}
                                            className="min-h-[44px] rounded-xl border border-[#dfd1c2] bg-white px-3 text-[16px] focus:border-trail-coral focus:outline-none">
                                            <option value="editor">Editor</option>
                                            <option value="viewer">Viewer</option>
                                        </select>
                                        <button type="button" onClick={() => handleRemoveMember(member)} disabled={busy}
                                            className="min-h-[44px] rounded-full px-3 text-[14px] font-bold text-[#a33128] hover:bg-[#fff0ed] disabled:opacity-50">
                                            Remove
                                        </button>
                                    </div>
                                ) : (
                                    <span className="w-fit rounded-full bg-[#fff0df] px-3 py-1 text-[13px] font-bold text-[#65554d] capitalize">
                                        {member.role}
                                    </span>
                                )}
                            </div>
                        );
                    })}
                </TripTravelers>
                {inviteNotice && <p role="status" className="text-sm text-[#226653]">{inviteNotice}</p>}
                {owner && pending?.length > 0 && (
                    <div className="rounded-2xl border border-[#eadfd4] bg-white px-5 pt-5">
                        <h3 className="font-bold">Pending invitations</h3>
                        <ul className="divide-y divide-[#eadfd4]">
                            {pending.map(invite => (
                                <li key={invite._id} className="flex flex-wrap items-center justify-between gap-x-4 py-3 text-sm">
                                    <div className="min-w-0">
                                        <p className="font-semibold [overflow-wrap:anywhere]">{invite.email}</p>
                                        <p className="capitalize text-[#65554D]">{invite.role}</p>
                                    </div>
                                    <div className="flex gap-5 font-semibold">
                                        <button disabled={!!memberBusyId} onClick={() => handlePendingInvite(invite, true)}
                                            className="min-h-11 text-[#226653] hover:underline disabled:opacity-50">Resend</button>
                                        <button disabled={!!memberBusyId} onClick={() => handlePendingInvite(invite, false)}
                                            className="min-h-11 text-[#a33128] hover:underline disabled:opacity-50">Revoke</button>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </section>
        ),
    };

    return (
        <div className="flex min-h-svh flex-col bg-[#fffbf2] font-copy text-[16px] leading-[1.5] text-[#342019]">
            <header className="pt-wrap flex h-[90px] items-center justify-between stacked:h-[80px]">
                <BrandLink to={guest ? "/" : "/dashboard"} />
                {guest ? <Link to="/signup" className={buttonStyles({ size: "compact" })}>Save to account</Link> : <AccountControls />}
            </header>
            <main className="pt-wrap flex-1 pb-[68px]">
                {guest ? (
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-x-3 rounded-2xl bg-[#fff0df] px-4 py-2 text-[14px]">
                        <p><strong>Guest trip</strong> · Saved only in this browser. Clearing site data will erase it.</p>
                        <div className="flex flex-wrap items-center gap-4 font-bold text-[#943528]">
                            <Link className="py-3 hover:underline" to="/signup">Sign up for unlimited trips</Link>
                            <button type="button" className="py-3 hover:underline" onClick={onDiscard}>Delete trip</button>
                        </div>
                    </div>
                ) : <Link to="/dashboard" className="group mb-2 inline-flex min-h-[44px] items-center gap-2 text-[15px] font-bold hover:text-[#b73a2a]">
                    <ArrowLeft size={18} aria-hidden="true" className="motion-safe:transition-transform motion-safe:group-hover:-translate-x-1" />
                    All trips
                </Link>}
                {loading ? (
                    <div role="status" aria-label="Loading trip" className="h-[220px] rounded-[26px] bg-[#fff0df] motion-safe:animate-pulse" />
                ) : pageError ? (
                    <p role="alert" className="rounded-2xl bg-[#ffe4d8] p-5 text-[#943528]">{pageError}</p>
                ) : trip && (
                    <>
                        <section aria-label="Trip overview" className="relative overflow-hidden rounded-[26px] bg-[#ffedce] phone:rounded-[20px]">
                            <img className="absolute inset-y-0 right-0 h-full w-[36%] object-cover object-[center_62%] [clip-path:ellipse(99%_135%_at_100%_50%)] stacked:hidden"
                                src={coast} alt="" />
                            <div className="w-[64%] p-[clamp(24px,2.6vw,36px)] stacked:w-full phone:p-[18px]">
                                <h1 className="m-0 font-scoutie text-[clamp(30px,3.2vw,46px)] leading-[1.1] font-extrabold tracking-[-.006em] wrap-anywhere">
                                    {trip.title || "Your trip"}
                                </h1>
                                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[15px] font-medium text-[#584137] phone:text-[14px]">
                                    <span className="inline-flex items-center gap-2 wrap-anywhere">
                                        <MapPin size={17} aria-hidden="true" className="shrink-0" />{trip.destination || "Destination to be decided"}
                                    </span>
                                    <span className="inline-flex items-center gap-2">
                                        <CalendarDays size={17} aria-hidden="true" className="shrink-0" />
                                        {formatDate(trip.startDate)} – {formatDate(trip.endDate)}
                                    </span>
                                </div>
                                <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 phone:gap-x-2">
                                    <button type="button" onClick={() => selectTab("people")} className="flex min-h-[44px] items-center gap-2 rounded-full text-[14px] font-bold hover:underline">
                                        <span className="flex -space-x-[9px] empty:hidden phone:[&>*]:size-[30px] tiny:[&>*:nth-child(n+3)]:hidden" aria-hidden="true">
                                            {[...(trip.members ?? []), ...travelers].slice(0, 4).map(member => (
                                                <TravelerAvatar key={member._id} member={member} />
                                            ))}
                                        </span>
                                        {travelerCount} {travelerCount === 1 ? "traveler" : "travelers"}
                                    </button>
                                    {owner ? (
                                        <button type="button" onClick={() => openInvite()} aria-label="Invite travelers"
                                            className={buttonStyles({ size: "compact", className: "min-h-[44px]" })}>
                                            <Plus size={17} aria-hidden="true" /> Invite
                                        </button>
                                    ) : (
                                        <button type="button" onClick={handleLeaveTrip} disabled={memberBusyId === "me"}
                                            className="min-h-[44px] rounded-full bg-white/80 px-4 text-[14px] font-bold text-[#943528] hover:bg-white">
                                            {memberBusyId === "me" ? "Leaving…" : "Leave trip"}
                                        </button>
                                    )}
                                </div>
                            </div>
                        </section>
                        {memberError && <p className="mt-4 rounded-xl bg-[#fff0ed] p-3 text-[#a33128]" role="alert">{memberError}</p>}
                        <nav role="tablist" aria-label="Trip sections"
                            className="my-[26px] grid grid-cols-6 gap-1 rounded-[20px] bg-[#f5ecdf] p-[5px] stacked:grid-cols-3 phone:my-[18px]">
                            {tripTabs.map(({ id, label, icon: Icon }, index) => (
                                <button key={id} id={`trip-tab-${id}`} type="button" role="tab"
                                    aria-selected={activeTab === id} aria-controls={`trip-panel-${id}`} tabIndex={activeTab === id ? 0 : -1}
                                    onClick={() => selectTab(id)} onKeyDown={event => moveTab(event, index)}
                                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[15px] text-[15px] font-bold text-[#65554d]
                                        hover:bg-white/70 aria-selected:bg-white aria-selected:text-[#b73a2a] aria-selected:shadow-sm motion-safe:transition
                                        nav-compact:gap-1 nav-compact:text-[14px] phone:min-h-[56px] phone:flex-col phone:text-[13px]">
                                    <Icon size={18} aria-hidden="true" />{label}
                                </button>
                            ))}
                        </nav>
                        {tripTabs.map(({ id, label }) => (
                            <div key={id} id={`trip-panel-${id}`} role="tabpanel" aria-labelledby={`trip-tab-${id}`}
                                tabIndex={0} hidden={activeTab !== id} className="min-w-0 rounded-[24px] outline-offset-4">
                                {visitedTabs.includes(id) && (
                                    <Suspense fallback={<div role="status" aria-label={`Loading ${label}`} className="h-44 rounded-[24px] bg-[#fff0df] motion-safe:animate-pulse" />}>
                                        {panels[id]}
                                    </Suspense>
                                )}
                            </div>
                        ))}
                    </>
                )}
            </main>
            {inviteDialog && (
                <dialog ref={inviteRef} aria-labelledby="invite-dialog-title"
                    onCancel={event => { event.preventDefault(); closeInvite(); }}
                    onMouseDown={event => { if (event.target === event.currentTarget) closeInvite(); }}
                    className="m-auto max-h-[calc(100dvh-24px)] w-[min(480px,100%-24px)] max-w-none overflow-y-auto rounded-[26px]
                        font-copy text-[#342019] shadow-xl backdrop:bg-[#342019]/45 backdrop:backdrop-blur-[3px]">
                    <div className="space-y-4 bg-[#fffbf2] p-[28px] phone:p-[20px]">
                        <TripSectionHeading
                            label="Bring your crew"
                            title={inviteDialog.traveler ? `Invite ${inviteDialog.traveler.name}` : "Invite a traveler"}
                            dialogTitleId="invite-dialog-title"
                            description="They’ll receive an email invitation to join this trip."
                        >
                            <button
                                type="button"
                                onClick={closeInvite}
                                disabled={inviteState.busy}
                                aria-label="Close invite dialog"
                                className="grid size-[44px] shrink-0 place-items-center rounded-full bg-[#fff0df] text-[#786A62] transition hover:bg-[#F7F0E8] hover:text-[#29201D]"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </TripSectionHeading>
                        {inviteState.message && (
                            <p
                                className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
                                role="status"
                            >
                                {inviteState.message}
                            </p>
                        )}
                        {inviteState.error && (
                            <p
                                className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700"
                                role="alert"
                            >
                                {inviteState.error}
                            </p>
                        )}
                        <form
                            className="space-y-4"
                            onSubmit={handleSubmit(handleSendInvitation)}
                        >
                            <label className="block text-sm font-semibold text-[#51443E]">
                                Email address
                                <input
                                        type="email"
                                    placeholder="name@example.com"
                                    {...register("email", {
                                        required: "Email is required",
                                        pattern: {
                                            value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                                            message: "Enter a valid email",
                                        },
                                    })}
                                    className={tripField}
                                />
                                {errors.email && (
                                    <span className="mt-1 block text-xs font-normal text-red-600">
                                        {errors.email.message}
                                    </span>
                                )}
                            </label>
                            <label className="block text-sm font-semibold text-[#51443E]">
                                Role
                                <select
                                    {...register("role", {
                                        required: "Role is required",
                                    })}
                                    className={tripField}
                                >
                                    <option value="viewer">Viewer</option>
                                    <option value="editor">Editor</option>
                                </select>
                            </label>
                            <div className="flex flex-wrap justify-end gap-2 pt-1">
                                <button
                                    type="button"
                                    onClick={closeInvite}
                                    disabled={inviteState.busy}
                                    className="rounded-full px-4 py-2.5 text-sm font-semibold text-[#65554D] transition hover:bg-[#F7F0E8]"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={inviteState.busy || Boolean(inviteDialog.traveler && inviteState.message)}
                                    className={buttonStyles()}
                                >
                                    {inviteState.busy
                                        ? "Sending…"
                                        : "Send invite"}
                                </button>
                            </div>
                        </form>
                        </div>
                </dialog>
            )}
            <Footer />
        </div>
    );
};

export default TripDetails;
