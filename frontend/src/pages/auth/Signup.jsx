import { useState } from "react";
import { useForm } from "react-hook-form";
import { ArrowRight, MailCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { register as registerUser } from "../../services/authService.js";
import { buttonStyles } from "../../components/ui/buttonStyles.js";
import posthog, { isPostHogConfigured } from "../../services/posthog.js";
import AuthLayout, { AuthHeading, AuthField, AuthSwitch, EmailField, ResendVerification } from "./AuthLayout.jsx";

const primaryButton = buttonStyles({ size: "form", className: "w-full" });

const Signup = () => {
    const { register, handleSubmit, getValues, formState: { errors, isSubmitting } } = useForm({ mode: "onTouched" });
    const [submitError, setSubmitError] = useState("");
    const [verificationEmailSent, setVerificationEmailSent] = useState(null);

    const onSubmit = async (data) => {
        setSubmitError("");
        try {
            const result = await registerUser(data);
            if (isPostHogConfigured) {
                posthog.capture("account_registered", {
                    verification_email_sent: Boolean(result.data?.verificationEmailSent),
                });
            }
            setVerificationEmailSent(Boolean(result.data?.verificationEmailSent));
        } catch (error) {
            setSubmitError(error.message || "Registration failed.");
        }
    };

    if (verificationEmailSent !== null) {
        return (
            <AuthLayout signup>
                <div role="status">
                    <MailCheck className="mb-4 text-[#287560]" size={40} aria-hidden="true" />
                    <AuthHeading title={verificationEmailSent ? "Check your" : "Account"} accent={verificationEmailSent ? "inbox!" : "created."}>
                        {verificationEmailSent
                            ? "We sent you a verification link. Tap it to finish signing up and get your trip on the map."
                            : "Your account is ready, but we couldn't send the verification email. Request a fresh link below."}
                    </AuthHeading>
                </div>
                {!verificationEmailSent && <ResendVerification getValues={getValues} />}
                <Link to="/login" className={`${primaryButton} mt-7`}>Back to log in <ArrowRight size={19} aria-hidden="true" /></Link>
            </AuthLayout>
        );
    }

    return (
        <AuthLayout signup>
            <AuthHeading title="Join the" accent="crew.">Create an account to plan your first trip together.</AuthHeading>
            <form className="mt-[26px] space-y-[16px]" onSubmit={handleSubmit(onSubmit)} noValidate>
                <div className="grid grid-cols-2 gap-[14px]">
                    <AuthField label="First name" autoComplete="given-name" error={errors.firstName}
                        {...register("firstName", {
                            required: "First name is required.",
                            minLength: { value: 2, message: "First name must be at least 2 characters." },
                            maxLength: { value: 80, message: "Use at most 80 characters." },
                        })} />
                    <AuthField label="Last name" autoComplete="family-name" error={errors.lastName}
                        {...register("lastName", {
                            required: "Last name is required.",
                            minLength: { value: 2, message: "Last name must be at least 2 characters." },
                            maxLength: { value: 80, message: "Use at most 80 characters." },
                        })} />
                </div>
                <EmailField register={register} error={errors.email} />
                <AuthField label="Password" type="password" autoComplete="new-password" error={errors.password}
                    hint="Use 8+ characters with uppercase, lowercase and a number."
                    {...register("password", {
                        required: "Password is required.",
                        minLength: { value: 8, message: "Password must be at least 8 characters." },
                        pattern: { value: /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z]).{8,}$/, message: "Include an uppercase letter, lowercase letter, and a number." },
                    })} />
                {submitError && <p className="rounded-xl bg-[#fff0ed] px-4 py-3 text-sm text-[#a33128]" role="alert">{submitError}</p>}
                {submitError.toLowerCase().includes("email already exists") && <ResendVerification getValues={getValues} />}
                <button className={primaryButton} type="submit" disabled={isSubmitting}>
                    {isSubmitting ? "Making your account…" : <>Create my account <ArrowRight size={19} className="motion-safe:transition-transform motion-safe:group-hover:translate-x-1" aria-hidden="true" /></>}
                </button>
            </form>
            <AuthSwitch signup />
        </AuthLayout>
    );
};

export default Signup;
