import express from "express";
import cookieParser from "cookie-parser";
import authRoute from "./modules/auth/auth.routes.js";
import tripRoute from "./modules/trip/trip.routes.js";
import cors from "cors";
import ApiError from "./common/utils/api-error.js";

const app = express();

app.use(
    cors({
        origin: process.env.FRONTEND_URL || "http://localhost:5173",
        credentials: true,
        maxAge: 600,
    }),
);
app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
});
app.head("/api/health", (_req, res) => res.sendStatus(204));
app.get("/api/health", (_req, res) => {
    res.type("text").send("PuddleTrails is ready. Return to your original tab to continue.");
});
app.use(["/api/trips/import", "/api/auth/register"], express.json({ limit: "2mb" }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.use("/api/auth", authRoute);

app.use("/api/trips", tripRoute);

// Catch-all for undefined routes
app.all("{*path}", (req, res) => {
    throw ApiError.notFound("Route not found");
});

app.use((error, req, res, next) => {
    const statusCode = error.statusCode || 500;

    if (error.retryAfter && error instanceof ApiError) {
        res.set("Retry-After", String(error.retryAfter));
    }
    res.status(statusCode).json({
        ...(error instanceof ApiError && error.retryAfter ? { retryAfter: error.retryAfter } : {}),
        ...(error instanceof ApiError && error.code ? { code: error.code } : {}),
        message: error instanceof ApiError ? error.message : statusCode >= 500 ? "Internal server error" : "Invalid request",
    });
});

export default app;
