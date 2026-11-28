import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
    name: {type: String, required: true, trim: true},
    email: {type: String, required: true, unique: true, lowercase: true, trim: true},
    password: {type: String, required: true},
    plan: {type: String, enum: ["free", "pro"], default: "free"},
    analysisCount: { type: Number, default: 0 },
    lastAnalysisDate: { type: Date, default: null },
    // Demo billing (test mode, no real payments). Only card brand + last 4 are stored.
    subscription: {
        status: { type: String, enum: ["none", "active", "canceled"], default: "none" },
        cardBrand: { type: String, default: null },
        cardLast4: { type: String, default: null },
        startedAt: { type: Date, default: null },
        currentPeriodEnd: { type: Date, default: null },
    },
}, {timestamps: true})

const User = mongoose.model("User", userSchema)

export default User;