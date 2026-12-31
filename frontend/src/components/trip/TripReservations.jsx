import { Link } from "react-router-dom";
import BookingPills from "./BookingPills.jsx";
import TripSectionHeading from "./TripSectionHeading.jsx";
import { useCallback, useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { buttonStyles } from "../ui/buttonStyles.js";
import { tripField, tripFormCancel } from "./tripFormStyles.js";
import { CalendarDays, Clock3, FileText, Image as ImageIcon, Pencil, Plus, TicketCheck, Trash2, Upload, X } from "lucide-react";
import {
    createReservation,
    deleteReservation,
    deleteReservationAttachment,
    getReservations,
    updateReservation,
    uploadReservationAttachment,
} from "../../services/ReservationService.js";
import posthog, { isPostHogConfigured } from "../../services/posthog.js";

const TYPES = ["Flight", "Hotel", "Restaurant", "Transport", "Other"];

const today = () => {
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    return now.toISOString().slice(0, 10);
};

const displayDate = (value) => new Date(value).toLocaleDateString(undefined, {
    weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
});

const ReservationForm = ({ reservation, days, busy, onCancel, onSave }) => {
    const minDate = today();
    const originalDate = reservation?.date ? new Date(reservation.date).toISOString().slice(0, 10) : "";
    const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
        defaultValues: {
            title: reservation?.title || "",
            type: reservation?.type || "Flight",
            date: reservation?.date ? new Date(reservation.date).toISOString().slice(0, 10) : "",
            time: reservation?.time || "",
            confirmationNumber: reservation?.confirmationNumber || "",
            confirmed: reservation?.confirmed || false,
            notes: reservation?.notes || "",
            tripDayId: reservation?.tripDayId || "",
        },
    });
    const submit = (values) => onSave({ ...values, tripDayId: values.tripDayId || null });

    return (
        <form onSubmit={handleSubmit(submit)} className="grid gap-4 sm:grid-cols-2" noValidate>
            <label className="text-sm font-semibold text-[#51443E] sm:col-span-2">Reservation name
                <input maxLength={120} placeholder="e.g. Evening flight to Rome" aria-invalid={Boolean(errors.title)} {...register("title", { required: "Enter a reservation name.", maxLength: { value: 120, message: "Use 120 characters or fewer." } })} className={tripField} />
                {errors.title && <span className="mt-1 block text-xs font-normal text-red-600">{errors.title.message}</span>}
            </label>
            <label className="text-sm font-semibold text-[#51443E]">Type
                <select {...register("type", { required: "Choose a reservation type." })} className={tripField}>
                    {TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
                </select>
            </label>
            <label className="text-sm font-semibold text-[#51443E]">Date
                <input type="date" min={minDate} aria-invalid={Boolean(errors.date)} {...register("date", { required: "Choose a reservation date.", validate: (value) => value >= minDate || (value === originalDate) || "Reservation date cannot be before today." })} className={tripField} />
                {errors.date && <span className="mt-1 block text-xs font-normal text-red-600">{errors.date.message}</span>}
            </label>
            <label className="text-sm font-semibold text-[#51443E]">Time <span className="font-normal text-[#786A62]">(optional)</span>
                <input type="time" {...register("time")} className={tripField} />
            </label>
            <label className="text-sm font-semibold text-[#51443E]">Attach to itinerary day <span className="font-normal text-[#786A62]">(optional)</span>
                <select {...register("tripDayId")} className={tripField}>
                    <option value="">Trip-wide reservation</option>
                    {days.map((day) => <option key={day._id} value={day._id}>Day {day.dayNumber} · {displayDate(day.date)}</option>)}
                </select>
            </label>
            <label className="text-sm font-semibold text-[#51443E] sm:col-span-2">Confirmation number <span className="font-normal text-[#786A62]">(optional)</span>
                <input maxLength={100} {...register("confirmationNumber", { maxLength: { value: 100, message: "Use 100 characters or fewer." } })} className={tripField} />
                {errors.confirmationNumber && <span className="mt-1 block text-xs font-normal text-red-600">{errors.confirmationNumber.message}</span>}
            </label>
            <label className="inline-flex items-center gap-2 text-sm font-medium text-[#51443E] sm:col-span-2">
                <input type="checkbox" {...register("confirmed")} className="h-4 w-4 rounded border-[#D8CEC4] accent-[#E9573F] focus:ring-2 focus:ring-[#FFE4D8]" />
                Reservation is confirmed
            </label>
            <label className="text-sm font-semibold text-[#51443E] sm:col-span-2">Notes <span className="font-normal text-[#786A62]">(optional)</span>
                <textarea rows={3} maxLength={2000} {...register("notes", { maxLength: { value: 2000, message: "Use 2,000 characters or fewer." } })} className={`${tripField} resize-y`} />
                {errors.notes && <span className="mt-1 block text-xs font-normal text-red-600">{errors.notes.message}</span>}
            </label>
            <div className="flex justify-end gap-2 sm:col-span-2">
                <button type="button" onClick={onCancel} disabled={busy || isSubmitting} className={tripFormCancel}>Cancel</button>
                <button type="submit" disabled={busy || isSubmitting} className={buttonStyles()}>{isSubmitting ? "Saving…" : reservation ? "Save reservation" : "Add reservation"}</button>
            </div>
        </form>
    );
};

