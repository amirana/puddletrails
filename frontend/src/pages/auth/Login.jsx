import { invitationLink, invitationContext } from "../../services/invitation.js";
import { useContext, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, Navigate, useNavigate, useLocation } from "react-router-dom";
import AuthContext from "../../context/AuthContext.jsx";
import AuthLayout, { AuthHeading, AuthField, AuthForm, AuthSwitch, EmailField } from "./AuthLayout.jsx";

const Login = () => {
    const [submitError, setSubmitError] = useState("");
    const { register, handleSubmit, getValues, formState: { errors, isSubmitting } } = useForm({ mode: "onTouched" });
    const navigate = useNavigate();
    const { login } = useContext(AuthContext);
    const { pathname, search, hash } = useLocation();
    const { query, destination } = invitationContext(search);
    const legacy = invitationLink(pathname, hash, search);
    if (legacy) return <Navigate replace to={`/invitations#${legacy}`} />;

    const onSubmit = async (data) => {
        setSubmitError("");
        try {
            await login(data);
            navigate(destination, { replace: true });
        } catch (error) {
            setSubmitError(error.message === "Please verify your email before login"
                ? "Please verify your email before logging in."
                : error.message === "Invalid email or password"
                    ? "Check your email address and password."
                    : "We couldn’t log you in. Please try again.");
        }
    };

    return (
        <AuthLayout>
            <AuthHeading title="Welcome" accent="back.">{query ? "Log in with the email that received the invitation, or sign up below." : "Log in to see what your crew has planned."}</AuthHeading>
            <AuthForm onSubmit={handleSubmit(onSubmit)} error={submitError} submitting={isSubmitting}
                action="Log in" pending="Logging in…" resend={submitError.toLowerCase().includes("verify your email") && getValues}>
                <EmailField register={register} error={errors.email} />
                <AuthField label="Password" type="password" autoComplete="current-password" error={errors.password}
                    action={<Link to={"/forgot-password" + query} className="auth-link">Forgot password?</Link>}
                    {...register("password", { required: "Password is required." })} />
            </AuthForm>
            <AuthSwitch />
        </AuthLayout>
    );
};

export default Login;
