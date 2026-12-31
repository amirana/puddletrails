import { lazy, Suspense, useContext, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
    ArrowLeft,
    CalendarDays,
    ClipboardList,
    MapPin,
    Pencil,
    Plus,
    ReceiptText,
    Users,
} from "lucide-react";
import AuthContext from "../../context/AuthContext.jsx";
import coast from "../../assets/illustration1.webp";
import BrandLink from "../../components/layout/BrandLink.jsx";
import { buttonStyles } from "../../components/ui/buttonStyles.js";
import { AccountControls } from "../../components/layout/AppHeader.jsx";
import Footer from "../../components/layout/Footer.jsx";
import TripPeople, { TravelerAvatar } from "../../components/trip/TripPeople.jsx";
import PeopleDialog from "../../components/trip/PeopleDialog.jsx";
import {
    getTrip as getTripService,
    getTripDays as getTripDaysService,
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
    const [trip, setTrip] = useState(null);
    const [tripDays, setTripDays] = useState([]);
    const [daysLoading, setDaysLoading] = useState(true);
    const [daysError, setDaysError] = useState("");
    const tripReady = trip?._id === tripId;
    const [loading, setLoading] = useState(true);
    const [pageError, setPageError] = useState("");
    const [peopleAction, setPeopleAction] = useState(null);
    const [peopleNotice, setPeopleNotice] = useState("");
    const openPeopleAction = (kind, person, invitation) => {
        setPeopleNotice("");
        setPeopleAction({ tripId, kind, person, invitation });
    };
    const [activeTab, setActiveTab] = useState("itinerary");
    const [bookingId, setBookingId] = useState(null);
    const [visitedTabs, setVisitedTabs] = useState(["itinerary"]);
    const travelers = trip?.travelers ?? [];
    const travelerCount = travelers.length + (trip?.members?.length ?? 0);

    useEffect(() => {
        if (!peopleNotice) return;
        const timeout = setTimeout(() => setPeopleNotice(""), 5000);
        return () => clearTimeout(timeout);
    }, [peopleNotice]);

    const selectTab = (tabId, reservationId = null) => {
        setBookingId(reservationId);
        setPeopleNotice("");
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

    const canEdit = trip?.role === "owner" || trip?.role === "editor";
    const owner = trip?.role === "owner";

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
                onOpenBooking={(id) => selectTab("reservations", id)}
                destination={trip.destination} active={activeTab === "itinerary"} />
        ),
        details: <EditTripForm session={session} trip={trip} setTrip={setTrip} days={tripDays} />,
        budget: <TripBudget tripId={tripId} session={session} canEdit={canEdit} />,
        checklists: <TripChecklists tripId={tripId} session={session} role={trip.role} />,
        reservations: <TripReservations bookingId={bookingId} tripId={tripId} session={session} role={trip.role} days={tripDays} setDays={setTripDays} />,
        people: <TripPeople trip={trip} userId={user?._id} guest={!!guest} onAction={openPeopleAction} notice={peopleNotice} />,
    };

    return (
        <div className="ph-no-capture flex min-h-svh flex-col bg-[#fffbf2] font-copy text-[16px] leading-[1.5] text-[#342019]">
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
                                        <button type="button" onClick={() => openPeopleAction(guest ? "signup" : "invite")} aria-label="Invite travelers"
                                            className={buttonStyles({ size: "inline" })}>
                                            <Plus size={17} aria-hidden="true" /> Invite
                                        </button>
                                    ) : (
                                        <button type="button" onClick={() => openPeopleAction("leave")}
                                            className="min-h-[44px] rounded-full bg-white/80 px-4 text-[14px] font-bold text-[#943528] hover:bg-white">
                                            Leave trip
                                        </button>
                                    )}
                                </div>
                            </div>
                        </section>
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
            {tripReady && peopleAction?.tripId === tripId && (
                <PeopleDialog action={peopleAction} trip={trip} session={session} setTrip={setTrip}
                    onSuccess={message => {
                        setPeopleNotice(message);
                        setPeopleAction(null);
                    }}
                    onClose={() => setPeopleAction(null)} />
            )}
            <Footer />
        </div>
    );
};

export default TripDetails;
