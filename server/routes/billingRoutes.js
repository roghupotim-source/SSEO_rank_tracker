import express from "express";
import auth from "../middleware/auth.js";
import { cancel, subscribe } from "../controllers/billingController.js";

const billingRouter = express.Router();

billingRouter.post("/subscribe", auth, subscribe);
billingRouter.post("/cancel", auth, cancel);

export default billingRouter;
