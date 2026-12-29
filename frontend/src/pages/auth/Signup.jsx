import { invitationContext } from "../../services/invitation.js";
import { Link, useLocation } from "react-router-dom";
import { getGuestTrip, linkGuestTrip, signupSnapshot } from "../../services/guestTrip.js";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { MailCheck } from "lucide-react";
import { register as registerUser } from "../../services/authService.js";
import posthog, { isPostHogConfigured } from "../../services/posthog.js";
import AuthLayout, { AuthHeading, AuthField, AuthForm, AuthStatus, AuthSwitch, EmailField, ResendVerification } from "./AuthLayout.jsx";

const Signup = () => {
    const { register, handleSubmit, getValues, formState: { errors, isSubmitting } } = useForm({ mode: "onTouched" });
    const { invitationId } = invitationContext(useLocation().search);
    const [submitError, setSubmitError] = useState("");
    const [verificationEmailSent, setVerificationEmailSent] = useState(null);

    const [guest, setGuest] = useState(null);
    const [staged, setStaged] = useState(false);
    useEffect(() => {
        getGuestTrip().then(draft => {
            if (draft && !draft.email) setGuest({ id: draft.id, title: draft.trip.title });
        }).catch(() => setGuest(null));
    }, []);

    const onSubmit = async ({ saveTrip, ...data }) => {
        setSubmitError("");
        try {
            const guestTrip = saveTrip && guest ? await signupSnapshot(guest.id) : undefined;
            const result = await registerUser({ ...data, guestTrip, invitationId });
            if (guestTrip) {
                const saved = Boolean(result.data?.guestTripSaved);
                setStaged(saved);
                await linkGuestTrip(guest.id, data.email, saved).catch(() => setGuest(null));
            }
            if (isPostHogConfigured) {
                posthog.capture("account_registered", {
                    verification_email_sent: Boolean(result.data?.verificationEmailSent),
                });
            }
            setVerificationEmailSent(Boolean(result.data?.verificationEmailSent));
        } catch (error) {
            setSubmitError(error.message === "Email already exists" ? "Email already exists. Log in or request a new verification link." : "We couldn’t create your account. Check your details and try again.");
        }
    };

    if (verificationEmailSent !== null) {
        return (
            <AuthLayout signup>
                <AuthStatus icon={MailCheck} title={verificationEmailSent ? "Check your" : "Account"}
                    accent={verificationEmailSent ? "inbox!" : "created."}
                    extra={<ResendVerification getValues={getValues} />}>
                    {!verificationEmailSent
                        ? "Your account is ready, but we couldn't send the verification email. Request a fresh link below."
                        : staged
                            ? "Open the link on any device within 7 days to verify your email and save your trip."
                            : invitationId ? "Verify your email on any device, then log in to review your invitation."
                            : "We sent you a verification link. Tap it to finish signing up and get your trip on the map."}
                </AuthStatus>
            </AuthLayout>
        );
    }

    return (
        <AuthLayout signup>
            <AuthHeading title="Join the" accent="crew.">{invitationId ? "Use the email address that received your invitation." : guest ? "Verify your email on any device to save your trip." : "Create an account to plan your first trip together."}</AuthHeading>
            <AuthForm onSubmit={handleSubmit(onSubmit)} error={submitError} submitting={isSubmitting}
                signup action="Create my account" pending="Making your account…" resend={submitError.toLowerCase().includes("email already exists") && getValues}>
                <div className="grid grid-cols-2 gap-[14px]">
                    <AuthField label="First name" autoComplete="given-name" error={errors.firstName}
                        {...register("firstName", {
                            required: "First name is required.",
                            minLength: { value: 2, message: "First name must be at least 2 characters." },
                            maxLength: { value: 50, message: "Use at most 50 characters." },
                        })} />
                    <AuthField label="Last name" autoComplete="family-name" error={errors.lastName}
                        {...register("lastName", {
                            required: "Last name is required.",
                            minLength: { value: 2, message: "Last name must be at least 2 characters." },
                            maxLength: { value: 50, message: "Use at most 50 characters." },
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
                {guest && (
                    <label className="flex items-start gap-2 text-[14px] leading-relaxed wrap-anywhere">
                        <input type="checkbox" defaultChecked {...register("saveTrip")} className="mt-0.5" />
                        <span>Save <strong>{guest.title}</strong> to my account. We’ll keep a copy for 7 days while you verify your email.</span>
                    </label>
                )}
                <p className="text-[13px] leading-relaxed text-[#65554d]">
                    By creating an account, you agree to our{" "}
                    <Link to="/terms" target="_blank" rel="noopener noreferrer" className="auth-link underline">Terms &amp; Conditions</Link>.
                    Read our{" "}
                    <Link to="/privacy" target="_blank" rel="noopener noreferrer" className="auth-link underline">Privacy Policy</Link>{" "}
                    to learn how we use your information.
                </p>
            </AuthForm>
            <AuthSwitch signup />
        </AuthLayout>
    );
};

export default Signup;
