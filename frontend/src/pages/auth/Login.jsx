import { useContext, useState } from "react";
import { useForm } from "react-hook-form";
import { ArrowRight } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import AuthContext from "../../context/AuthContext.jsx";
import { buttonStyles } from "../../components/ui/buttonStyles.js";
import AuthLayout, { AuthHeading, AuthField, AuthSwitch, EmailField, ResendVerification } from "./AuthLayout.jsx";

const primaryButton = buttonStyles({ size: "form", className: "w-full" });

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
            const redirect = searchParams.get("redirect");
            redirect ? navigate(redirect) : navigate("/dashboard");
        } catch (error) {
            setSubmitError(error.message || "Unable to log in.");
        }
    };

    return (
        <AuthLayout>
            <AuthHeading title="Welcome" accent="back.">Log in to see what your crew has planned.</AuthHeading>
            <form className="mt-[28px] space-y-[20px]" onSubmit={handleSubmit(onSubmit)} noValidate>
                <EmailField register={register} error={errors.email} />
                <AuthField label="Password" type="password" autoComplete="current-password" error={errors.password}
                    action={<Link to="/forgot-password" className="text-[#b73a2a] underline-offset-4 hover:underline">Forgot password?</Link>}
                    {...register("password", { required: "Password is required." })} />
                {submitError && <p className="rounded-xl bg-[#fff0ed] px-4 py-3 text-sm text-[#a33128]" role="alert">{submitError}</p>}
                {submitError.toLowerCase().includes("verify your email") && <ResendVerification getValues={getValues} />}
                <button className={primaryButton} type="submit" disabled={isSubmitting}>
                    {isSubmitting ? "Logging in…" : <>Log in <ArrowRight size={19} className="motion-safe:transition-transform motion-safe:group-hover:translate-x-1" aria-hidden="true" /></>}
                </button>
            </form>
            <AuthSwitch />
        </AuthLayout>
    );
};

export default Login;
