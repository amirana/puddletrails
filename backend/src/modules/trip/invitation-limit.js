import crypto from "node:crypto";
import mongoose from "mongoose";
import ApiError from "../../common/utils/api-error.js";

const hour = 60 * 60 * 1000;
const cooldown = 60 * 1000;

// Separate from invitations so deleting a trip or revoking a link cannot reset limits.
// Each bounded history expires after an hour of inactivity.
const windowSchema = new mongoose.Schema({
    _id: String,
    attempts: [{ _id: false, at: Date, owner: String, delivery: String }],
    expiresAt: { type: Date, expires: 0 },
}, { versionKey: false });

export const InvitationWindow = mongoose.model("InvitationWindow", windowSchema);

function limited(waitMs) {
    const error = new ApiError(429, "Please wait before sending another invitation.");
    error.code = "INVITATION_RATE_LIMIT";
    error.retryAfter = Math.max(1, Math.ceil(waitMs / 1000));
    return error;
}

const recipientKey = email => "recipient:" + crypto.createHash("sha256").update(email).digest("hex");

// Write before checking the previous window so concurrent senders contend on
// the same document. Throwing rolls back both histories and the invitation.
async function reserve(key, limit, attempt, session) {
    const now = attempt.at.getTime();
    let previous;
    try {
        previous = await InvitationWindow.findOneAndUpdate(
            { _id: key },
            {
                $push: { attempts: { $each: [attempt], $slice: -limit } },
                $set: { expiresAt: new Date(now + hour) },
            },
            { upsert: true, returnDocument: "before", session },
        ).lean();
    } catch (error) {
        // Simultaneous first writes can race on the unique window ID.
        if (error.code === 11000) throw limited(1000);
        throw error;
    }
    const history = previous?.attempts ?? [];
    if (history.length >= limit && history[0].at.getTime() + hour > now) {
        throw limited(history[0].at.getTime() + hour - now);
    }
    if (attempt.owner) {
        const last = history.findLast(item => item.owner === attempt.owner && item.delivery);
        if (last && last.at.getTime() + cooldown > now) {
            throw limited(last.at.getTime() + cooldown - now);
        }
    }
}

export async function reserveInvitation(owner, email, delivery, at, session) {
    await reserve("owner:" + owner, 30, { at }, session);
    await reserve(recipientKey(email), 5, { at, owner: String(owner), delivery }, session);
}

// Keep failed attempts in the hourly limits but allow an immediate correction.
export function releaseCooldown(email, delivery, session) {
    return InvitationWindow.updateOne(
        { _id: recipientKey(email), "attempts.delivery": delivery },
        { $unset: { "attempts.$.delivery": 1 } },
        { session },
    );
}
