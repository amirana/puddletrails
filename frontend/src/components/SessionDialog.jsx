import { useEffect, useRef, useState } from "react";
import { login } from "../services/authService.js";

export default function SessionDialog({ user, onResume, onSignOut }) {
    const dialog = useRef(null);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        const element = dialog.current;
        element.showModal();
        return () => element.close();
    }, []);

    async function submit(event) {
        event.preventDefault();
        if (busy) return;
        const password = new FormData(event.currentTarget).get("password");
        setBusy(true);
        setError("");
        try {
            const { data } = await login({ email: user.email, password });
            if (data.user._id !== user._id) throw new Error("Please sign in to the original account.");
            onResume(data.accessToken);
        } catch {
            setError("We couldn’t resume your session. Check your password and connection, then try again.");
            setBusy(false);
        }
    }

    return (
        <dialog ref={dialog} aria-labelledby="session-title" onCancel={event => event.preventDefault()}
            onKeyDown={event => event.stopPropagation()}
            className="ph-no-capture m-auto w-[min(92%,26rem)] rounded-3xl bg-[#FFFCF7] p-6 font-copy text-[#29201D] shadow-xl backdrop:bg-black/50 backdrop:backdrop-blur-sm">
            <h2 id="session-title" className="text-2xl font-bold">Your session expired</h2>
            <p className="mb-4 text-sm break-words">
                Sign in as {user.email} to continue your pending requests. Signing out discards unsaved changes.
            </p>
            <form onSubmit={submit}>
                <input type="hidden" name="email" autoComplete="username" value={user.email} />
                <label className="text-sm font-semibold">Password
                    <input className="mt-1 block w-full rounded-xl border border-[#D8CEC4] bg-white p-3"
                        name="password" type="password" autoComplete="current-password" required />
                </label>
                {error && <p role="alert" className="mt-3 text-sm text-[#A33128]">{error}</p>}
                <div className="mt-5 flex flex-wrap justify-end gap-3 text-sm">
                    <button type="button" disabled={busy} onClick={onSignOut}>Sign out</button>
                    <button type="submit" disabled={busy} className="bg-[#E9573F] px-4 py-3">
                        {busy ? "Signing in…" : "Sign in and continue"}
                    </button>
                </div>
            </form>
        </dialog>
    );
}
