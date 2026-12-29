import { useEffect, useRef, useState } from "react";
import { BadgeCheck, CircleAlert, LoaderCircle } from "lucide-react";
import { invitationContext } from "../../services/invitation.js";
import { useLocation, useParams } from "react-router-dom";
import AuthLayout, { AuthStatus } from "./AuthLayout.jsx";

const VerifyEmail = () => {
    const { token } = useParams();
    const { invitationId } = invitationContext(useLocation().search);
    const [status, setStatus] = useState("loading");
    const [message, setMessage] = useState("");
    const verificationAttempted = useRef(false);

    useEffect(() => {
        const verifyEmail = async () => {
            if (verificationAttempted.current) return;
            verificationAttempted.current = true;

            if (!/^[a-f0-9]{64}$/.test(token)) {
                setStatus("error");
                setMessage("Please check the link in your latest email.");
                return;
            }

            try {
                const response = await fetch(
                    `${import.meta.env.VITE_API_URL}/api/auth/verify-email/${token}`,
                );
                const result = await response.json();

                if (!response.ok) {
                    setMessage("This link may have expired or already been used. Try logging in or request a fresh link from the login page.");
                    setStatus("error");
                    return;
                }
                const saved = result.data?.guestTripImported;
                setMessage((saved ? "Your trip is saved. " : "Your email is confirmed. ") +
                    (invitationId ? "Log in to review your invitation." : "Log in to start planning with your crew."));
                setStatus("success");
            } catch {
                setStatus("error");
                setMessage("We couldn’t confirm your email. Refresh to retry, or try logging in if you’ve already verified.");
            }
        };

        verifyEmail();
    }, [token, invitationId]);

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
                    {message}
                </AuthStatus>
            )}
        </AuthLayout>
    );
};

export default VerifyEmail;
