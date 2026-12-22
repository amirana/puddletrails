import crypto from "crypto";
import jwt from "jsonwebtoken";
import ApiError from "./api-error.js";

function verify(token, secret, kind) {
    if (!secret) throw new Error("Token verification is not configured");
    try {
        return jwt.verify(token, secret);
    } catch (error) {
        if (!(error instanceof jwt.JsonWebTokenError)) throw error;
        const expired = error instanceof jwt.TokenExpiredError;
        const failure = ApiError.unAuthorized(`${kind} token ${expired ? "expired" : "invalid"}`);
        failure.code = `${kind.toUpperCase()}_TOKEN_${expired ? "EXPIRED" : "INVALID"}`;
        throw failure;
    }
}

const generateAccessToken = (payload) => {
    return jwt.sign(payload, process.env.JWT_ACCESS_SECRET, {
        expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "15m",
    });
};

const verifyAccessToken = (token) => {
    return verify(token, process.env.JWT_ACCESS_SECRET, "Access");
};

const generateRefreshToken = (payload) => {
    return jwt.sign(payload, process.env.JWT_REFRESH_SECRET, {
        jwtid: crypto.randomUUID(),
        expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d",
    });
};

const verifyRefreshToken = (token) => {
    return verify(token, process.env.JWT_REFRESH_SECRET, "Refresh");
};

// convert rawToken to hashedToken
const generateResetToken = () => {
    const rawToken = crypto.randomBytes(32).toString("hex");

    const hashedToken = crypto
        .createHash("sha256")
        .update(rawToken)
        .digest("hex");

    return { rawToken, hashedToken };
};

export {
    generateAccessToken,
    verifyAccessToken,
    generateRefreshToken,
    verifyRefreshToken,
    generateResetToken,
};
