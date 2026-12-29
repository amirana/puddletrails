import { env } from "node:process";

// Iframes do not expose Google's HTTP status. Check the same key and origin
// with a fixed query, without proxying a traveler's search or Google's content.
export async function checkMap(req, res, key) {
    let available = false;
    try {
        const origin = new URL(req.headers.referer);
        if (key && origin.host === req.headers.host && ["https:", "http:"].includes(origin.protocol)) {
            const params = new URLSearchParams({ key, q: "Paris", zoom: "12" });
            const response = await fetch(`https://www.google.com/maps/embed/v1/search?${params}`, {
                headers: { Referer: origin.origin + "/" },
                signal: AbortSignal.timeout(4500),
                redirect: "error",
            });
            // A plain-text rejection can also arrive as a successful HTTP response.
            available = response.ok && /^text\/html\b/i.test(response.headers.get("content-type"));
            await response.body?.cancel();
        }
    } catch {
        // A timeout or missing referrer should leave the external search available.
    }
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Cache-Control", available ? "private, max-age=60" : "no-store");
    res.end(JSON.stringify({ available }));
}

export default function handler(req, res) {
    return checkMap(req, res, env.VITE_GOOGLE_MAPS_API_KEY?.trim());
}
