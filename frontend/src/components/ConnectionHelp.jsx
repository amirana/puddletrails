import { useEffect, useState } from "react";
import { healthUrl } from "../services/session.js";

// A top-level visit lets Render show its startup page when the browser's
// background requests cannot reach the app. Keep the original form intact.
export default function ConnectionHelp({ failed = false }) {
    const [slow, setSlow] = useState(false);
    useEffect(() => {
        const timer = setTimeout(() => setSlow(true), 6000);
        return () => clearTimeout(timer);
    }, []);
    if (!slow && !failed) return null;
    return (
        <p role="status" className="mx-auto mt-4 max-w-sm rounded-xl bg-[#fff0df] p-4 text-sm text-[#624e44]">
            {failed ? "The server may still be starting. " : "Connecting to PuddleTrails can take about a minute. "}
            <a href={healthUrl} target="_blank" rel="noopener noreferrer" className="auth-link font-bold underline">
                Open server status
            </a>
            {" "}in a new tab, then return here when it’s ready.
        </p>
    );
}
