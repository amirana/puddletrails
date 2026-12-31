import { env } from "node:process";

// Only check the configured service. Never proxy a browser's cookies, headers,
// request body, query string or a user-supplied destination.
export default async function ready(req, res) {
    res.setHeader("Cache-Control", "no-store");
    if (req.method !== "HEAD") {
        res.statusCode = 405;
        return res.end();
    }
    res.statusCode = 503;
    try {
        const url = new URL("/api/health", env.VITE_API_URL);
        if (url.protocol === "https:") {
            const response = await fetch(url, {
                redirect: "error", credentials: "omit", signal: AbortSignal.timeout(10000),
            });
            if (response.status === 204) res.statusCode = 204;
            await response.body?.cancel();
        }
    } catch {
        // The client will check again after a delay.
    }
    res.end();
}
