import { invitationContext } from "../../services/invitation.js";
import { useState } from "react";
import { resendVerificationEmail } from "../../services/authService.js";
import { Link, useLocation } from "react-router-dom";
import { buttonStyles } from "../../components/ui/buttonStyles.js";
import { ArrowLeft, ArrowRight, Eye, EyeOff } from "lucide-react";
import BrandLink from "../../components/layout/BrandLink.jsx";
import friends from "../../assets/illustration2.webp";
import Postcard, { PaperPlane } from "../../components/landing/Postcard.jsx";

export default function AuthLayout({ signup = false, children }) {
    return (
        <div className="scrapbook flex min-h-svh flex-col overflow-clip bg-[#fffbf2] font-copy text-[16px] leading-[1.5] tracking-[.012em] text-[#342019]">
            <header className="pt-wrap flex h-[100px] items-center justify-between stacked:h-[80px]">
                <BrandLink />
                <Link to="/" className="group auth-link inline-flex items-center gap-2 py-2 text-[15px] text-[#342019] hover:text-[#bc3928]">
                    <ArrowLeft size={18} aria-hidden="true" className="motion-safe:transition-transform motion-safe:group-hover:-translate-x-1" />
                    Back home
                </Link>
            </header>
            <main className="pt-wrap my-auto grid grid-cols-[1.12fr_1fr] items-center gap-[9%] pt-[54px] pb-[clamp(76px,11vh,148px)]
                stacked:block stacked:pt-[clamp(48px,6vh,70px)] stacked:pb-[80px]">
                <div className="pl-[5%] stacked:hidden [&_figcaption]:pr-[12%]" aria-hidden="true">
                    <Postcard compactFlight image={signup ? friends : undefined} alt="" />
                </div>
                <section className="relative mx-auto w-full max-w-[428px]" aria-labelledby="auth-title">
                    <PaperPlane className="absolute -top-[56px] right-0 hidden w-[90px] stacked:block" />
                    {children}
                </section>
            </main>
        </div>
    );
}

export function AuthHeading({ title, accent, children }) {
    return (
        <>
            <h1 id="auth-title" className="m-0 font-scoutie text-[clamp(36px,3.8vw,54px)] leading-[1.1] font-extrabold tracking-[-.006em] stacked:text-[clamp(32px,9.8vw,46px)]">
                {title} <span className="relative inline-block text-trail-coral">{accent}
                    <svg className="absolute top-[96%] right-0 h-[0.15em] w-full" viewBox="0 0 400 24" preserveAspectRatio="none" aria-hidden="true">
                        <path fill="#ffce45" d="M2 19Q118 -10 389 9Q408 15 392 18Q181 7 6 24Z" />
                    </svg>
                </span>
            </h1>
            <p className="mt-[18px] text-[#624e44]">{children}</p>
        </>
    );
}

