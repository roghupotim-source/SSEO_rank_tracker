import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import crypto from "crypto";
import User from "../models/User.js";

// Guest mode: requests without a valid login token act as one shared
// "Guest" user, so the app can be tried without signing up.
const GUEST_EMAIL = "guest@rankpilot.local";
let guestIdPromise = null;

function getGuestUserId() {
    if (!guestIdPromise) {
        guestIdPromise = (async () => {
            let guest = await User.findOne({ email: GUEST_EMAIL });
            if (!guest) {
                guest = await User.create({
                    name: "Guest",
                    email: GUEST_EMAIL,
                    // Random unguessable password: nobody can log in as guest.
                    password: await bcrypt.hash(crypto.randomUUID(), 10),
                    plan: "free",
                }).catch(async (err) => {
                    // Another request created it at the same moment
                    if (err.code === 11000) return User.findOne({ email: GUEST_EMAIL });
                    throw err;
                });
            }
            return guest._id.toString();
        })().catch((err) => {
            guestIdPromise = null; // retry on the next request
            throw err;
        });
    }
    return guestIdPromise;
}

const auth = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        if (authHeader && authHeader.startsWith("Bearer ")) {
            try {
                const decoded = jwt.verify(authHeader.split(" ")[1], process.env.JWT_SECRET)
                req.userId = decoded.id;
                return next()
            } catch {
                // Invalid or expired token: fall through to guest
            }
        }

        req.userId = await getGuestUserId();
        next()
    } catch (error) {
        console.error("Auth middleware error:", error.message);
        return res.status(500).json({ success: false, message: "Could not start guest session" })
    }
}

export default auth;
