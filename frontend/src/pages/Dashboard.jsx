import GuestTransfer from "../components/trip/GuestTransfer.jsx";
import { ArrowRight, CalendarDays, Compass, MapPin, Plus, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { lazy, Suspense, useCallback, useContext, useEffect, useState } from "react";
import sailing from "../assets/sailing.webp";
import { PaperPlane } from "../components/landing/Postcard.jsx";
import BrandLink from "../components/layout/BrandLink.jsx";
import { buttonStyles } from "../components/ui/buttonStyles.js";
import { AccountControls } from "../components/layout/AppHeader.jsx";
import Footer from "../components/layout/Footer.jsx";
import AuthContext from "../context/AuthContext.jsx";
import posthog, { isPostHogConfigured } from "../services/posthog.js";
import {
    deleteTrip as deleteTripService,
    getTrips as getTripsService,
} from "../services/TripService.js";

const CreateTrip = lazy(() => import("./trip/CreateTrip.jsx"));

const formatDate = (date) =>
    date
        ? new Date(date).toLocaleDateString("en-GB", {
              day: "numeric",
              month: "short",
              year: "numeric",
          })
        : "Date TBD";

const cardColors = ["bg-[#fff0c7]", "bg-[#e5efd9]", "bg-[#dfedf6]", "bg-[#ffe3d8]"];

function TripCard({ trip, featured, color, onDelete, deletingId }) {
    const title = trip.title || "Untitled trip";
    return (
        <article className={`group relative flex min-w-0 flex-col overflow-hidden rounded-[24px] motion-safe:transition motion-safe:duration-300
            motion-safe:hover:-translate-y-1 hover:shadow-[0_10px_28px_#40201314] focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-[#207364]
            ${featured ? "col-span-full bg-[#ffedce]" : color}`}>
            <div className={`flex flex-1 flex-col ${featured ? "w-[52%] p-[36px] stacked:w-full stacked:p-[24px]" : "p-[24px]"}`}>
                <div className="mb-[16px] flex flex-wrap items-center justify-between gap-2">
                    {featured && <span className="pt-label"><Compass size={17} aria-hidden="true" /> Next adventure</span>}
                    <span className="rounded-full bg-white/75 px-3 py-1 text-[12px] font-bold text-[#584137] capitalize">{trip.role || "member"}</span>
                </div>
                <h2 className={`m-0 leading-[1.12] font-extrabold tracking-[-.006em] wrap-anywhere ${featured ? "text-[clamp(28px,3vw,40px)]" : "text-[25px]"}`}>{title}</h2>
                <div className="mt-[16px] grid gap-[7px] text-[14px] font-medium text-[#584137] [&>p]:flex [&>p]:items-center [&>p]:gap-2 [&_svg]:shrink-0">
                    <p className="wrap-anywhere"><MapPin size={17} aria-hidden="true" />{trip.destination || "Destination TBD"}</p>
                    <p><CalendarDays size={17} aria-hidden="true" />{formatDate(trip.startDate)} – {formatDate(trip.endDate)}</p>
                </div>
                {trip.description && <p className="mt-[14px] line-clamp-2 text-[14px] text-[#624e44] wrap-anywhere">{trip.description}</p>}
                <div className="mt-auto flex items-center justify-between gap-2 pt-[22px]">
                    <Link to={`/trips/${trip._id}`} aria-label={`Open trip: ${title}`}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-[18px] tiny:px-3 text-[14px] font-bold
                            after:absolute after:inset-0 hover:text-[#b73a2a]">
                        Open trip <ArrowRight size={17} aria-hidden="true" className="motion-safe:transition-transform motion-safe:group-hover:translate-x-1" />
                    </Link>
                    {trip.role === "owner" && (
                        <button type="button" onClick={() => onDelete(trip)} disabled={!!deletingId} aria-label={`Delete ${title}`}
                            className="relative flex min-h-[44px] items-center gap-1 rounded-full px-2 tiny:px-1 text-[13px] font-semibold text-[#943528] hover:bg-white/70 disabled:opacity-60">
                            <Trash2 size={15} aria-hidden="true" />{deletingId === trip._id ? "Deleting…" : "Delete"}
                        </button>
                    )}
                </div>
            </div>
            {featured && (
                <img src={sailing} alt="" className="pointer-events-none absolute inset-y-0 right-0 h-full w-[48%] object-cover object-[60%_center]
                    [clip-path:ellipse(98%_126%_at_100%_50%)] stacked:static stacked:h-[150px] stacked:w-full stacked:object-[center_60%] stacked:[clip-path:none]" />
            )}
        </article>
    );
}

const Dashboard = () => {
    const { session } = useContext(AuthContext);
    const [trips, setTrips] = useState([]);
    const [retry, setRetry] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [deletingId, setDeletingId] = useState("");
    const [activeFilter, setActiveFilter] = useState("all");
    const [createTripOpen, setCreateTripOpen] = useState(false);
    const closeCreateTrip = useCallback(() => setCreateTripOpen(false), []);

    useEffect(() => {
        let cancelled = false;

        const fetchTrips = async () => {
            setLoading(true);
            setError("");
            try {
                const response = await getTripsService(session);
                if (!cancelled) setTrips(response.data || []);
            } catch (loadError) {
                if (!cancelled) setError(loadError.message);
            } finally {
                if (!cancelled) setLoading(false);
            }
        };

        if (session) fetchTrips();
        return () => {
            cancelled = true;
        };
    }, [session, retry]);

    const handleDelete = async ({ _id: tripId, title }) => {
        if (!window.confirm(`Delete “${title || "Untitled trip"}”? This cannot be undone.`)) return;
        setDeletingId(tripId);
        setError("");
        try {
            await deleteTripService(tripId, session);
            if (isPostHogConfigured) {
                posthog.capture("trip_deleted");
            }
            setTrips((current) =>
                current.filter((trip) => trip._id !== tripId),
            );
        } catch (deleteError) {
            setError(deleteError.message);
        } finally {
            setDeletingId("");
        }
    };

    const today = new Date().setHours(0, 0, 0, 0);
    const past = [];
    const upcoming = [];
    for (const trip of trips) {
        const isPast = trip.endDate && new Date(trip.endDate) < today;
        (isPast ? past : upcoming).push(trip);
    }
    const filters = [
        { id: "all", label: "All trips", items: trips },
        { id: "upcoming", label: "Upcoming", items: upcoming },
        { id: "past", label: "Past trips", items: past },
    ];
    const visible = filters.find(filter => filter.id === activeFilter).items;
    const next = upcoming.reduce((earliest, trip) =>
        !earliest || new Date(trip.startDate || 0) < new Date(earliest.startDate || 0) ? trip : earliest, null);
    const ordered = next && activeFilter !== "past" ? [next, ...visible.filter(trip => trip !== next)] : visible;

    function moveTab(event, index) {
        const last = filters.length - 1;
        const previous = index === 0 ? last : index - 1;
        const following = index === last ? 0 : index + 1;
        const target = { ArrowLeft: previous, ArrowUp: previous, ArrowRight: following, ArrowDown: following, Home: 0, End: last }[event.key];
        if (target === undefined) return;
        event.preventDefault();
        setActiveFilter(filters[target].id);
        event.currentTarget.parentElement.children[target].focus();
    }

    return (
        <div className="ph-no-capture flex min-h-svh flex-col bg-[#fffbf2] font-copy text-[16px] leading-[1.5] text-[#342019]">
            <header className="pt-wrap flex h-[100px] items-center justify-between stacked:h-[80px]">
                <BrandLink />
                <AccountControls />
            </header>
            <main className="pt-wrap flex-1 pt-[36px] pb-[80px] stacked:pt-[20px]">
                <GuestTransfer />
                <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-[26px]">
                        <h1 className="m-0 text-[clamp(34px,4vw,54px)] leading-[1.1] font-extrabold tracking-[-.006em]">
                            My <span className="text-trail-coral">trips.</span>
                        </h1>
                        <PaperPlane className="w-[106px] phone:hidden" />
                    </div>
                    <button type="button" className={buttonStyles({ className: "min-h-[44px] tiny:px-3" })}
                        onClick={() => setCreateTripOpen(true)}>
                        <Plus size={19} aria-hidden="true" /> New trip
                    </button>
                </div>

                <div role="tablist" aria-label="Filter trips" className="mt-[28px] flex gap-[28px] border-b border-[#e5d9ca] phone:justify-between phone:gap-1">
                    {filters.map(({ id, label, items }, index) => (
                        <button key={id} type="button" role="tab" id={`dashboard-tab-${id}`} aria-selected={activeFilter === id}
                            aria-controls="dashboard-trip-list" tabIndex={activeFilter === id ? 0 : -1}
                            onClick={() => setActiveFilter(id)} onKeyDown={event => moveTab(event, index)}
                            className="flex min-h-[50px] items-center gap-2 border-b-[3px] border-transparent text-[16px] font-bold text-[#705d51]
                                transition-colors hover:text-[#b73a2a] aria-selected:border-trail-coral aria-selected:text-[#342019]
                                phone:gap-1 phone:text-[14px] tiny:text-[13px]">
                            {label}
                            <span className={`rounded-full px-[7px] py-[2px] text-[12px] ${activeFilter === id ? "bg-[#ffe1d6] text-[#9b3827]" : "bg-[#f3ebdf]"}`}>
                                {loading ? "…" : items.length}
                            </span>
                        </button>
                    ))}
                </div>

                <section id="dashboard-trip-list" role="tabpanel" aria-labelledby={`dashboard-tab-${activeFilter}`}
                    tabIndex={0} aria-busy={loading} className="mt-[26px] outline-offset-4">
                    {error && (
                        <div role="alert" className="mb-4 rounded-2xl bg-[#ffe4d8] px-5 py-3 text-[15px] text-[#943528]">
                            {error} {!trips.length && <button className="p-2 font-bold underline" onClick={() => setRetry(retry + 1)}>Try again</button>}
                        </div>
                    )}
                    {loading ? (
                        <div role="status" aria-label="Loading trips" className="h-[300px] rounded-[24px] bg-[#f5efe8] motion-safe:animate-pulse" />
                    ) : visible.length ? (
                        <div className="grid grid-cols-3 gap-[22px] board-compact:grid-cols-2 phone:grid-cols-1 phone:gap-[16px]">
                            {ordered.map((trip, index) => (
                                <TripCard key={trip._id} trip={trip} featured={trip === next} color={cardColors[index % cardColors.length]}
                                    onDelete={handleDelete} deletingId={deletingId} />
                            ))}
                        </div>
                    ) : !error && (
                        <div className="grid grid-cols-[1fr_46%] items-center overflow-hidden rounded-[28px] bg-[#ffedce] stacked:grid-cols-1 stacked:text-center">
                            <div className="p-[clamp(26px,4vw,60px)]">
                                <h2 className="m-0 text-[clamp(28px,3vw,42px)] leading-tight font-extrabold">
                                    {activeFilter === "past" ? "No past trips yet" : trips.length ? "Nothing on the calendar yet" : "Your next trip starts here."}
                                </h2>
                                <p className="mt-3 text-[#624e44]">
                                    {activeFilter === "past" ? "Your finished adventures will show up here." : "Pick a place, invite your people, and start making plans."}
                                </p>
                                {activeFilter !== "past" && (
                                    <button type="button" onClick={() => setCreateTripOpen(true)} className={buttonStyles({ className: "mt-6" })}>
                                        <Plus size={18} aria-hidden="true" /> Create a trip
                                    </button>
                                )}
                            </div>
                            <img src={sailing} alt="" className="size-full object-cover [clip-path:ellipse(98%_126%_at_100%_50%)] stacked:max-h-[240px] stacked:[clip-path:ellipse(120%_99%_at_50%_100%)]" />
                        </div>
                    )}
                </section>
            </main>
            {createTripOpen && (
                <Suspense fallback={<div className="fixed inset-0 z-50 grid place-items-center bg-[#29201D]/30" role="status"><span className="rounded-xl bg-[#FFFCF7] px-4 py-3 text-sm text-[#65554D]">Preparing your trip form…</span></div>}>
                    <CreateTrip modal onClose={closeCreateTrip} />
                </Suspense>
            )}
            <Footer />
        </div>
    );
};

export default Dashboard;
