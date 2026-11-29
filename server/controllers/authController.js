import User from "../models/User.js";
import { publicUser } from "../utils/plan.js";
import bcrypt from 'bcrypt'
import jwt from "jsonwebtoken"


// Generate JWT token
const generateToken = (id) => {
    return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: "30d" })
}


// DEMO LOGIN: any email + any password signs in. The account for that
// email is created on first use; the password is not checked afterwards.
const nameFromEmail = (email) => {
    const base = email.split("@")[0].replace(/[._-]+/g, " ").trim() || "User";
    return base.charAt(0).toUpperCase() + base.slice(1);
};

async function demoSignIn(req, res) {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    const name = String(req.body?.name || "").trim();

    if (!email || !password) {
        return res.status(400).json({ success: false, message: "Please enter an email and password" });
    }

    let user = await User.findOne({ email });
    if (!user) {
        const hashedPassword = await bcrypt.hash(password, await bcrypt.genSalt(10));
        try {
            user = await User.create({ name: name || nameFromEmail(email), email, password: hashedPassword });
        } catch (err) {
            if (err.code !== 11000) throw err;
            user = await User.findOne({ email }); // created by a parallel request
        }
    } else if (name && user.name !== name) {
        user.name = name;
        await user.save();
    }

    res.json({ success: true, token: generateToken(user._id), user: publicUser(user) });
}

// Register user (demo: same as login)
export const register = async (req, res) => {
    try {
        await demoSignIn(req, res);
    } catch (error) {
        console.error("Register error:", error.message)
        res.status(500).json({ success: false, message: "Server error" })
    }
}

// Login user (demo: any email + password)
export const login = async (req, res) => {
    try {
        await demoSignIn(req, res);
    } catch (error) {
        console.error("Login error:", error.message)
        res.status(500).json({ success: false, message: "Server error" })
    }
}

// Get current user
export const getUser = async (req, res) => {
    try {
        const user = await User.findById(req.userId).select("-password");
        if (!user) {
            return res.status(400).json({ success: false, message: "User not found" })
        }

        res.json({ success: true, user: publicUser(user) })

    } catch (error) {
        console.error("Get user error:", error.message)
        res.status(500).json({ success: false, message: "Server error" })
    }
}