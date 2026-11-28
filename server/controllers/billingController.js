import User from "../models/User.js";
import { publicUser } from "../utils/plan.js";

// DEMO billing: simulates a subscription checkout. No payment provider is
// called and no money moves. The client never sends the full card number,
// only its brand and last 4 digits.

const BRANDS = ["visa", "mastercard", "amex", "discover", "card"];

export const subscribe = async (req, res) => {
    try {
        const { cardBrand, cardLast4 } = req.body || {};
        if (!/^\d{4}$/.test(String(cardLast4 || "")) || !BRANDS.includes(cardBrand)) {
            return res.status(400).json({ success: false, message: "Invalid payment details" });
        }

        const user = await User.findById(req.userId);
        if (!user) return res.status(404).json({ success: false, message: "User not found" });

        const now = new Date();
        const periodEnd = new Date(now);
        periodEnd.setMonth(periodEnd.getMonth() + 1);

        user.plan = "pro";
        user.subscription = {
            status: "active",
            cardBrand,
            cardLast4,
            startedAt: now,
            currentPeriodEnd: periodEnd,
        };
        await user.save();

        res.json({ success: true, message: "Subscription activated (demo)", user: publicUser(user) });
    } catch (error) {
        console.error("Subscribe error:", error.message);
        res.status(500).json({ success: false, message: "Server error" });
    }
};

export const cancel = async (req, res) => {
    try {
        const user = await User.findById(req.userId);
        if (!user) return res.status(404).json({ success: false, message: "User not found" });

        user.plan = "free";
        if (user.subscription) user.subscription.status = "canceled";
        await user.save();

        res.json({ success: true, message: "Subscription canceled", user: publicUser(user) });
    } catch (error) {
        console.error("Cancel subscription error:", error.message);
        res.status(500).json({ success: false, message: "Server error" });
    }
};
