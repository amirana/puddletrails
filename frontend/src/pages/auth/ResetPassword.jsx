import { useState } from "react";
import { useForm } from "react-hook-form";
import { BadgeCheck, CircleAlert } from "lucide-react";
import { resetPassword } from "../../services/authService.js";
import { useParams } from "react-router-dom";
import AuthLayout, { AuthField, AuthHeading, AuthStatus, AuthForm } from "./AuthLayout.jsx";

const ResetPassword = () => {
    const [submitError, setSubmitError] = useState("");
    const [passwordReset, setPasswordReset] = useState(false);
    const { token } = useParams();

    const {
        register,
        handleSubmit,
        getValues,
        formState: { errors, isSubmitting },
    } = useForm({ mode: "onTouched" });

    const onSubmit = async ({ password }) => {
        setSubmitError("");

        try {
            await resetPassword(token, { password });
            setPasswordReset(true);
        } catch (error) {
            setSubmitError(error.message === "Invalid or expired reset token" ? error.message : "We couldn’t reset your password. Please try again.");
        }
    };

    if (passwordReset) {
        return (
            <AuthLayout>
                <AuthStatus icon={BadgeCheck} title="Password" accent="updated." action="Log in">
                    You can now log in with your new password.
                </AuthStatus>
            </AuthLayout>
        );
    }

    if (submitError === "Invalid or expired reset token") {
        return (
            <AuthLayout>
                <AuthStatus icon={CircleAlert} error title="Link" accent="unavailable." to="/forgot-password" action="Request a new link">
                    This reset link is invalid or has expired. Request a new one to change your password.
                </AuthStatus>
            </AuthLayout>
        );
    }

    return (
        <AuthLayout>
            <AuthHeading title="Set a new" accent="password.">
                Use at least 8 characters, including an uppercase letter and a number.
            </AuthHeading>
            <AuthForm recovery onSubmit={handleSubmit(onSubmit)} error={submitError} submitting={isSubmitting}
                action="Update password" pending="Updating password…">
                <AuthField label="New password" type="password" autoComplete="new-password" error={errors.password}
                    {...register("password", {
                        required: "Password is required.",
                        minLength: { value: 8, message: "Password must be at least 8 characters." },
                        pattern: { value: /^(?=.*[A-Z])(?=.*\d).+$/, message: "Include an uppercase letter and a number." },
                    })} />
                <AuthField label="Confirm new password" type="password" autoComplete="new-password" error={errors.confirmPassword}
                    {...register("confirmPassword", {
                        required: "Please confirm your password.",
                        validate: value => value === getValues("password") || "Passwords do not match.",
                    })} />
            </AuthForm>
        </AuthLayout>
    );
};

export default ResetPassword;
