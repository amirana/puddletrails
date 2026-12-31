import { useState } from "react";
import { useForm } from "react-hook-form";
import ItineraryActions, { Action } from "./ItineraryActions.jsx";
import { ChevronDown, Send, MessageCircle, Pencil, Reply, Trash2 } from "lucide-react";
import { buttonStyles } from "../ui/buttonStyles.js";
import { tripField, tripFormCancel } from "./tripFormStyles.js";
import { createDayComment, deleteDayComment, updateDayComment } from "../../services/DayCommentService.js";
import posthog, { isPostHogConfigured } from "../../services/posthog.js";

const authorName = (comment) =>
    [comment.createdBy?.firstName, comment.createdBy?.lastName].filter(Boolean).join(" ") || "Trip member";

const avatarColors = ["bg-[#ffe5d9] text-[#943528]", "bg-[#e5efd9] text-[#395c36]", "bg-[#dfedf6] text-[#34566e]", "bg-[#fff0c7] text-[#76501a]"];

function Avatar({ comment }) {
    const name = authorName(comment);
    const color = avatarColors[name.toUpperCase().charCodeAt(0) % avatarColors.length];
    return (
        <span aria-hidden="true" title={name} className={`grid size-7 shrink-0 place-items-center rounded-full text-[11px] font-bold uppercase ring-2 ring-white ${color}`}>
            {name.split(/\s+/).map(part => part[0]).join("").slice(0, 2)}
        </span>
    );
}

const commentDate = (value) => {
    const date = new Date(value);
    const elapsedSeconds = Math.max(0, (Date.now() - date.getTime()) / 1000);
    if (elapsedSeconds < 60) return "just now";
    if (elapsedSeconds < 3600) return `${Math.floor(elapsedSeconds / 60)}m ago`;

    const today = new Date();
    const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
    if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
    if (elapsedSeconds < 86_400) return `${Math.floor(elapsedSeconds / 3600)}h ago`;
    if (elapsedSeconds < 604_800) return `${Math.floor(elapsedSeconds / 86_400)}d ago`;

    return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
};

const exactCommentDate = (date) => new Date(date).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
});

const Composer = ({ initialText = "", placeholder, submitLabel, busy, onCancel, onSubmit }) => {
    const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm({
        defaultValues: { text: initialText },
    });
    const submit = async ({ text }) => {
        const saved = await onSubmit(text.trim());
        if (saved !== false) reset({ text: "" });
    };

    return (
        <form onSubmit={handleSubmit(submit)} className={onCancel ? "mt-2" : "mt-3 grid grid-cols-[1fr_auto] items-end gap-x-2"}>
            <textarea
                rows={onCancel ? 2 : 1}
                autoFocus={Boolean(onCancel)}
                maxLength={1000}
                placeholder={placeholder}
                aria-label={placeholder}
                aria-invalid={Boolean(errors.text)}
                {...register("text", {
                    required: "Write a comment first.",
                    maxLength: { value: 1000, message: "Use 1,000 characters or fewer." },
                    validate: (value) => value.trim().length > 0 || "Write a comment first.",
                })}
                className={`${tripField} resize-y`}
            />
            {onCancel ? <div className="mt-2 flex flex-wrap justify-end gap-2">
                <button type="button" onClick={onCancel} disabled={busy || isSubmitting} className={tripFormCancel}>Cancel</button>
                <button type="submit" disabled={busy || isSubmitting} className={buttonStyles()}>{isSubmitting ? "Saving…" : submitLabel}</button>
            </div> : (
                <button type="submit" aria-label={submitLabel} disabled={busy || isSubmitting} className="grid size-[46px] place-items-center rounded-full bg-[#ffede5] text-[#943528] hover:bg-[#ffded0] disabled:opacity-50">
                    <Send size={18} />
                </button>
            )}
            {errors.text && <p role="alert" className="col-span-full mt-1 text-xs text-red-600">{errors.text.message}</p>}
        </form>
    );
};

