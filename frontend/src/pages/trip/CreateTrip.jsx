import { useContext, useLayoutEffect, useRef, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { ArrowRight, X } from "lucide-react";
import map from "../../assets/map.webp";
import { buttonStyles } from "../../components/ui/buttonStyles.js";
import AuthLayout, { AuthHeading } from "../auth/AuthLayout.jsx";
import AppHeader from "../../components/layout/AppHeader.jsx";
import DestinationCombobox from "../../components/ui/DestinationCombobox.jsx";
import { createTrip } from "../../services/TripService.js";
import AuthContext from "../../context/AuthContext.jsx";
import posthog, { isPostHogConfigured } from "../../services/posthog.js";
import posthogLogger from "../../services/posthogLogger.js";

const fieldClass = `auth-input min-h-[48px] w-full min-w-0 rounded-[14px] border border-[#dfd1c2] bg-white px-[14px] py-[10px]
    text-[16px] font-normal text-[#342019] outline-none placeholder:text-[#99897f] hover:border-[#beaa95]
    focus:border-trail-coral aria-invalid:border-[#b42318] motion-safe:transition-colors`;

function Field({ name, label, error, children }) {
    return (
        <div className="min-w-0">
            <label htmlFor={name} className="mb-[6px] block text-[14px] font-bold">{label}</label>
            {children}
            {error && <p id={`${name}-error`} className="mt-1 text-[13px] text-[#b42318]">{error.message}</p>}
        </div>
    );
}

const CreateTrip = ({ modal = false, onClose, onGuestCreate }) => {
    const {
        register,
        control,
        handleSubmit,
        formState: { errors, isSubmitting },
        getValues,
    } = useForm({ mode: "onTouched" });
    const [serverError, setServerError] = useState("");
    const { session } = useContext(AuthContext);
    const navigate = useNavigate();
    const dialogRef = useRef(null);
    const today = new Date().toISOString().slice(0, 10);
    const startDate = useWatch({ control, name: "startDate" });

    useLayoutEffect(() => {
        if (!modal) return;
        const dialog = dialogRef.current;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        dialog.showModal();
        return () => {
            dialog.close();
            document.body.style.overflow = previousOverflow;
        };
    }, [modal]);

    const onSubmit = async (data) => {
        setServerError("");
        try {
            const result = onGuestCreate ? await onGuestCreate(data) : await createTrip(data, session);
            const creationSurface = onGuestCreate ? "guest" : modal ? "dashboard_modal" : "trip_page";
            if (isPostHogConfigured) {
                posthog.capture("trip_created", {
                    creation_surface: creationSurface,
                });
            }
            posthogLogger.info("trip creation completed", {
                operation: "trip_creation",
                creation_surface: creationSurface,
            });
            if (!onGuestCreate) navigate(`/trips/${result.data._id}`);
        } catch (error) {
            console.error("Trip creation error:", error);
            setServerError(error.message);
        }
    };

    const formContent = (
        <form onSubmit={handleSubmit(onSubmit)} noValidate
            className={onGuestCreate ? "mt-[26px]" : "bg-[#fffbf2] p-[32px] font-copy text-[16px] leading-[1.5] text-[#342019] phone:p-[20px]"}>
            {!onGuestCreate && (
                <header className="mb-[24px] flex items-start gap-[16px] phone:gap-[10px]">
                    <img src={map} alt="" className="size-[76px] -rotate-6 object-contain phone:size-[54px] tiny:hidden" />
                    <div className="flex-1">
                        <h1 id="create-trip-title" className="m-0 text-[38px] leading-[1.1] font-extrabold tracking-[-.006em] phone:text-[30px]">
                            New <span className="text-trail-coral">trip.</span>
                        </h1>
                        <p className="mt-2 text-[15px] text-[#624e44]">You can invite your crew and plan each day next.</p>
                    </div>
                    {modal && (
                        <button type="button" onClick={onClose} disabled={isSubmitting} aria-label="Close create trip dialog"
                            className="grid size-[44px] place-items-center rounded-full bg-[#fff0df] hover:bg-[#ffe3d8] disabled:opacity-50 motion-safe:transition-colors">
                            <X size={20} aria-hidden="true" />
                        </button>
                    )}
                </header>
            )}

            <div className="grid gap-[18px] phone:gap-[14px]">
                <Field name="title" label="Trip name" error={errors.title}>
                    <input id="title" className={fieldClass} placeholder="e.g. Goa with the crew"
                        aria-invalid={!!errors.title} aria-describedby={errors.title && "title-error"}
                        {...register("title", {
                            required: "Trip title is required.",
                            minLength: { value: 2, message: "Title must be at least 2 characters." },
                            maxLength: { value: 60, message: "Title must be at most 60 characters." },
                        })} />
                </Field>
                <Field name="destination" label="Destination" error={errors.destination}>
                    <Controller name="destination" control={control}
                        rules={{
                            required: "Destination is required.",
                            minLength: { value: 2, message: "Destination must be at least 2 characters." },
                            maxLength: { value: 60, message: "Destination must be at most 60 characters." },
                        }}
                        render={({ field }) => (
                            <DestinationCombobox id="destination" inputClassName={fieldClass} error={errors.destination}
                                aria-describedby={errors.destination && "destination-error"} {...field} />
                        )} />
                </Field>
                <div className="grid grid-cols-2 gap-[16px] max-[420px]:grid-cols-1">
                    <Field name="startDate" label="Start date" error={errors.startDate}>
                        <input id="startDate" className={fieldClass} type="date" min={today}
                            aria-invalid={!!errors.startDate} aria-describedby={errors.startDate && "startDate-error"}
                            {...register("startDate", { required: "Start date is required." })} />
                    </Field>
                    <Field name="endDate" label="End date" error={errors.endDate}>
                        <input id="endDate" className={fieldClass} type="date" min={startDate || today}
                            aria-invalid={!!errors.endDate} aria-describedby={errors.endDate && "endDate-error"}
                            {...register("endDate", {
                                required: "End date is required.",
                                validate: end => end >= getValues("startDate") || "End date must be on or after the start date.",
                            })} />
                    </Field>
                </div>
                <Field name="description" label={<>Description <span className="font-normal text-[#786a62]">(optional)</span></>}>
                    <textarea id="description" rows={2} className={`${fieldClass} block resize-y`}
                        placeholder="What are you looking forward to?" {...register("description")} />
                </Field>
            </div>
            {serverError && <p role="alert" className="mt-4 rounded-xl bg-[#fff0ed] px-4 py-3 text-[14px] text-[#a33128]">{serverError}</p>}
            <div className="mt-[26px] flex items-center justify-between gap-3 pb-1">
                {!onGuestCreate && (
                    <button type="button" onClick={modal ? onClose : () => navigate("/dashboard")} disabled={isSubmitting}
                        className="min-h-[44px] rounded-full px-3 text-[15px] font-bold text-[#65554d] hover:bg-[#fff0df] motion-safe:transition-colors">
                        {modal ? "Cancel" : "Back to trips"}
                    </button>
                )}
                <button type="submit" disabled={isSubmitting} className={buttonStyles({ size: "form", className: onGuestCreate ? "w-full" : "phone:flex-1 tiny:px-2" })}>
                    {isSubmitting ? "Creating trip…" : <>Create trip <ArrowRight size={18} aria-hidden="true" /></>}
                </button>
            </div>
        </form>
    );

    if (onGuestCreate) {
        return (
            <AuthLayout>
                <AuthHeading title="Plan your" accent="trip.">
                    Start without an account. Your trip is saved in this browser until you sign up.
                </AuthHeading>
                {formContent}
            </AuthLayout>
        );
    }

    if (modal) {
        return (
            <dialog ref={dialogRef} aria-labelledby="create-trip-title"
                className="m-auto max-h-[calc(100dvh-24px)] w-[min(600px,100%-24px)] max-w-none overflow-y-auto overscroll-contain
                    rounded-[28px] shadow-[0_24px_80px_#34201938] backdrop:bg-[#342019]/45 backdrop:backdrop-blur-[3px]
                    motion-safe:transition motion-safe:duration-200 motion-safe:starting:translate-y-2 motion-safe:starting:opacity-0"
                onCancel={event => {
                    event.preventDefault();
                    if (!isSubmitting) onClose();
                }}
                onMouseDown={event => {
                    if (event.target === event.currentTarget && !isSubmitting) onClose();
                }}>
                {formContent}
            </dialog>
        );
    }

    return (
        <div className="min-h-svh bg-[#fff0df]">
            <AppHeader />
            <main className="mx-auto my-6 w-[min(600px,100%-24px)] overflow-hidden rounded-[28px] shadow-lg">
                {formContent}
            </main>
        </div>
    );
};

export default CreateTrip;
