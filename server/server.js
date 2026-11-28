import express from "express";
import cors from "cors";
import "dotenv/config";
import mongoose from "mongoose";
import connectDB, { lastDbError } from "./config/db.js";
import authRouter from "./routes/authRoutes.js";
import rankRouter from "./routes/rankRoutes.js";
import analysisRouter from "./routes/analysisRoutes.js";
import billingRouter from "./routes/billingRoutes.js";
import { rankTrackingCronHandler, startRankTrackingCron } from "./cron/rankTrackingCron.js";


connectDB()

const app = express()

app.use(cors())
app.use(express.json())

app.get('/', (req, res)=> res.send("Server is running"))

// Health check: DB state and which env vars are set (values never shown)
app.get('/api/health', (req, res) => {
    const states = ["disconnected", "connected", "connecting", "disconnecting"];
    const env = {};
    for (const k of ["MONGODB_URI", "JWT_SECRET", "GROQ_API_KEY", "BROWSERBASE_API_KEY", "CRON_SECRET"]) env[k] = Boolean(process.env[k]);
    res.json({ db: states[mongoose.connection.readyState] || "unknown", dbError: lastDbError, env });
})
app.use("/api/auth", authRouter)
app.use("/api/rank", rankRouter);
app.use('/api/analysis', analysisRouter)
app.use('/api/billing', billingRouter)
app.get('/api/cron/rank-tracking', rankTrackingCronHandler)

// On Vercel the app runs as a serverless function: no long-lived
// process, so no node-cron and no app.listen. Vercel Cron calls
// /api/cron/rank-tracking instead (see root vercel.json).
if (!process.env.VERCEL) {
    startRankTrackingCron()
    const PORT = process.env.PORT || 5000;
    app.listen(PORT, ()=> console.log(`Server running on port ${PORT}`))
}

export default app
