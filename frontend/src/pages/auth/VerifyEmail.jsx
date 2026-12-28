import { useEffect, useRef, useState } from "react";
import { BadgeCheck, CircleAlert, LoaderCircle } from "lucide-react";
import { useParams } from "react-router-dom";
import AuthLayout, { AuthStatus } from "./AuthLayout.jsx";

const VerifyEmail = () => {
    const { token } = useParams();
    const [status, setStatus] = useState("loading");
    const [message, setMessage] = useState("");
    const verificationAttempted = useRef(false);

    useEffect(() => {
        const verifyEmail = async () => {
            if (verificationAttempted.current) return;
            verificationAttempted.current = true;

            if (!token) {
                setStatus("error");
                setMessage("This verification link is missing its token.");
                return;
            }

            try {
                const response = await fetch(
                    `${import.meta.env.VITE_API_URL}/api/auth/verify-email/${token}`,
                );
                const result = await response.json();

                if (!response.ok) {
                    throw new Error(
                        result.message || "Email verification failed.",
                    );
                }

                setMessage(result.data?.guestTripImported ? "Your trip is saved. Log in on any device to keep planning." : "Your email is confirmed. Log in to start planning with your crew.");
                setStatus("success");
            } catch (error) {
                setStatus("error");
                setMessage(error.message || "We couldn't verify your email.");
            }
        };

        verifyEmail();
    }, [token]);

    return (
        <AuthLayout signup>
            {status === "loading" ? (
                <AuthStatus icon={LoaderCircle} loading title="Checking your" accent="email…">
                    We’re confirming your email address. This should only take a moment.
                </AuthStatus>
            ) : status === "success" ? (
                <AuthStatus icon={BadgeCheck} title="You’re" accent="verified!" action="Log in to PuddleTrails">
                    {message}
                </AuthStatus>
            ) : (
                <AuthStatus icon={CircleAlert} error title="Email not" accent="verified." action="Go to log in">
                    {message === "Invalid or expired verification token"
                        ? "This verification link is invalid or has expired."
                        : message}{" "}
                    You can request a fresh verification link from the login page.
                </AuthStatus>
            )}
        </AuthLayout>
    );
};

export default VerifyEmail;
