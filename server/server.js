import express from "express";
import cors from "cors";
import "dotenv/config";
import connectDB from "./config/db.js";
import authRouter from "./routes/authRoutes.js";
import rankRouter from "./routes/rankRoutes.js";
import analysisRouter from "./routes/analysisRoutes.js";
import { rankTrackingCronHandler, startRankTrackingCron } from "./cron/rankTrackingCron.js";


connectDB()

const app = express()

app.use(cors())
app.use(express.json())

app.get('/', (req, res)=> res.send("Server is running"))
app.use("/api/auth", authRouter)
app.use("/api/rank", rankRouter);
app.use('/api/analysis', analysisRouter)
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
