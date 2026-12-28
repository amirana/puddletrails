import BookingPills from "./BookingPills.jsx";
import TripSectionHeading from "./TripSectionHeading.jsx";
import { useRef, useState } from "react";
import {
    ChevronLeft,
    ChevronRight,
    ChevronDown,
    ChevronUp,
    Clock3,
    GripVertical,
    MapPin,
    Pencil,
    Plus,
    Trash2,
    X,
} from "lucide-react";
import ActivityForm from "./ActivityForm.jsx";
import ExplorePlacesMap from "./ExplorePlacesMap.jsx";
import DayComments from "./DayComments.jsx";
import posthog, { isPostHogConfigured } from "../../services/posthog.js";
import {
    createActivity,
    deleteActivity,
    reorderActivities,
    updateActivity,
} from "../../services/ActivityService.js";

const dayColors = ["bg-[#fff0c7]", "bg-[#e5efd9]", "bg-[#dfedf6]", "bg-[#ffe3d8]"];

const TripItinerary = ({
    tripId,
    session,
    user,
    role,
    canEdit,
    days,
    setDays,
    loading,
    error,
    destination,
    active = true,
}) => {
    const dayList = useRef(null);
    const [editor, setEditor] = useState(null);
    const [busy, setBusy] = useState("");
    const [activityError, setActivityError] = useState("");
    const [draggedActivityId, setDraggedActivityId] = useState("");
    const [dragOverDayId, setDragOverDayId] = useState("");

    const memberName = (member) =>
        [member?.firstName, member?.lastName].filter(Boolean).join(" ") || "Unknown member";
    const formatActivityTime = (value) => value
        ? new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })
        : "";

    const updateLocalActivity = (activity) => {
        const dayId = activity.tripDay.toString();
        setDays((current) => current.map((day) => {
            if (day._id !== dayId) return day;
            const activities = (day.activities || []).some((item) => item._id === activity._id)
                ? day.activities.map((item) => item._id === activity._id ? activity : item)
                : [...(day.activities || []), activity];
            return { ...day, activities: activities.sort((a, b) => a.order - b.order) };
        }));
    };

    const handleSaveActivity = async (values) => {
        const editing = editor?.activity;
        const dayId = editor?.dayId;
        if (!dayId) return;
        setBusy(editing?._id || dayId);
        setActivityError("");
        try {
            const response = editing
                ? await updateActivity(tripId, editing._id, values, session)
                : await createActivity(tripId, dayId, values, session);
            updateLocalActivity(response.data);
            if (isPostHogConfigured) {
                posthog.capture("activity_saved", {
                    action: editing ? "updated" : "created",
                });
            }
            setEditor(null);
        } catch (saveError) {
            setActivityError(saveError.message);
        } finally {
            setBusy("");
        }
    };

    const handleDeleteActivity = async (activity) => {
        setBusy(activity._id);
        setActivityError("");
        try {
            await deleteActivity(tripId, activity._id, session);
            setDays((current) => current.map((day) => {
                const activities = (day.activities || [])
                    .filter((item) => item._id !== activity._id)
                    .map((item, order) => ({ ...item, order }));
                return { ...day, activities };
            }));
        } catch (deleteError) {
            setActivityError(deleteError.message);
        } finally {
            setBusy("");
        }
    };

    const moveActivity = async (activityId, destinationDayId, destinationIndex) => {
        if (busy) return;
        const previousDays = days;
        const nextDays = days.map((day) => ({ ...day, activities: [...(day.activities || [])] }));
        let movedActivity;
        let sourceDay;
        let sourceIndex = -1;
        for (const day of nextDays) {
            sourceIndex = day.activities.findIndex((activity) => activity._id === activityId);
            if (sourceIndex !== -1) {
                sourceDay = day;
                [movedActivity] = day.activities.splice(sourceIndex, 1);
                break;
            }
        }
        const targetDay = nextDays.find((day) => day._id === destinationDayId);
        if (!movedActivity || !sourceDay || !targetDay) return;

        let insertionIndex = destinationIndex;
        if (sourceDay._id === targetDay._id && sourceIndex < insertionIndex) insertionIndex -= 1;
        insertionIndex = Math.max(0, Math.min(insertionIndex, targetDay.activities.length));
        targetDay.activities.splice(insertionIndex, 0, { ...movedActivity, tripDay: destinationDayId });
        for (const day of nextDays) {
            day.activities = day.activities.map((activity, order) => ({ ...activity, order }));
        }

        const positions = nextDays.flatMap((day) => day.activities.map((activity, order) => ({
            activityId: activity._id,
            tripDayId: day._id,
            order,
        })));
        setDays(nextDays);
        setBusy("reordering");
        setActivityError("");
        try {
            await reorderActivities(tripId, positions, session);
        } catch (moveError) {
            setDays(previousDays);
            setActivityError(moveError.message);
        } finally {
            setBusy("");
            setDraggedActivityId("");
            setDragOverDayId("");
        }
    };

    const dayCount = !loading && !error && days.length > 0
        ? `${days.length} ${days.length === 1 ? "day" : "days"}`
        : null;

    function scrollDay(direction) {
        const list = dayList.current;
        const step = list.children[1].offsetLeft - list.children[0].offsetLeft;
        list.scrollBy({ left: direction * step });
    }

    return (
        <section className="space-y-[22px]">
            <TripSectionHeading title="Itinerary">
                {dayCount && (
                    <div className="flex items-center gap-2">
                        <span className="mr-1 text-[14px] font-bold text-[#65554d] tiny:hidden">{dayCount}</span>
                        {days.length > 1 && (
                            <div className={`gap-2 ${days.length === 2 ? "hidden stacked:flex" : "flex"}`}>
                                <button type="button" aria-label="Previous day" onClick={() => scrollDay(-1)}
                                    className="grid size-[44px] place-items-center rounded-full border border-[#eae2d9] bg-white hover:bg-[#fff0df]">
                                    <ChevronLeft size={19} aria-hidden="true" />
                                </button>
                                <button type="button" aria-label="Next day" onClick={() => scrollDay(1)}
                                    className="grid size-[44px] place-items-center rounded-full border border-[#eae2d9] bg-white hover:bg-[#fff0df]">
                                    <ChevronRight size={19} aria-hidden="true" />
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </TripSectionHeading>

            {(error || activityError) && <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error || activityError}</p>}
            {loading ? (
                <div className="space-y-3" aria-label="Loading itinerary">
                    <div className="h-20 animate-pulse rounded-2xl bg-[#F5EFE8]" />
                    <div className="h-20 animate-pulse rounded-2xl bg-[#F5EFE8]" />
                </div>
            ) : !error && (
                <>
                {days.length > 0 ? <ol ref={dayList} className="flex items-start snap-x snap-mandatory gap-[16px] overflow-x-auto pb-3 motion-safe:scroll-smooth" aria-label="Itinerary days">
                    {days.map((day, dayIndex) => {
                        const dayActivities = day.activities || [];
                        const dayReservations = day.reservations || [];
                        const dayDate = new Date(day.date).toLocaleDateString("en-GB", {
                            weekday: "short", day: "numeric", month: "short", timeZone: "UTC",
                        });
                        return (
                            <li
                                key={day._id}
                                aria-label={`Day ${day.dayNumber}, ${dayActivities.length} activities. Drop activities here to move them to this day.`}
                                onDragOver={(event) => {
                                    if (!canEdit || !draggedActivityId) return;
                                    event.preventDefault();
                                    setDragOverDayId(day._id);
                                }}
                                onDrop={(event) => {
                                    if (!canEdit) return;
                                    event.preventDefault();
                                    const activityId = event.dataTransfer.getData("text/plain") || draggedActivityId;
                                    if (activityId) moveActivity(activityId, day._id, dayActivities.length);
                                }}
                                className={`min-w-0 flex-none snap-start rounded-[22px] border border-[#eae2d9] bg-white p-[22px] wrap-anywhere phone:p-[14px]
                                    ${days.length === 1 ? "w-full" : "w-[calc((100%-16px)/2)] stacked:w-full"}
                                    ${dragOverDayId === day._id ? "ring-2 ring-inset ring-trail-coral" : ""}`}
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                        <span className={`rounded-lg px-2.5 py-1 text-[14px] font-bold ${dayColors[dayIndex % dayColors.length]}`}>Day {day.dayNumber}</span>
                                        <h3 className="font-scoutie text-[22px] leading-tight font-extrabold phone:text-[20px]">{dayDate}</h3>
                                        {dayActivities.length > 0 && (
                                            <span className="text-[13px] text-[#65554d]">{dayActivities.length} {dayActivities.length === 1 ? "activity" : "activities"}</span>
                                        )}
                                    </div>
                                    {canEdit && (
                                        <button
                                            type="button"
                                            onClick={() => { setActivityError(""); setEditor({ dayId: day._id, activity: null }); }}
                                            disabled={Boolean(busy)}
                                            aria-label={`Add activity to day ${day.dayNumber}`}
                                            className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-full bg-[#ffede5] px-3 text-[14px] font-bold text-[#943528] transition-colors hover:bg-[#ffded0] disabled:opacity-50"
                                        >
                                            <Plus className="h-3.5 w-3.5" /> Add<span className="board-compact:hidden"> activity</span>
                                        </button>
                                    )}
                                </div>

                                {dayActivities.length > 0 ? (
                                    <ul className="mt-5 space-y-4">
                                        {dayActivities.map((activity, index) => (
                                            <li
                                                key={activity._id}
                                                draggable={canEdit && !busy}
                                                onDragStart={(event) => {
                                                    event.dataTransfer.effectAllowed = "move";
                                                    event.dataTransfer.setData("text/plain", activity._id);
                                                    setDraggedActivityId(activity._id);
                                                }}
                                                onDragEnd={() => { setDraggedActivityId(""); setDragOverDayId(""); }}
                                                onDragOver={(event) => {
                                                    if (!canEdit || !draggedActivityId) return;
                                                    event.preventDefault();
                                                    event.stopPropagation();
                                                }}
                                                onDrop={(event) => {
                                                    if (!canEdit) return;
                                                    event.preventDefault();
                                                    event.stopPropagation();
                                                    const activityId = event.dataTransfer.getData("text/plain") || draggedActivityId;
                                                    if (activityId && activityId !== activity._id) moveActivity(activityId, day._id, index);
                                                }}
                                                className={`rounded-[16px] border border-[#e6dcd0] p-[18px] phone:p-3 ${draggedActivityId === activity._id ? "opacity-40" : ""}`}
                                            >
                                                    <div className="grid grid-cols-[16px_minmax(0,1fr)] gap-x-2">
                                                        {canEdit ? <GripVertical className="mt-0.5 h-4 w-4 shrink-0 cursor-grab text-[#A5988E] active:cursor-grabbing" aria-label="Drag to reorder" /> : <span aria-hidden="true" />}
                                                        <div className="min-w-0">
                                                            <h4 className="text-[17px] font-bold leading-snug text-[#29201D]">{activity.title}</h4>
                                                            {(activity.startTime || activity.endTime) && (
                                                                <p className="mt-1 flex items-center gap-1.5 text-[15px] text-[#51443e]">
                                                                    <Clock3 className="h-3.5 w-3.5" />
                                                                    {activity.startTime || "Time TBD"}{activity.endTime ? ` – ${activity.endTime}` : ""}
                                                                </p>
                                                            )}
                                                            {activity.location && <p className="mt-1 flex items-center gap-1.5 text-[15px] text-[#51443e]"><MapPin className="h-3.5 w-3.5" />{activity.location}</p>}
                                                            {activity.description && <p className="mt-2 whitespace-pre-wrap text-[15px] leading-relaxed text-[#51443e]">{activity.description}</p>}
                                                            <p className="mt-2 text-[13px] text-[#65554d]">
                                                                Added by {memberName(activity.createdBy)} · {formatActivityTime(activity.createdAt)}
                                                            </p>
                                                            {activity.editedAt && (
                                                                <p className="mt-0.5 text-[13px] text-[#65554d]">
                                                                    Edited by {memberName(activity.updatedBy)} · {formatActivityTime(activity.editedAt)}
                                                                </p>
                                                            )}
                                                        </div>
                                                        {canEdit && (
                                                            <div className="col-span-full mt-3 flex flex-wrap items-center border-t border-[#F1EAE2] pt-2">
                                                                <button type="button" onClick={() => moveActivity(activity._id, day._id, index - 1)} disabled={Boolean(busy) || index === 0} className="grid size-[40px] place-items-center rounded-lg text-[#65554d] hover:bg-[#fff2ea] hover:text-[#29201D] disabled:opacity-30" aria-label={`Move ${activity.title} earlier`} title="Move earlier"><ChevronUp className="h-4 w-4" /></button>
                                                                <button type="button" onClick={() => moveActivity(activity._id, day._id, index + 2)} disabled={Boolean(busy) || index === dayActivities.length - 1} className="grid size-[40px] place-items-center rounded-lg text-[#65554d] hover:bg-[#fff2ea] hover:text-[#29201D] disabled:opacity-30" aria-label={`Move ${activity.title} later`} title="Move later"><ChevronDown className="h-4 w-4" /></button>
                                                                <select
                                                                    aria-label={`Move ${activity.title} to another day`}
                                                                    value={day._id}
                                                                    disabled={Boolean(busy)}
                                                                    onChange={(event) => moveActivity(activity._id, event.target.value, (days.find((item) => item._id === event.target.value)?.activities || []).length)}
                                                                    className="min-h-[40px] max-w-24 rounded-md border border-[#EAE2D9] bg-white px-1.5 py-1.5 text-[14px] text-[#51443e] disabled:opacity-50"
                                                                >
                                                                    {days.map((destination) => <option key={destination._id} value={destination._id}>Day {destination.dayNumber}</option>)}
                                                                </select>
                                                                <button type="button" onClick={() => { setActivityError(""); setEditor({ dayId: day._id, activity }); }} disabled={Boolean(busy)} title="Edit activity" className="ml-auto grid size-[40px] place-items-center rounded-lg text-[#65554d] hover:bg-[#fff2ea] hover:text-[#9B4A3E] disabled:opacity-50" aria-label={`Edit ${activity.title}`}><Pencil className="h-3.5 w-3.5" /></button>
                                                                <button type="button" onClick={() => handleDeleteActivity(activity)} title="Delete activity" disabled={Boolean(busy)} className="grid size-[40px] place-items-center rounded-lg text-[#65554d] hover:bg-[#fff2ea] hover:text-red-700 disabled:opacity-50" aria-label={`Delete ${activity.title}`}><Trash2 className="h-3.5 w-3.5" /></button>
                                                            </div>
                                                        )}
                                                    </div>
                                            </li>
                                        ))}
                                    </ul>
                                ) : (
                                    <p className="mt-5 rounded-[16px] border border-dashed border-[#dfd1c2] p-5 text-center text-[15px] text-[#65554d]">
                                        {canEdit ? "Nothing planned yet. Add a stop or meal." : "No activities planned yet."}
                                    </p>
                                )}

                                {dayReservations.length > 0 && (
                                    <div className="mt-6">
                                        <h4 className="text-[17px] font-bold">Bookings</h4>
                                        <ul className="mt-2 space-y-2">
                                            {dayReservations.map((reservation) => (
                                                <li key={reservation._id} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] text-[#51443E]">
                                                    <span className="w-full text-[16px] font-semibold">{reservation.title}</span>
                                                    <BookingPills reservation={reservation} />
                                                    {reservation.time && <span>{reservation.time}</span>}
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                )}

                                {!session.guest && <DayComments
                                    tripId={tripId}
                                    day={day}
                                    session={session}
                                    user={user}
                                    role={role}
                                    setDays={setDays}
                                />}
                            </li>
                        );
                    })}
                </ol> : <p className="rounded-2xl border border-dashed border-[#EAE2D9] bg-white p-6 text-sm text-[#786A62]">Trip dates haven’t been set yet, so there are no itinerary days to show.</p>}
                </>
            )}
            <ExplorePlacesMap destination={destination} enabled={active} />
            {editor && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#29201D]/45 p-4 backdrop-blur-sm"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget && !busy) setEditor(null);
                    }}
                    onKeyDown={(event) => {
                        if (event.key === "Escape" && !busy) setEditor(null);
                    }}
                >
                    <section role="dialog" aria-modal="true" aria-labelledby="activity-dialog-title" className="my-auto w-full max-w-xl space-y-4 rounded-3xl bg-[#FFFCF7] p-5 shadow-[0_24px_80px_rgba(41,32,29,0.24)] sm:p-6">
                        <TripSectionHeading
                            label={`Day ${days.find((day) => day._id === editor.dayId)?.dayNumber}`}
                            title={editor.activity ? "Edit activity" : "Add to the itinerary"}
                            dialogTitleId="activity-dialog-title"
                            description="Keep the key details handy for your crew."
                        >
                            <button type="button" onClick={() => setEditor(null)} disabled={Boolean(busy)} aria-label="Close activity form" className="rounded-full p-2 text-[#786A62] hover:bg-[#F5EFE8] disabled:opacity-50"><X className="h-5 w-5" /></button>
                        </TripSectionHeading>
                        <ActivityForm activity={editor.activity} busy={Boolean(busy)} onCancel={() => setEditor(null)} onSave={handleSaveActivity} />
                    </section>
                </div>
            )}
        </section>
    );
};

export default TripItinerary;
