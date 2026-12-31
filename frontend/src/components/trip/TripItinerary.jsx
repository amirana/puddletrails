import ItineraryActions, { Action } from "./ItineraryActions.jsx";
import ItineraryBooking from "./ItineraryBooking.jsx";
import TripSectionHeading from "./TripSectionHeading.jsx";
import { useRef, useState } from "react";
import {
    ChevronLeft,
    ChevronRight,
    ChevronDown,
    ChevronUp,
    CalendarDays,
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

function duration(start, end) {
    if (!start || !end) return "";
    const minutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
    const total = minutes(end) - minutes(start);
    if (!(total > 0)) return "";
    const hours = Math.floor(total / 60);
    return [hours && `${hours}h`, total % 60 && `${total % 60}m`].filter(Boolean).join(" ");
}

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
    onOpenBooking,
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

            {(error || (!editor && activityError)) && <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error || activityError}</p>}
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
                                aria-label={`Day ${day.dayNumber}, ${dayDate}${canEdit ? ". Drop activities here to move them to this day." : ""}`}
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
                                <header className="mb-4 flex items-center gap-3">
                                    <span className={`shrink-0 rounded-xl px-3 py-2 text-[14px] font-bold ${dayColors[dayIndex % dayColors.length]}`}>Day {day.dayNumber}</span>
                                    <div>
                                        <h3 className="font-scoutie text-[22px] leading-tight font-extrabold phone:text-[20px]">{dayDate}</h3>
                                        <p className="text-[13px] text-[#65554d]">
                                            {dayActivities.length} {dayActivities.length === 1 ? "activity" : "activities"}
                                            {" · "}{dayReservations.length} {dayReservations.length === 1 ? "booking" : "bookings"}
                                        </p>
                                    </div>
                                </header>

                                {dayActivities.length > 0 ? (
                                    <ul aria-label="Activities">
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
                                                className={`relative grid grid-cols-[54px_20px_minmax(0,1fr)_auto] items-start gap-x-2 phone:gap-x-1 ${draggedActivityId === activity._id ? "opacity-40" : ""}`}
                                            >
                                                <div className="pt-2 text-right text-[14px] leading-5 font-bold tabular-nums">
                                                    {activity.startTime || "TBD"}
                                                    {activity.endTime && <span className="block text-[13px] font-normal text-[#65554d]"><span className="sr-only"> to </span>{activity.endTime}</span>}
                                                </div>
                                                <div aria-hidden="true" className="relative flex justify-center self-stretch">
                                                    {(canEdit || index < dayActivities.length - 1) && <span className="absolute top-4 -bottom-4 w-0.5 bg-[#f6d7c9]" />}
                                                    <span className="relative mt-3 size-3 rounded-full border-2 border-white bg-trail-coral ring-1 ring-[#f8c4b4]" />
                                                </div>
                                                <div className="min-w-0 pt-1.5 pb-4">
                                                    <h4 className="text-[17px] leading-snug font-bold text-[#29201D]">{activity.title}</h4>
                                                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] text-[#65554d] empty:hidden">
                                                        {duration(activity.startTime, activity.endTime)}
                                                        {activity.location && <span className="flex items-center gap-1"><MapPin size={14} className="shrink-0" />{activity.location}</span>}
                                                    </div>
                                                    {activity.description && <p className="mt-1 whitespace-pre-wrap text-[15px] leading-relaxed text-[#51443e]">{activity.description}</p>}
                                                    <details className="mt-1 text-[13px] text-[#65554d]">
                                                        <summary className="cursor-pointer hover:underline">Added by {memberName(activity.createdBy)}{activity.editedAt && " · edited"}</summary>
                                                        <p>{formatActivityTime(activity.createdAt)}</p>
                                                        {activity.editedAt && <p>Edited by {memberName(activity.updatedBy)} · {formatActivityTime(activity.editedAt)}</p>}
                                                    </details>
                                                </div>
                                                {canEdit && <div className="flex flex-col items-center">
                                                    <ItineraryActions label={`Actions for ${activity.title}`} busy={busy}>
                                                        <Action icon={Pencil} onClick={() => { setActivityError(""); setEditor({ dayId: day._id, activity }); }}>Edit activity</Action>
                                                        {days.length > 1 && <label className="flex items-center gap-3 rounded-xl pl-3 pr-2 hover:bg-[#fff2ea]">
                                                            <CalendarDays size={17} aria-hidden="true" />
                                                            <select aria-label={`Move ${activity.title} to another day`} value="" disabled={Boolean(busy)}
                                                                className="min-h-11 min-w-0 flex-1 cursor-pointer bg-transparent"
                                                                onChange={(event) => {
                                                                    const target = days.find(item => item._id === event.target.value);
                                                                    event.currentTarget.closest("dialog").close();
                                                                    moveActivity(activity._id, target._id, target.activities?.length || 0);
                                                                }}>
                                                                <option disabled value="">Move to another day</option>
                                                                {days.filter(item => item._id !== day._id).map(item => <option key={item._id} value={item._id}>Day {item.dayNumber}</option>)}
                                                            </select>
                                                        </label>}
                                                        {index > 0 && <Action icon={ChevronUp} onClick={() => moveActivity(activity._id, day._id, index - 1)}>Move up</Action>}
                                                        {index < dayActivities.length - 1 && <Action icon={ChevronDown} onClick={() => moveActivity(activity._id, day._id, index + 2)}>Move down</Action>}
                                                        <Action icon={Trash2} destructive onClick={() => handleDeleteActivity(activity)}>Delete activity</Action>
                                                    </ItineraryActions>
                                                    <GripVertical size={16} className="cursor-grab text-[#a5988e] active:cursor-grabbing phone:hidden" aria-label="Drag to reorder" />
                                                </div>}
                                            </li>
                                        ))}
                                    </ul>
                                ) : (
                                    <p className="mt-5 rounded-[16px] border border-dashed border-[#dfd1c2] p-5 text-center text-[15px] text-[#65554d]">
                                        {canEdit && !dayReservations.length ? "Nothing planned yet. Add a stop or meal." : "No activities planned yet."}
                                    </p>
                                )}

                                {canEdit && <button type="button" disabled={Boolean(busy)}
                                    onClick={() => { setActivityError(""); setEditor({ dayId: day._id, activity: null }); }}
                                    aria-label={`Add activity to day ${day.dayNumber}`}
                                    className={`relative inline-flex min-h-11 items-center gap-2 text-[14px] font-bold text-[#943528] hover:underline disabled:opacity-50 ${dayActivities.length ? "ml-[calc(54px+0.5rem)] phone:ml-[calc(54px+0.25rem)]" : "mt-2"}`}>
                                    <Plus className="size-5 rounded-full bg-[#ffede5] p-0.5" /> Add activity
                                </button>}

                                {dayReservations.length > 0 && (
                                    <ul aria-label="Bookings" className="mt-3 space-y-2">
                                        {dayReservations.map(reservation => (
                                            <ItineraryBooking key={reservation._id} reservation={reservation} onOpen={onOpenBooking} />
                                        ))}
                                    </ul>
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
                    className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#29201D]/45 p-4 backdrop-blur-sm phone:items-end phone:p-0"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget && !busy) setEditor(null);
                    }}
                    onKeyDown={(event) => {
                        if (event.key === "Escape" && !busy) setEditor(null);
                    }}
                >
                    <section role="dialog" aria-modal="true" aria-labelledby="activity-dialog-title" className="my-auto w-full phone:my-0 phone:max-h-[94dvh] phone:overflow-y-auto phone:rounded-b-none phone:pb-[calc(20px+env(safe-area-inset-bottom))] max-w-xl space-y-4 rounded-3xl bg-[#FFFCF7] p-5 shadow-[0_24px_80px_rgba(41,32,29,0.24)] sm:p-6">
                        <TripSectionHeading
                            label={`Day ${days.find((day) => day._id === editor.dayId)?.dayNumber}`}
                            title={editor.activity ? "Edit activity" : "Add to the itinerary"}
                            dialogTitleId="activity-dialog-title"
                            description="Keep the key details handy for your crew."
                        >
                            <button type="button" onClick={() => setEditor(null)} disabled={Boolean(busy)} aria-label="Close activity form" className="rounded-full p-2 text-[#786A62] hover:bg-[#F5EFE8] disabled:opacity-50"><X className="h-5 w-5" /></button>
                        </TripSectionHeading>
                        {activityError && <p role="alert" className="text-sm text-red-700">{activityError}</p>}
                        <ActivityForm activity={editor.activity} busy={Boolean(busy)} onCancel={() => setEditor(null)} onSave={handleSaveActivity} />
                    </section>
                </div>
            )}
        </section>
    );
};

export default TripItinerary;
