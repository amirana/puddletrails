import { useState } from "react";
import { useForm } from "react-hook-form";
import { MailCheck } from "lucide-react";
import { forgotPassword } from "../../services/authService.js";
import AuthLayout, { AuthHeading, AuthStatus, EmailField, RecoveryForm } from "./AuthLayout.jsx";
import posthogLogger from "../../services/posthogLogger.js";

const ForgotPassword = () => {
    const [submitError, setSubmitError] = useState("");
    const [emailSent, setEmailSent] = useState(false);
    const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ mode: "onTouched" });

    const onSubmit = async (data) => {
        setSubmitError("");
        try {
            await forgotPassword(data);
            posthogLogger.info("password reset request completed", {
                operation: "password_reset_request",
            });
            setEmailSent(true);
        } catch (error) {
            console.error("Forgot password error:", error);
            setSubmitError(error.message || "Unable to send the reset email.");
        }
    };

    return (
        <AuthLayout>
            {emailSent ? (
                <AuthStatus icon={MailCheck} title="Check your" accent="inbox.">
                    If there’s an account for that email, a reset link is on its way.
                </AuthStatus>
            ) : (
                <>
                    <AuthHeading title="Forgot your" accent="password?">
                        Enter your email and we’ll send you a reset link.
                    </AuthHeading>
                    <RecoveryForm onSubmit={handleSubmit(onSubmit)} error={submitError} submitting={isSubmitting}
                        action="Send me a reset link" pending="Sending reset link…">
                        <EmailField register={register} error={errors.email} />
                    </RecoveryForm>
                </>
            )}
        </AuthLayout>
    );
};

export default ForgotPassword;
