import mongoose from "mongoose";
import { CURRENCIES } from "../budget/budget.constants.js";

const travelerSchema = new mongoose.Schema({
    name: { type: String, trim: true, required: true, maxlength: 80 },
});

const tripSchema = new mongoose.Schema(
    {
        guestImportId: { type: String, select: false },
        title: {
            type: String,
            trim: true,
            required: [true, "Title is required"],
        },
        destination: {
            type: String,
            trim: true,
            required: [true, "Destination is required"],
        },
        startDate: {
            type: Date,
            required: [true, "Start date is required"],
        },
        endDate: {
            type: Date,
            required: [true, "End date is required"],
        },
        description: {
            type: String,
        },
        travelers: [travelerSchema],
        totalBudgetMinorUnits: {
            type: Number,
            min: 0,
            default: 0,
            validate: Number.isSafeInteger,
        },
        currency: {
            type: String,
            enum: CURRENCIES,
            default: null,
        },
        owner: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
    },
    { timestamps: true },
);

tripSchema.index({ owner: 1, guestImportId: 1 }, {
    unique: true, partialFilterExpression: { guestImportId: { $exists: true } },
});

export default mongoose.model("Trip", tripSchema);
