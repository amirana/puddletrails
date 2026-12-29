import mongoose from "mongoose";

const tripMemberSchema = new mongoose.Schema(
    {
        trip: {
            type: mongoose.Schema.ObjectId,
            ref: "Trip",
            required: true,
        },
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        role: {
            type: String,
            enum: ["owner", "editor", "viewer"],
            default: "owner",
        },
    },
    { timestamps: true },
);

tripMemberSchema.index(
    {
        trip: 1,
        user: 1,
    },
    { unique: true },
);

export default mongoose.model("TripMember", tripMemberSchema);
