import { useContext, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import AuthContext from "../../context/AuthContext.jsx";
import AuthLayout, { AuthHeading, AuthField, AuthForm, AuthSwitch, EmailField } from "./AuthLayout.jsx";

const Login = () => {
    const [submitError, setSubmitError] = useState("");
    const { register, handleSubmit, getValues, formState: { errors, isSubmitting } } = useForm({ mode: "onTouched" });
    const navigate = useNavigate();
    const { login } = useContext(AuthContext);
    const [searchParams] = useSearchParams();

    const onSubmit = async (data) => {
        setSubmitError("");
        try {
            await login(data);
            navigate(searchParams.get("redirect") || "/dashboard");
        } catch (error) {
            setSubmitError(error.message || "Unable to log in.");
        }
    };

    return (
        <AuthLayout>
            <AuthHeading title="Welcome" accent="back.">Log in to see what your crew has planned.</AuthHeading>
            <AuthForm onSubmit={handleSubmit(onSubmit)} error={submitError} submitting={isSubmitting}
                action="Log in" pending="Logging in…" resend={submitError.toLowerCase().includes("verify your email") && getValues}>
                <EmailField register={register} error={errors.email} />
                <AuthField label="Password" type="password" autoComplete="current-password" error={errors.password}
                    action={<Link to="/forgot-password" className="auth-link">Forgot password?</Link>}
                    {...register("password", { required: "Password is required." })} />
            </AuthForm>
            <AuthSwitch />
        </AuthLayout>
    );
};

export default Login;
