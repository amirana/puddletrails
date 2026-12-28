import { useContext, useEffect, useMemo, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import AuthContext from "../../context/AuthContext.jsx";
import { getGuestTrip, createGuestTrip, removeGuestTrip, guestSession } from "../../services/guestTrip.js";
import CreateTrip from "./CreateTrip.jsx";
import TripDetails from "./TripDetails.jsx";

export default function GuestTrip() {
    const { user } = useContext(AuthContext);
    const [draft, setDraft] = useState();
    const [error, setError] = useState("");
    const session = useMemo(() => guestSession(draft?.id), [draft?.id]);

    useEffect(() => {
        getGuestTrip().then(data => setDraft(data ?? null)).catch(error => setError(error.message));
    }, []);

    async function discard() {
        if (!window.confirm("Delete this guest trip from this browser? This cannot be undone.")) return;
        try {
            await removeGuestTrip(draft.id);
            setDraft(null);
        } catch (error) {
            setError(error.message);
        }
    }

    if (user) return <Navigate replace to="/dashboard" />;
    if (error || draft?.importing) return (
        <main className="mx-auto max-w-lg p-6 font-copy">
            <p role="alert">{error || "Verify your email on any device. Log in here to finish clearing the local backup."}</p>
            <Link className="inline-block py-3 font-bold underline" to="/login">Log in</Link>
        </main>
    );
    if (draft === undefined) return <p className="p-6 text-center" role="status">Opening your planner…</p>;
    if (!draft) return <CreateTrip onGuestCreate={async data => setDraft(await createGuestTrip(data))} />;

    return <TripDetails guest={session} onDiscard={discard} />;
}