const TripReservations = ({ tripId, session, role, days, setDays, bookingId }) => {
    const selectedBooking = useRef(null);
    const bookingList = useRef(null);
    const [reservations, setReservations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [loadError, setLoadError] = useState(false);
    const [reloadCount, setReloadCount] = useState(0);
    const [busy, setBusy] = useState(false);
    const [uploadingReservationId, setUploadingReservationId] = useState("");
    const [formReservation, setFormReservation] = useState(undefined);
    const canEdit = role === "owner" || role === "editor";

    const saveReservations = useCallback((nextReservations) => {
        setReservations(nextReservations);
        setDays((current) => current.map((day) => ({
            ...day,
            reservations: nextReservations.filter((item) => String(item.tripDayId?._id || item.tripDayId || "") === day._id),
        })));
    }, [setDays]);

    useEffect(() => {
        let cancelled = false;
        const load = async () => {
            setLoading(true);
            setError("");
            setLoadError(false);
            try {
                const response = await getReservations(tripId, session);
                if (!cancelled) saveReservations(response.data);
            } catch (loadError) {
                if (!cancelled) {
                    setError(loadError.message);
                    setLoadError(true);
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        };
        load();
        return () => { cancelled = true; };
    }, [tripId, session, reloadCount, saveReservations]);

    // The first visit may still be fetching bookings when the tab opens.
    useEffect(() => {
        if (!bookingId || loading) return;
        const target = selectedBooking.current ?? bookingList.current;
        target.focus({ preventScroll: true });
        target.scrollIntoView({ block: "start" });
    }, [bookingId, loading]);

    const handleSave = async (values) => {
        setBusy(true);
        setError("");
        try {
            if (formReservation?._id) {
                const response = await updateReservation(tripId, formReservation._id, values, session);
                saveReservations(reservations.map((item) => item._id === response.data._id ? response.data : item).sort((a, b) => new Date(a.date) - new Date(b.date)));
            } else {
                const response = await createReservation(tripId, values, session);
                saveReservations([...reservations, response.data].sort((a, b) => new Date(a.date) - new Date(b.date)));
            }
            if (isPostHogConfigured) {
                posthog.capture("reservation_saved", {
                    action: formReservation?._id ? "updated" : "created",
                    reservation_type: values.type,
                    confirmed: Boolean(values.confirmed),
                    attached_to_day: Boolean(values.tripDayId),
                });
            }
            setFormReservation(undefined);
        } catch (saveError) {
            setError(saveError.message);
        } finally {
            setBusy(false);
        }
    };

    const handleDelete = async (reservation) => {
        if (!window.confirm(`Delete “${reservation.title}”?`)) return;
        setBusy(true);
        setError("");
        try {
            await deleteReservation(tripId, reservation._id, session);
            saveReservations(reservations.filter((item) => item._id !== reservation._id));
        } catch (deleteError) {
            setError(deleteError.message);
        } finally {
            setBusy(false);
        }
    };

    const toggleConfirmed = async (reservation) => {
        setBusy(true);
        setError("");
        try {
            const tripDayId = reservation.tripDayId?._id || reservation.tripDayId || null;
            const response = await updateReservation(tripId, reservation._id, { ...reservation, tripDayId, confirmed: !reservation.confirmed }, session);
            saveReservations(reservations.map((item) => item._id === response.data._id ? response.data : item));
            if (isPostHogConfigured) {
                posthog.capture("reservation_confirmation_updated", {
                    confirmed: !reservation.confirmed,
                });
            }
        } catch (toggleError) {
            setError(toggleError.message);
        } finally {
            setBusy(false);
        }
    };

    const handleUploadAttachment = async (reservation, file) => {
        if (file.size > 10 * 1024 * 1024) {
            setError("Choose a file that is 10 MB or smaller.");
            return;
        }
        setBusy(true);
        setUploadingReservationId(reservation._id);
        setError("");
        try {
            const response = await uploadReservationAttachment(tripId, reservation._id, file, session);
            saveReservations(reservations.map((item) => item._id === response.data._id ? response.data : item));
        } catch (uploadError) {
            setError(uploadError.message);
        } finally {
            setUploadingReservationId("");
            setBusy(false);
        }
    };

    const handleDeleteAttachment = async (reservation, attachment) => {
        if (!window.confirm(`Remove “${attachment.originalName}” from this reservation?`)) return;
        setBusy(true);
        setError("");
        try {
            const response = await deleteReservationAttachment(tripId, reservation._id, attachment._id, session);
            saveReservations(reservations.map((item) => item._id === response.data._id ? response.data : item));
        } catch (deleteError) {
            setError(deleteError.message);
        } finally {
            setBusy(false);
        }
    };

    const dayLabel = (tripDayId) => {
        const day = days.find((item) => item._id === tripDayId);
        return day ? `Day ${day.dayNumber} · ${displayDate(day.date)}` : "Trip-wide";
    };

    return (
        <section ref={bookingList} tabIndex={-1} aria-label="Bookings" className="scroll-mt-6 space-y-4">
            <TripSectionHeading title="Bookings">
                {canEdit && formReservation === undefined && <button type="button" onClick={() => { setError(""); setFormReservation(null); }} className={buttonStyles()}><Plus className="h-4 w-4" /> Add reservation</button>}
            </TripSectionHeading>

            {error && !loadError && <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</p>}
            {loading ? (
                <div className="space-y-3" aria-label="Loading reservations"><div className="h-24 animate-pulse rounded-2xl bg-[#F7F0E8]" /><div className="h-24 animate-pulse rounded-2xl bg-[#F7F0E8]" /></div>
            ) : loadError ? (
                <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-6 text-center">
                    <p className="text-sm text-red-700">{error || "Reservations could not be loaded."}</p>
                    <button type="button" onClick={() => setReloadCount((count) => count + 1)} className="mt-2 text-sm font-semibold text-red-800 underline">Try again</button>
                </div>
            ) : !reservations.length ? (
                <div className="rounded-[22px] bg-[#fff0df] px-5 py-10 text-center">
                    <TicketCheck className="mx-auto h-7 w-7 text-[#A99A90]" />
                    <p className="mt-2 text-sm font-semibold text-[#29201D]">No reservations yet</p>
                    <p className="mt-1 text-xs text-[#786A62]">Add a flight, hotel, restaurant, or other booking for this trip.</p>
                </div>
            ) : (
                <ul className="space-y-4">
                    {reservations.map((reservation) => (
                        <li key={reservation._id} ref={reservation._id === bookingId ? selectedBooking : null}
                            tabIndex={-1} aria-label={reservation.title}
                            className="scroll-mt-6 focus:ring-2 focus:ring-inset focus:ring-trail-coral focus:outline-none rounded-[22px] border border-[#eae2d9] bg-white p-4 wrap-anywhere sm:p-5">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2.5">
                                        <h3 className="font-scoutie text-[21px] font-extrabold text-[#342019]">{reservation.title}</h3>
                                        <BookingPills reservation={reservation} disabled={!canEdit || busy} onToggle={() => toggleConfirmed(reservation)} />
                                    </div>
                                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-[#65554D]">
                                        <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5 text-[#A99A90]" />{displayDate(reservation.date)}</span>
                                        {reservation.time && <span className="inline-flex items-center gap-1.5"><Clock3 className="h-3.5 w-3.5 text-[#A99A90]" />{reservation.time}</span>}
                                        <span>{dayLabel(reservation.tripDayId)}</span>
                                    </div>
                                    {reservation.confirmationNumber && <p className="mt-3 text-xs text-[#65554D]"><span className="font-semibold">Confirmation:</span> {reservation.confirmationNumber}</p>}
                                    {reservation.notes && <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[#65554D]">{reservation.notes}</p>}
                                    <div className="mt-4 flex flex-wrap items-center gap-2">
                                        {session.guest ? (
                                            <Link to="/signup" className="py-2 text-[14px] font-bold text-[#943528] hover:underline">Sign up to attach files</Link>
                                        ) : canEdit && (
                                            <label className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#EAE2D9] px-2.5 py-1.5 text-xs font-semibold text-[#51443E] hover:bg-[#FFFCF7] focus-within:ring-2 focus-within:ring-[#FFE4D8] ${busy ? "pointer-events-none opacity-50" : ""}`}>
                                                <Upload className="h-3.5 w-3.5" /> {uploadingReservationId === reservation._id ? "Uploading…" : "Attach file"}
                                                <input
                                                    type="file"
                                                    accept="application/pdf,image/jpeg,image/png,image/webp,image/gif"
                                                    disabled={busy || (reservation.attachments || []).length >= 5}
                                                    onChange={(event) => {
                                                        const file = event.target.files?.[0];
                                                        if (file) handleUploadAttachment(reservation, file);
                                                        event.target.value = "";
                                                    }}
                                                    className="sr-only"
                                                />
                                            </label>
                                        )}
                                        {(reservation.attachments || []).length >= 5 && <span className="text-xs text-[#786A62]">5 file limit reached</span>}
                                    </div>
                                    {(reservation.attachments || []).length > 0 && (
                                        <ul className="mt-3 space-y-2">
                                            {reservation.attachments.map((attachment) => {
                                                const isImage = attachment.resourceType === "image";
                                                return (
                                                    <li key={attachment._id} className="flex items-center gap-2 text-xs">
                                                        {isImage ? <ImageIcon className="h-3.5 w-3.5 shrink-0 text-[#A99A90]" /> : <FileText className="h-3.5 w-3.5 shrink-0 text-[#A99A90]" />}
                                                        <a href={attachment.url} target="_blank" rel="noreferrer" className="min-w-0 truncate font-medium text-[#C94F3D] underline decoration-[#F4C9BC] underline-offset-2 hover:text-[#9B3F32]">
                                                            {attachment.originalName}
                                                        </a>
                                                        <span className="shrink-0 text-[#A99A90]">{attachment.bytes < 1024 * 1024 ? `${Math.max(1, Math.round(attachment.bytes / 1024))} KB` : `${(attachment.bytes / (1024 * 1024)).toFixed(1)} MB`}</span>
                                                        {canEdit && <button type="button" disabled={busy} onClick={() => handleDeleteAttachment(reservation, attachment)} aria-label={`Remove ${attachment.originalName}`} className="rounded p-1 text-[#A99A90] hover:bg-red-50 hover:text-red-700 disabled:opacity-50"><Trash2 className="h-3.5 w-3.5" /></button>}
                                                    </li>
                                                );
                                            })}
                                        </ul>
                                    )}
                                </div>
                                {canEdit && <div className="flex shrink-0 gap-1">
                                    <button type="button" disabled={busy} onClick={() => { setError(""); setFormReservation(reservation); }} aria-label={`Edit ${reservation.title}`} className="rounded-md p-1.5 text-[#786A62] hover:bg-[#F7F0E8] hover:text-[#C94F3D] disabled:opacity-50"><Pencil className="h-4 w-4" /></button>
                                    <button type="button" disabled={busy} onClick={() => handleDelete(reservation)} aria-label={`Delete ${reservation.title}`} className="rounded-md p-1.5 text-[#786A62] hover:bg-red-50 hover:text-red-700 disabled:opacity-50"><Trash2 className="h-4 w-4" /></button>
                                </div>}
                            </div>
                        </li>
                    ))}
                </ul>
            )}
            {formReservation !== undefined && (
                <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#29201D]/45 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setFormReservation(undefined); }}>
                    <section role="dialog" aria-modal="true" aria-labelledby="reservation-dialog-title" className="my-auto max-h-[92vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-3xl bg-[#FFFCF7] p-5 shadow-[0_24px_80px_rgba(41,32,29,0.24)] sm:p-6">
                        <TripSectionHeading
                            label="Trip logistics"
                            title={formReservation ? "Edit booking" : "Add a booking"}
                            dialogTitleId="reservation-dialog-title"
                            description="Flights, stays, and plans that are already booked."
                        >
                            <button type="button" onClick={() => setFormReservation(undefined)} disabled={busy} aria-label="Close booking form" className="rounded-full p-2 text-[#786A62] hover:bg-[#F5EFE8] disabled:opacity-50"><X className="h-5 w-5" /></button>
                        </TripSectionHeading>
                        {error && !loadError && <p className="mb-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>}
                        <ReservationForm reservation={formReservation} days={days} busy={busy} onCancel={() => setFormReservation(undefined)} onSave={handleSave} />
                    </section>
                </div>
            )}
        </section>
    );
};

export default TripReservations;
