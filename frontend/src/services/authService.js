import { withReadyApi } from "./session.js";

const register = async (data) => {
    const response = await fetch(
        `${import.meta.env.VITE_API_URL}/api/auth/register`,
        {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
        },
    );
    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.message || "Registration failed.");
    }

    return result;
};

const resendVerificationEmail = async (email, invitationId) => {
    const response = await fetch(
        `${import.meta.env.VITE_API_URL}/api/auth/resend-verification`,
        {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, invitationId }),
        },
    );
    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.message || "Unable to send a verification link.");
    }

    return result;
};

const login = (data, signal) => withReadyApi(async () => {
    // Cancel queued work only. Once dispatched, let the cookie update finish.
    signal?.throwIfAborted();
    const response = await fetch(
        `${import.meta.env?.VITE_API_URL || ""}/api/auth/login`,
        {
            method: "POST",
            credentials: "include",
            // Express accepts form data. Let fetch set the content type so a
            // cross-origin sign-in doesn't need a separate OPTIONS request.
            body: new URLSearchParams({ email: data.email, password: data.password }),
        },
    );
    const result = await response.json().catch(() => null);
    if (!result || response.status >= 500) throw new TypeError("Login service unavailable");

    if (!response.ok) {
        throw new Error(result.message || "Unable to log in.");
    }

    return result;
});

const updateProfile = (session, data) =>
    session.request("/api/auth/profile", { method: "PATCH", body: JSON.stringify(data) });

const updateAvatar = (session, file) => {
    const body = new FormData();
    body.append("avatar", file);
    return session.request("/api/auth/profile/avatar", { method: "PATCH", body });
};

const forgotPassword = async (data) => {
    const response = await fetch(
        `${import.meta.env.VITE_API_URL}/api/auth/forgot-password`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(data),
        },
    );

    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.message || "Forgot password failed");
    }

    return result;
};

const resetPassword = async (token, data) => {
    const response = await fetch(
        `${import.meta.env.VITE_API_URL}/api/auth/reset-password/${token}`,
        {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(data),
        },
    );

    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.message || "Something went wrong.");
    }

    return result;
};

export {
    register,
    resendVerificationEmail,
    login,
    updateProfile,
    updateAvatar,
    forgotPassword,
    resetPassword,
};
