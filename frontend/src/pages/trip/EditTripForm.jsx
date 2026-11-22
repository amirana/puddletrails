import { useState, useEffect, useContext } from "react";
import { useParams } from "react-router-dom";
import { useForm, Controller } from "react-hook-form";
import TripSectionHeading from "../../components/trip/TripSectionHeading.jsx";
import { tripField, tripFormCancel } from "../../components/trip/tripFormStyles.js";
import { buttonStyles } from "../../components/ui/buttonStyles.js";
import DestinationCombobox from "../../components/ui/DestinationCombobox.jsx";
import { updateTrip as updateTripService } from "../../services/TripService.js";
import { Pencil } from "lucide-react";
import AuthContext from "../../context/AuthContext.jsx";
import posthog, { isPostHogConfigured } from "../../services/posthog.js";

const EditTripForm = ({ trip, setTrip, days = [] }) => {
    const { tripId } = useParams();
    const { accessToken } = useContext(AuthContext);

    const [isEditing, setIsEditing] = useState(false);
    const [submitError, setSubmitError] = useState("");
    const today = new Date();
    today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
    const todayDate = today.toISOString().slice(0, 10);
    const originalStartDate = trip?.startDate ? new Date(trip.startDate).toISOString().slice(0, 10) : "";
    const originalEndDate = trip?.endDate ? new Date(trip.endDate).toISOString().slice(0, 10) : "";

    const {
        register,
        handleSubmit,
        reset,
        control,
        getValues,
        formState: { isSubmitting, errors },
    } = useForm({
        defaultValues: {
            title: "",
            destination: "",
            startDate: "",
            endDate: "",
            description: "",
        },
    });

    useEffect(() => {
        if (trip) {
            reset({
                title: trip.title || "",
                destination: trip.destination || "",
                startDate: trip.startDate
                    ? new Date(trip.startDate).toISOString().split("T")[0]
                    : "",
                endDate: trip.endDate
                    ? new Date(trip.endDate).toISOString().split("T")[0]
                    : "",
                description: trip.description || "",
            });
        }
    }, [trip, reset]);

    const onSubmit = async (data) => {
        setSubmitError("");
        try {
            const utcDay = (value) => Date.UTC(...value.split("-").map((part, index) => index === 1 ? Number(part) - 1 : Number(part)));
            const nextDayCount = Math.floor((utcDay(data.endDate) - utcDay(data.startDate)) / 86_400_000) + 1;
            const currentDayCount = Math.floor((utcDay(trip.endDate.slice(0, 10)) - utcDay(trip.startDate.slice(0, 10))) / 86_400_000) + 1;
            const commentsOnRemovedDays = nextDayCount < currentDayCount
                ? days.filter((day) => day.dayNumber > nextDayCount).reduce((count, day) => count + (day.comments?.length || 0), 0)
                : 0;
            if (commentsOnRemovedDays && !window.confirm(`Shortening this trip will delete ${commentsOnRemovedDays} comment${commentsOnRemovedDays === 1 ? "" : "s"} and any replies on the removed days. Continue?`)) return;

            const tripUpdate = {
                ...data,
                ...(commentsOnRemovedDays ? { confirmCommentDeletion: true } : {}),
            };
            let response;
            try {
                response = await updateTripService(tripId, tripUpdate, accessToken);
            } catch (error) {
                if (!tripUpdate.confirmCommentDeletion && error.message.includes("Confirm to continue")) {
                    if (!window.confirm("Shortening this trip will delete comments and replies on the removed days. Continue?")) return;
                    response = await updateTripService(tripId, { ...tripUpdate, confirmCommentDeletion: true }, accessToken);
                } else {
                    throw error;
                }
            }

            setTrip((prev) => ({
                ...response.data,
                role: prev.role,
                members: prev.members,
            }));
            if (isPostHogConfigured) {
                posthog.capture("trip_updated", {
                    shortened: nextDayCount < currentDayCount,
                });
            }
            setIsEditing(false);
        } catch (error) {
            setSubmitError(error.message || "Unable to save trip changes.");
        }
    };

    const cancelEditing = () => {
        reset({
            title: trip.title || "",
            destination: trip.destination || "",
            startDate: trip.startDate ? new Date(trip.startDate).toISOString().split("T")[0] : "",
            endDate: trip.endDate ? new Date(trip.endDate).toISOString().split("T")[0] : "",
            description: trip.description || "",
        });
        setSubmitError("");
        setIsEditing(false);
    };

    return (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <TripSectionHeading
                label="Trip details"
                title={isEditing ? "Edit trip details" : "About this trip"}
            >
                {!isEditing && (trip.role === "owner" || trip.role === "editor") && (
                    <button
                        type="button"
                        onClick={() => { setSubmitError(""); setIsEditing(true); }}
                        className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[#EAE2D9] bg-white px-4 text-sm font-semibold text-[#51443E] transition hover:bg-[#FFF4E3]"
                    >
                        <Pencil className="h-3.5 w-3.5" /> Edit trip
                    </button>
                )}
            </TripSectionHeading>

            {isEditing ? (
                <div className="grid gap-4 rounded-2xl border border-[#F1D7C0] bg-[#FFF4E3] p-4 sm:grid-cols-2 sm:p-5">
                    <label className="text-sm font-semibold text-[#51443E]">
                        Trip name
                        <input
                            {...register("title", {
                                required: "Title is required",
                                minLength: { value: 2, message: "Use at least 2 characters." },
                                maxLength: { value: 100, message: "Keep the title under 100 characters." },
                            })}
                            aria-invalid={Boolean(errors.title)}
                            className={tripField}
                        />
                        {errors.title && <span className="mt-1 block text-xs font-normal text-red-600">{errors.title.message}</span>}
                    </label>
                    <div>
                        <label htmlFor="edit-trip-destination" className="text-sm font-semibold text-[#51443E]">Destination</label>
                        <Controller
                            name="destination"
                            control={control}
                            rules={{
                                required: "Destination is required.",
                                minLength: { value: 2, message: "Destination must be at least 2 characters." },
                                maxLength: { value: 60, message: "Destination must be at most 60 characters." },
                            }}
                            render={({ field }) => (
                                <DestinationCombobox
                                    id="edit-trip-destination"
                                    value={field.value}
                                    onChange={field.onChange}
                                    error={errors.destination}
                                    inputClassName={tripField}
                                />
                            )}
                        />
                        {errors.destination && <span className="mt-1 block text-xs font-normal text-red-600">{errors.destination.message}</span>}
                    </div>
                    <label className="text-sm font-semibold text-[#51443E]">
                        Start date
                        <input
                            type="date"
                            min={todayDate}
                            aria-invalid={Boolean(errors.startDate)}
                            {...register("startDate", {
                                required: "Start date is required",
                                validate: (value) => value >= todayDate || value === originalStartDate || "Start date cannot be before today.",
                            })}
                            className={tripField}
                        />
                        {errors.startDate && <span className="mt-1 block text-xs font-normal text-red-600">{errors.startDate.message}</span>}
                    </label>
                    <label className="text-sm font-semibold text-[#51443E]">
                        End date
                        <input
                            type="date"
                            min={todayDate}
                            aria-invalid={Boolean(errors.endDate)}
                            {...register("endDate", {
                                required: "End date is required",
                                validate: (value) => {
                                    if (value < todayDate && value !== originalEndDate) return "End date cannot be before today.";
                                    return value >= getValues("startDate") || "End date must be on or after the start date.";
                                },
                            })}
                            className={tripField}
                        />
                        {errors.endDate && <span className="mt-1 block text-xs font-normal text-red-600">{errors.endDate.message}</span>}
                    </label>
                    <label className="text-sm font-semibold text-[#51443E] sm:col-span-2">
                        Description
                        <textarea {...register("description")} rows={3} className={tripField} />
                    </label>
                    <div className="flex justify-end gap-2 sm:col-span-2">
                        <button type="button" onClick={cancelEditing} className={tripFormCancel} aria-label="Cancel editing">
                            Cancel
                        </button>
                        <button type="submit" disabled={isSubmitting} className={buttonStyles()} aria-label="Save trip">
                            {isSubmitting ? "Saving…" : "Save"}
                        </button>
                    </div>
                </div>
            ) : (
                <p className="text-sm leading-6 text-[#65554D]">
                    {trip?.description ||
                        "No description added yet. Add a few details to capture the mood, plans, or goals for this trip."}
                </p>
            )}

            {submitError && <p className="border-l-2 border-red-400 bg-red-50/70 px-4 py-3 text-sm text-red-700" role="alert">{submitError}</p>}
        </form>
    );
};

export default EditTripForm;
