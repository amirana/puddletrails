import { useContext, useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { CircleAlert, LoaderCircle } from "lucide-react";
import AuthContext from "../../context/AuthContext.jsx";
import { buttonStyles } from "../../components/ui/buttonStyles.js";
import { acceptInvitation, declineInvitation, getInvitation } from "../../services/TripService.js";
import { invitationLink, resolveInvitation } from "../../services/invitation.js";
import AuthLayout, { AuthHeading, AuthStatus } from "../auth/AuthLayout.jsx";

const primary = buttonStyles({ size: "form", className: "mt-7 w-full" });
const secondary = "auth-link mt-4 block min-h-11 w-full text-center font-bold disabled:opacity-50";

export default function Invitation() {
    const { pathname, search, hash } = useLocation();
    const { "*": id } = useParams();
    const token = invitationLink(pathname, hash, search);
    const { user, authLoading, restoreFailed, session } = useContext(AuthContext);
    const [attempt, setAttempt] = useState(0);
    const retry = () => setAttempt(value => value + 1);

    let content;
    if (token) content = <Exchange key={`${token}-${attempt}`} token={token} retry={retry} />;
    else if (!/^[a-f0-9]{24}$/.test(id)) content = <Unavailable />;
    else if (authLoading) content = <Loading />;
    else if (restoreFailed) content = <Unavailable retry={() => window.location.reload()} />;
    else if (!session) content = <Navigate replace to={`/login?invite=${id}`} />;
    else content = <Review key={`${id}-${user._id}-${attempt}`} id={id} retry={retry} />;

    return <AuthLayout signup>{content}</AuthLayout>;
}

function Loading() {
    return <AuthStatus icon={LoaderCircle} loading title="Checking your" accent="invitation…">
        We’re getting your trip details.
    </AuthStatus>;
}

function Unavailable({ retry }) {
    const { user } = useContext(AuthContext);
    if (retry) return <>
        <AuthHeading title="Connection" accent="lost.">We couldn’t confirm the invitation status. Check your connection and try again.</AuthHeading>
        <button className={primary} onClick={retry}>Check again</button>
    </>;
    return <AuthStatus icon={CircleAlert} error title="Invitation" accent="unavailable."
        to={user ? "/dashboard" : "/"} action={user ? "Go to dashboard" : "Go home"}>
        This link is incomplete or no longer active. Check your latest invitation email or ask the trip owner for a new link.
    </AuthStatus>;
}

function Exchange({ token, retry }) {
    const [result, setResult] = useState(null);
    const request = useRef(null);
    useEffect(() => {
        let active = true;
        request.current ??= resolveInvitation(token);
        request.current.then(id => {
            if (active) setResult({ id });
        }).catch(() => {
            if (active) setResult({ failed: true });
        });
        return () => { active = false; };
    }, [token]);
    if (!result) return <Loading />;
    if (!result.id) return <Unavailable retry={result.failed ? retry : undefined} />;
    return <Navigate replace to={`/invitations/${result.id}`} />;
}

function Review({ id, retry }) {
    const { session, logout } = useContext(AuthContext);
    const navigate = useNavigate();
    const [details, setDetails] = useState({ status: "loading" });
    const [busy, setBusy] = useState("");
    const [error, setError] = useState("");
    const active = useRef(false);

    useEffect(() => {
        let cancelled = false;
        active.current = true;
        getInvitation(id, session).then(({ data }) => {
            if (!cancelled) setDetails(data);
        }).catch(({ status }) => {
            if (!cancelled) setDetails({ status: status === 403 ? "wrong" : status === 404 ? "missing" : "failed" });
        });
        return () => { cancelled = true; active.current = false; };
    }, [id, session]);

    async function respond(action) {
        if (busy) return;
        setBusy(action);
        setError("");
        try {
            if (action === "switch") {
                await logout();
            } else if (action === "accept") {
                const { data } = await acceptInvitation(id, session);
                if (active.current) navigate(`/trips/${data.member.trip}`, { replace: true });
            } else {
                await declineInvitation(id, session);
                if (active.current) setDetails({ ...details, status: "declined" });
            }
        } catch (failure) {
            if (!active.current) return;
            if (action === "switch") setError("We couldn’t sign you out. Please try again.");
            else if ([403, 404, 409].includes(failure.status)) retry();
            else setDetails({ status: "failed" });
        } finally {
            if (active.current) setBusy("");
        }
    }

    const { title, role, status, trip } = details;
    if (status === "loading") return <Loading />;
    if (status === "wrong") return <>
        <AuthHeading title="Try another" accent="account.">
            This invitation was sent to a different email address. Switch accounts and log in or sign up with the address that received it.
        </AuthHeading>
        {error && <p role="alert" className="mt-3 text-[#a33128]">{error}</p>}
        <button className={primary} disabled={!!busy} onClick={() => respond("switch")}>
            {busy ? "Signing out…" : "Switch accounts"}
        </button>
        <Link className={secondary} to="/dashboard">Stay on this account</Link>
    </>;
    if (status === "accepted" || status === "declined" || status === "expired") {
        const accepted = status === "accepted";
        return <div role="status">
            <AuthHeading title={accepted ? "You’re already" : "Invitation"} accent={accepted ? "in!" : status + "."}>
                {accepted ? <>You’re part of <strong className="wrap-anywhere">{title}</strong>.</>
                    : status === "expired" ? "This link has expired. Ask the trip owner for a new invitation."
                    : "You declined this invitation. If you change your mind, ask the trip owner for a new one."}
            </AuthHeading>
            <Link className={primary} to={accepted ? `/trips/${trip}` : "/dashboard"}>
                {accepted ? "Open trip" : "Go to dashboard"}
            </Link>
        </div>;
    }
    if (status !== "pending") return <Unavailable retry={status === "failed" ? retry : undefined} />;
    return <>
        <AuthHeading title="You’re" accent="invited!">
            Join <strong className="wrap-anywhere">{title}</strong> as {role === "editor" ? "an editor to help plan the trip" : "a viewer to follow the plans"}.
        </AuthHeading>
        <p className="mt-3 text-sm text-[#65554d]">
            Members will see your name and profile photo. Only the trip owner will see your email address.
        </p>
        <button className={primary} disabled={!!busy} onClick={() => respond("accept")}>
            {busy === "accept" ? "Joining…" : "Accept invitation"}
        </button>
        <button className={secondary} disabled={!!busy} onClick={() => respond("decline")}>
            {busy === "decline" ? "Declining…" : "Decline invitation"}
        </button>
    </>;
}
