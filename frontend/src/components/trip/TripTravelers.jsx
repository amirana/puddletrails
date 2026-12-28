import { useState } from "react";
import { Mail, Plus, UserRound } from "lucide-react";
import { useForm } from "react-hook-form";
import { removeTraveler, saveTraveler } from "../../services/TripService.js";
import { buttonStyles } from "../ui/buttonStyles.js";
import { tripField, tripFormCancel } from "./tripFormStyles.js";

const rowAction = "rounded-lg px-3 py-2 text-xs font-semibold text-[#65554D] hover:bg-[#FFF0DF] disabled:opacity-50";

const TripTravelers = ({ tripId, session, travelers, setTravelers, canManage, onInvite, children }) => {
    const [editing, setEditing] = useState(null);
    const [removingId, setRemovingId] = useState("");
    const [error, setError] = useState("");
    const { register, reset, handleSubmit, formState: { errors, isSubmitting } } = useForm({
        defaultValues: { name: "" },
    });

    const startEditing = (traveler = { name: "" }) => {
        setError("");
        reset({ name: traveler.name });
        setEditing(traveler);
    };

    const save = async ({ name }) => {
        setError("");
        try {
            const { data } = await saveTraveler(tripId, name.trim(), session, editing._id);
            setTravelers((current) => editing._id
                ? current.map((traveler) => traveler._id === editing._id ? data : traveler)
                : [...current, data]);
            setEditing(null);
        } catch (requestError) {
            setError(requestError.message);
        }
    };

    const remove = async ({ _id, name }) => {
        if (!window.confirm(`Remove ${name} from this trip?`)) return;
        setError("");
        setRemovingId(_id);
        try {
            await removeTraveler(tripId, _id, session);
            setTravelers((current) => current.filter((traveler) => traveler._id !== _id));
            if (editing?._id === _id) setEditing(null);
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setRemovingId("");
        }
    };

    return (
        <>
            {canManage && (
                <div className="flex flex-wrap items-center gap-2">
                    <button type="button" onClick={() => startEditing()} disabled={isSubmitting} className={buttonStyles({ size: "compact" })}>
                        <Plus className="h-4 w-4" aria-hidden="true" /> Add traveler
                    </button>
                    <button type="button" onClick={() => onInvite()} className={`${tripFormCancel} gap-2`}>
                        <Mail className="h-4 w-4" aria-hidden="true" /> Invite by email
                    </button>
                </div>
            )}
            {canManage && editing && (
                <form onSubmit={handleSubmit(save)} className="space-y-3 rounded-2xl border border-[#EAE2D9] bg-white p-4">
                    <label className="block text-sm font-semibold text-[#51443E]">
                        Traveler name
                        <input
                            key={editing._id || "new"}
                            autoFocus
                            maxLength={80}
                            aria-invalid={Boolean(errors.name)}
                            {...register("name", { validate: (name) => Boolean(name.trim()) || "Enter a traveler name." })}
                            className={tripField}
                        />
                        {errors.name && <span className="mt-1 block text-xs font-normal text-red-600">{errors.name.message}</span>}
                    </label>
                    <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => { setEditing(null); setError(""); }} disabled={isSubmitting} className={tripFormCancel}>Cancel</button>
                        <button type="submit" disabled={isSubmitting} className={buttonStyles()}>{isSubmitting ? "Saving…" : "Save traveler"}</button>
                    </div>
                </form>
            )}
            {error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
            <div className="divide-y divide-[#eee7df] rounded-[22px] border border-[#eae2d9] bg-white px-5 phone:px-3">
                {children}
                {travelers.map((traveler) => (
                    <div key={traveler._id} className="flex flex-col gap-2.5 py-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex min-w-0 items-center gap-2.5">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FFE4D8] text-[#C94F46]">
                                <UserRound className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                                <p className="break-words text-sm font-semibold text-[#29201D]">{traveler.name}</p>
                                <p className="text-xs text-[#786A62]">Name only</p>
                            </div>
                        </div>
                        {canManage && (
                            <div className="flex flex-wrap items-center gap-1">
                                <button type="button" onClick={() => onInvite(traveler)} aria-label={`Invite ${traveler.name} by email`} className={rowAction}>Invite</button>
                                <button type="button" onClick={() => startEditing(traveler)} disabled={isSubmitting} aria-label={`Rename ${traveler.name}`} className={rowAction}>Rename</button>
                                <button type="button" onClick={() => remove(traveler)} disabled={isSubmitting || Boolean(removingId)} aria-label={`Remove ${traveler.name}`} className="rounded-lg px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">Remove</button>
                            </div>
                        )}
                    </div>
                ))}
            </div>
        </>
    );
};

export default TripTravelers;