const DayComments = ({ tripId, day, session, user, role, setDays }) => {
    const [composer, setComposer] = useState(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const comments = day.comments || [];
    const participants = [...new Map(comments.map(comment => [comment.createdBy?._id || authorName(comment), comment])).values()];
    const roots = comments.filter((comment) => !comment.parentComment);
    const isAuthor = (comment) => String(comment.createdBy?._id) === String(user?._id);
    const editLocal = (comment) => setDays((current) => current.map((item) => item._id === day._id
        ? { ...item, comments: (item.comments || []).map((existing) => existing._id === comment._id ? comment : existing) }
        : item));

    const submit = async (text, parentCommentId = null, editingId = null) => {
        setBusy(true);
        setError("");
        try {
            if (editingId) {
                const response = await updateDayComment(tripId, editingId, text, session);
                editLocal(response.data);
            } else {
                const response = await createDayComment(tripId, day._id, {
                    text,
                    ...(parentCommentId ? { parentCommentId } : {}),
                }, session);
                setDays((current) => current.map((item) => item._id === day._id
                    ? { ...item, comments: [...(item.comments || []), response.data] }
                    : item));
                if (isPostHogConfigured) {
                    posthog.capture("day_comment_added", {
                        is_reply: Boolean(parentCommentId),
                    });
                }
            }
            setComposer(null);
            return true;
        } catch (requestError) {
            setError(requestError.message);
            return false;
        } finally {
            setBusy(false);
        }
    };

    const remove = async (comment) => {
        const hasReplies = !comment.parentComment && comments.some((item) => String(item.parentComment) === comment._id);
        if (!window.confirm(hasReplies ? "Delete this comment and its replies?" : "Delete this comment?")) return;
        setBusy(true);
        setError("");
        try {
            await deleteDayComment(tripId, comment._id, session);
            if (composer?.comment._id === comment._id || composer?.comment.parentComment === comment._id) setComposer(null);
            setDays((current) => current.map((item) => item._id === day._id
                ? { ...item, comments: (item.comments || []).filter((existing) => existing._id !== comment._id && String(existing.parentComment) !== comment._id) }
                : item));
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setBusy(false);
        }
    };

    return (
        <details className="group mt-4 border-t border-[#eae2d9] pt-2">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-[15px] font-bold hover:text-[#943528] [&::-webkit-details-marker]:hidden">
                <MessageCircle size={17} className="text-trail-coral" />
                {comments.length ? `${comments.length} ${comments.length === 1 ? "comment" : "comments"}` : "Add comment"}
                <span className="ml-auto flex -space-x-1.5">
                    {participants.slice(0, 3).map(comment => <Avatar key={comment._id} comment={comment} />)}
                </span>
                <ChevronDown size={17} className="shrink-0 group-open:rotate-180" />
            </summary>
            {error && <p role="alert" className="mt-3 rounded-xl border border-red-100 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">{error}</p>}
            <ul className="mt-3 empty:hidden divide-y divide-[#EEE7DF]">
                {roots.map((comment) => {
                    const replies = comments.filter((item) => String(item.parentComment) === comment._id);
                    return (
                        <li key={comment._id} className="py-4 first:pt-1 last:pb-0">
                            <CommentBody comment={comment} isAuthor={isAuthor(comment)} canDelete={isAuthor(comment) || role === "owner"} busy={busy} composer={composer} setComposer={setComposer} submit={submit} remove={remove} />
                            {replies.length > 0 && <ul className="mt-1 ml-[14px] space-y-1 border-l-2 border-[#e6dcd0] pl-4 phone:ml-2 phone:pl-2">{replies.map((reply) => (
                                <li key={reply._id} className="py-2 first:pt-0 last:pb-0">
                                    <CommentBody comment={reply} isAuthor={isAuthor(reply)} canDelete={isAuthor(reply) || role === "owner"} busy={busy} composer={composer} setComposer={setComposer} submit={submit} remove={remove} />
                                </li>
                            ))}</ul>}
                        </li>
                    );
                })}
            </ul>
            <div hidden={Boolean(composer)}>
                <Composer placeholder="Write a comment…" submitLabel="Send comment" busy={busy} onSubmit={(text) => submit(text)} />
            </div>
        </details>
    );
};

const CommentBody = ({ comment, isAuthor, canDelete, busy, composer, setComposer, submit, remove }) => (
    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2">
        <Avatar comment={comment} />
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                <span className="text-[15px] font-bold text-[#29201D]">{authorName(comment)}</span>
                <time className="text-[13px] text-[#65554d]" dateTime={comment.createdAt} title={exactCommentDate(comment.createdAt)}>{commentDate(comment.createdAt)}</time>
                {comment.editedAt && <span className="text-[13px] text-[#65554d]">(edited)</span>}
            </div>
        {canDelete && <ItineraryActions label={`Actions for comment by ${authorName(comment)}`} busy={busy}>
            {isAuthor && <Action icon={Pencil} onClick={() => setComposer({ mode: "edit", comment })}>Edit comment</Action>}
            <Action icon={Trash2} destructive onClick={() => remove(comment)}>Delete comment</Action>
        </ItineraryActions>}
        <div className="col-start-2 col-end-4 row-start-2 min-w-0 phone:col-span-full">
            {composer?.mode === "edit" && composer.comment._id === comment._id ? (
                <Composer key={comment._id} initialText={comment.text} placeholder="Edit your comment" submitLabel="Save" busy={busy} onCancel={() => setComposer(null)} onSubmit={(text) => submit(text, null, comment._id)} />
            ) : (
                <>
                    <p className="mt-1 whitespace-pre-wrap text-[15px] leading-relaxed text-[#342019]">{comment.text}</p>
                    <div className="mt-1 flex flex-wrap gap-x-4 empty:hidden">
                        {!comment.parentComment && <button type="button" disabled={busy} onClick={() => setComposer({ mode: "reply", comment })} className="inline-flex min-h-[44px] items-center gap-1 text-[14px] font-semibold text-[#65554d] transition hover:text-[#9B4A3E] disabled:opacity-50"><Reply className="h-3 w-3" /> Reply</button>}
                    </div>
                    {composer?.mode === "reply" && composer.comment._id === comment._id && (
                        <Composer key={`reply-${comment._id}`} placeholder={`Reply to ${authorName(comment)}`} submitLabel="Reply" busy={busy} onCancel={() => setComposer(null)} onSubmit={(text) => submit(text, comment._id)} />
                    )}
                </>
            )}
        </div>
    </div>
);

export default DayComments;
