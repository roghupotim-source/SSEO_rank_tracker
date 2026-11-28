import mongoose from "mongoose";

// Last connection error, shown by GET /api/health (never includes the URI)
export let lastDbError = null;

const connectDB = async () => {
    mongoose.connection.on("connected", () => { lastDbError = null; console.log("MongoDB connected") })
    mongoose.connection.on("error", (err) => { lastDbError = err.message; console.error("MongoDB error:", err.message) })

    if (!process.env.MONGODB_URI) {
        lastDbError = "MONGODB_URI environment variable is not set";
        console.error(lastDbError);
        return;
    }
    try {
        await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 })
    } catch (err) {
        lastDbError = err.message;
        console.error("MongoDB connection failed:", err.message);
    }
}

export default connectDB