export function AuthField({ label, error, hint, action, type = "text", ...input }) {
    const [visible, setVisible] = useState(false);
    const password = type === "password";
    const message = error?.message || hint;
    const VisibilityIcon = visible ? Eye : EyeOff;
    return (
        <div className="min-w-0">
            <div className="flex items-center justify-between gap-2 text-[14px] font-bold">
                <label htmlFor={input.name}>{label}</label>
                {action}
            </div>
            <div className="relative mt-[7px]">
                <input {...input} id={input.name} type={password && visible ? "text" : type}
                    aria-invalid={!!error} aria-describedby={message ? input.name + "-note" : undefined}
                    className={`auth-input block h-[50px] w-full rounded-[14px] border border-[#dfd1c2] bg-white px-[15px] text-[16px] [color-scheme:light]
                        outline-none placeholder:text-[#99897f] hover:border-[#beaa95] focus:border-trail-coral
                        aria-invalid:border-[#b42318] motion-safe:transition ${password ? "pr-[50px]" : ""}`} />
                {password && (
                    <button type="button" aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`} aria-pressed={visible}
                        onClick={() => setVisible(!visible)}
                        className="absolute inset-y-0 right-0 grid w-[50px] place-items-center rounded-[14px] text-[#786a62] hover:text-[#342019]">
                        <VisibilityIcon size={19} aria-hidden="true" />
                    </button>
                )}
            </div>
            {message && <p id={input.name + "-note"} className={`mt-1 text-[13px] ${error ? "text-[#b42318]" : "text-[#786a62]"}`}>{message}</p>}
        </div>
    );
}

export function EmailField({ register, error }) {
    return (
        <AuthField label="Email address" type="email" autoComplete="email" placeholder="you@example.com" error={error}
            {...register("email", {
                required: "Email is required.",
                pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: "Enter a valid email." },
            })} />
    );
}

export function AuthSwitch({ signup = false }) {
    const { query } = invitationContext(useLocation().search);
    return (
        <p className="mt-[26px] text-center text-[15px] text-[#624e44]">
            {signup ? "Already have an account?" : "New to PuddleTrails?"}{" "}
            <Link className="auth-link" to={(signup ? "/login" : "/signup") + query}>
                {signup ? "Log in" : "Sign up"}
            </Link>
        </p>
    );
}

export function ResendVerification({ getValues }) {
    const { invitationId } = invitationContext(useLocation().search);
    const [status, setStatus] = useState("");
    const [sending, setSending] = useState(false);

    async function resend() {
        const email = getValues("email");
        if (!email) {
            setStatus("Enter your email address above first.");
            return;
        }

        setSending(true);
        setStatus("");
        try {
            await resendVerificationEmail(email, invitationId);
            setStatus("Check your inbox for the latest link. Allow a minute between requests.");
        } catch {
            setStatus("Unable to send a verification link.");
        } finally {
            setSending(false);
        }
    }

    return (
        <div className="mt-3 text-[14px]">
            <button type="button" onClick={resend} disabled={sending}
                className="auth-link disabled:opacity-60">
                {sending ? "Sending…" : "Resend verification email"}
            </button>
            {status && <p className="mt-2 text-[#624e44]" role="status">{status}</p>}
        </div>
    );
}

export function AuthStatus({ icon: Icon, title, accent, loading = false, error = false, to = "/login", action = "Back to log in", extra, children }) {
    const { query } = invitationContext(useLocation().search);
    const iconStyle = loading ? "motion-safe:animate-spin text-[#9b4a3e]" : error ? "text-[#b73a2a]" : "text-[#287560]";
    return (
        <>
            <div role="status" aria-atomic="true">
                <Icon className={`mb-4 ${iconStyle}`} size={40} aria-hidden="true" />
                <AuthHeading title={title} accent={accent}>{children}</AuthHeading>
            </div>
            {extra}
            {!loading && (
                <Link to={to === "/login" || to === "/forgot-password" ? to + query : to} className={buttonStyles({ size: "form", className: "mt-7 w-full" })}>
                    {action} <ArrowRight size={19} aria-hidden="true" />
                </Link>
            )}
        </>
    );
}

export function AuthForm({ recovery, onSubmit, error, submitting, action, pending, signup, resend, children }) {
    const { query } = invitationContext(useLocation().search);
    return (
        <>
            <form className={signup ? "mt-[26px] space-y-[16px]" : "mt-[28px] space-y-[20px]"} onSubmit={onSubmit} noValidate>
                {children}
                {error && <p className="rounded-xl bg-[#fff0ed] px-4 py-3 text-sm text-[#a33128]" role="alert">{error}</p>}
                {resend && <ResendVerification getValues={resend} />}
                <button className={buttonStyles({ size: "form", className: "w-full" })} type="submit" disabled={submitting}>
                    {submitting ? pending : (
                        <>{action} <ArrowRight size={19} className="motion-safe:transition-transform motion-safe:group-hover:translate-x-1" aria-hidden="true" /></>
                    )}
                </button>
            </form>
            {recovery && (
                <p className="mt-[26px] text-center text-[15px]">
                    <Link to={"/login" + query} className="auth-link">Back to log in</Link>
                </p>
            )}
        </>
    );
}
