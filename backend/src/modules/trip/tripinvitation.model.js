import mongoose from "mongoose";

const tripInvitationSchema = new mongoose.Schema({
    trip: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Trip",
        required: true,
    },
    email: {
        type: String,
        trim: true,
        lowercase: true,
        maxlength: 322,
        required: [true, "Email is required"],
    },
    role: {
        type: String,
        enum: ["editor", "viewer"],
        required: true,
    },
    travelerId: mongoose.Schema.Types.ObjectId,
    token: {
        type: String,
        select: false,
        required: true,
        unique: false,
    },
    expiresAt: {
        type: Date,
        required: true,
    },
    status: {
        type: String,
        enum: ["pending", "accepted", "declined"],
        default: "pending",
    },
});

tripInvitationSchema.index({ trip: 1, email: 1 }, { unique: true });

export default mongoose.model("tripInvitation", tripInvitationSchema);
