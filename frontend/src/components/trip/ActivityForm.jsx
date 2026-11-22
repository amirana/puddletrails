import { useForm } from "react-hook-form";
import { buttonStyles } from "../ui/buttonStyles.js";
import { tripField, tripFormCancel } from "./tripFormStyles.js";

const ActivityForm = ({ activity, onSave, onCancel, busy }) => {
    const {
        register,
        handleSubmit,
        getValues,
        formState: { errors, isSubmitting },
    } = useForm({
        defaultValues: {
            title: activity?.title || "",
            startTime: activity?.startTime || "",
            endTime: activity?.endTime || "",
            location: activity?.location || "",
            description: activity?.description || "",
        },
    });

    return (
        <form onSubmit={handleSubmit(onSave)} className="grid gap-4 sm:grid-cols-2" noValidate>
            <label className="text-sm font-semibold text-[#51443E] sm:col-span-2">
                Activity name
                <input
                    autoFocus
                    maxLength={120}
                    placeholder="e.g. Walk around the old town"
                    aria-invalid={Boolean(errors.title)}
                    {...register("title", {
                        required: "Give this activity a name.",
                        maxLength: { value: 120, message: "Use 120 characters or fewer." },
                    })}
                    className={tripField}
                />
                {errors.title && <span className="mt-1 block text-xs font-normal text-red-600">{errors.title.message}</span>}
            </label>
            <label className="text-sm font-semibold text-[#51443E]">
                Start time <span className="text-[#E9573F]" aria-hidden="true">*</span>
                <input type="time" required aria-invalid={Boolean(errors.startTime)} {...register("startTime", { required: "Choose a start time." })} className={tripField} />
                {errors.startTime && <span className="mt-1 block text-xs font-normal text-red-600">{errors.startTime.message}</span>}
            </label>
            <label className="text-sm font-semibold text-[#51443E]">
                End time <span className="text-[#E9573F]" aria-hidden="true">*</span>
                <input type="time" required aria-invalid={Boolean(errors.endTime)} {...register("endTime", { required: "Choose an end time.", validate: (value) => !getValues("startTime") || value > getValues("startTime") || "End time must be later than start time." })} className={tripField} />
                {errors.endTime && <span className="mt-1 block text-xs font-normal text-red-600">{errors.endTime.message}</span>}
            </label>
            <label className="text-sm font-semibold text-[#51443E] sm:col-span-2">
                Place <span className="font-normal text-[#8C7D74]">(optional)</span>
                <input maxLength={160} placeholder="Address or place name" {...register("location")} className={tripField} />
            </label>
            <label className="text-sm font-semibold text-[#51443E] sm:col-span-2">
                Notes <span className="font-normal text-[#8C7D74]">(optional)</span>
                <textarea maxLength={1000} rows={2} placeholder="Anything the group should know?" {...register("description")} className={`${tripField} resize-y`} />
            </label>
            <div className="flex justify-end gap-2 sm:col-span-2">
                <button type="button" onClick={onCancel} disabled={busy || isSubmitting} className={tripFormCancel}>Cancel</button>
                <button type="submit" disabled={busy || isSubmitting} className={buttonStyles()}>{isSubmitting ? "Saving…" : activity ? "Save activity" : "Add activity"}</button>
            </div>
        </form>
    );
};

export default ActivityForm;
