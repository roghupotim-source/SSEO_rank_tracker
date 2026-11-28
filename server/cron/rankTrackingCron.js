import cron from "node-cron";
import KeywordTracking from "../models/KeywordTracking.js";
import { keywordTracking } from "../services/keywordTrackingService.js";

// Checks every active keyword once. Used by node-cron locally and by
// Vercel Cron (GET /api/cron/rank-tracking) in production.
export async function runDailyRankTracking() {
    console.log("Starting daily rank tracking...");
    const activeTrackings = await KeywordTracking.find({ active: true })
    for (const tracking of activeTrackings) {
        tracking.status = "checking";
        await tracking.save()

        await keywordTracking(tracking)

        // Delay between checks to avoid rate limiting
        await new Promise((r) => setTimeout(r, 10000 + Math.random() * 5000))
    }
    return activeTrackings.length
}

// Long-running scheduler: only for local/non-serverless runs.
export function startRankTrackingCron() {
    cron.schedule("0 6 * * *", async () => {
        try {
            await runDailyRankTracking()
        } catch (error) {
            console.error("[CRON] Rank tracking cron error:", error.message);
        }
    })
    console.log("Rank tracking cron job scheduled")
}

// Vercel Cron handler. Vercel sends "Authorization: Bearer $CRON_SECRET".
export async function rankTrackingCronHandler(req, res) {
    if (!process.env.CRON_SECRET || req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) {
        return res.status(401).json({ success: false, message: "Unauthorized" })
    }
    try {
        const count = await runDailyRankTracking()
        res.json({ success: true, checked: count })
    } catch (error) {
        console.error("[CRON] Rank tracking cron error:", error.message);
        res.status(500).json({ success: false, message: error.message })
    }
}
