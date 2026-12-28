import mongoose from "mongoose";

// One validated signup snapshot per unverified account. Never expire the user record.
const pendingTrip = new mongoose.Schema({
    _id: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    draft: { type: mongoose.Schema.Types.Mixed, required: true },
    expiresAt: { type: Date, required: true, expires: 0 },
});

export default mongoose.model("PendingTrip", pendingTrip);
