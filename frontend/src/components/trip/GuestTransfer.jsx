import { useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import AuthContext from "../../context/AuthContext.jsx";
import { getGuestTrip, importGuestTrip, removeGuestTrip } from "../../services/guestTrip.js";

export default function GuestTransfer() {
    const { session, user } = useContext(AuthContext);
    const navigate = useNavigate();
    const [draft, setDraft] = useState(null);
    const [status, setStatus] = useState("idle");

    useEffect(() => {
        let active = true;
        getGuestTrip().then(local => {
            if (!active || !local || (local.email && local.email !== user.email.toLowerCase())) return;
            if (local.id === user.verifiedGuestId) return removeGuestTrip(local.id);
            setDraft(local);
            if (local.email) setStatus("saving");
        }).catch(() => setStatus("unavailable"));
        return () => { active = false; };
    }, [user.email, user.verifiedGuestId]);

    useEffect(() => {
        if (status !== "saving") return;
        let active = true;
        importGuestTrip(draft.id, session, user).then(id => {
            if (active) navigate(`/trips/${id}`, { replace: true });
        }).catch(() => {
            if (active) setStatus("failed");
        });
        return () => { active = false; };
    }, [draft, status, session, user, navigate]);

    if (!draft) return null;
    return (
        <div role="status" className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#fff0df] px-4 py-3 text-[15px] wrap-anywhere">
            {status === "saving" ? <p>Saving your guest trip…</p> : (
                <>
                    <p>{status === "failed" ? "Transfer failed. Your trip is still in this browser." : "There’s a guest trip in this browser."}</p>
                    <button type="button" className="min-h-[44px] font-bold text-[#943528] hover:underline" onClick={() => setStatus("saving")}>
                        {status === "failed" ? "Retry transfer" : "Save to my account"}
                    </button>
                </>
            )}
        </div>
    );
}
