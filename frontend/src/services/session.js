// Login, refresh and logout update the shared HttpOnly cookie. Serialize those
// changes across tabs where Web Locks are available.
function withCookieLock(operation) {
    const locks = globalThis.navigator?.locks;
    return locks ? locks.request("puddletrails-session", operation) : operation();
}

const apiUrl = import.meta.env?.VITE_API_URL || "";

const idleThreshold = 10 * 60 * 1000;
let readyUntil = 0;
let checking;

// When the browser cannot reach a sleeping instance, the site's anonymous
// readiness endpoint can wake it with a server-to-server GET. Keep checking
// the direct route because it is also used in development without Vercel.
async function checkApi() {
    const deadline = Date.now() + 120000;
    for (let attempt = 0; Date.now() < deadline; attempt++) {
        const throughVercel = attempt % 2 === 1;
        const url = throughVercel ? "/api/ready" : `${apiUrl}/api/health`;
        try {
            const response = await fetch(url, {
                method: "HEAD", credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer",
                signal: AbortSignal.timeout(Math.min(12000, Math.max(1, deadline - Date.now()))),
            });
            if (response.status === 204) {
                // Even after Vercel reaches Render, confirm the browser's route
                // before sending credentials. Never submit to a loading page.
                if (throughVercel) continue;
                readyUntil = Date.now() + idleThreshold;
                return;
            }
        } catch (error) {
            if (!(error instanceof TypeError) && error.name !== "TimeoutError") throw error;
        }
        const delay = Math.min(10000, 1000 * 2 ** attempt);
        if (Date.now() + delay >= deadline) break;
        await new Promise(resolve => setTimeout(resolve, delay));
    }
    throw new TypeError("Could not connect to PuddleTrails");
}

async function waitForApi() {
    if (Date.now() < readyUntil) return;
    checking ??= checkApi().finally(() => { checking = null; });
    await checking;
}

export async function withReadyApi(operation) {
    await waitForApi();
    try {
        return await withCookieLock(operation);
    } catch (error) {
        if (error instanceof TypeError) readyUntil = 0;
        throw error;
    }
}

async function send(path, options, token) {
    const headers = new Headers(options.headers);
    if (token) headers.set("Authorization", `Bearer ${token}`);
    if (typeof options.body === "string") headers.set("Content-Type", "application/json");

    const response = await fetch(`${apiUrl}${path}`, { ...options, headers });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result) {
        const error = new Error(result?.message || "Could not complete the request. Please try again.");
        error.status = response.status;
        error.code = result?.code;
        if (response.status === 429) error.retryAfter = result?.retryAfter;
        throw error;
    }
    return result;
}

function refresh(userId, startupSignal) {
    return withCookieLock(async () => {
        // Skip a queued startup refresh when the user has already submitted login.
        // Never abort a rotation after it has reached the server.
        startupSignal?.throwIfAborted();
        const { data } = await send("/api/auth/refresh", {
            credentials: "include",
            method: "POST",
            // Only active sessions need to check the account. An empty JSON
            // body on startup would trigger a needless OPTIONS preflight.
            body: userId === undefined ? undefined : JSON.stringify({ userId }),
        });
        if (!data?.accessToken) throw new Error("Could not restore your session.");
        return data.accessToken;
    });
}

export async function restoreSession(startupSignal) {
    // A normal startup refresh already establishes reachability, even a 401
    // when signed out. Avoid an extra health request on this path.
    let accessToken;
    try {
        accessToken = await refresh(undefined, startupSignal);
        readyUntil = Date.now() + idleThreshold;
    } catch (error) {
        if (error.status === 401) readyUntil = Date.now() + idleThreshold;
        const temporary = error instanceof TypeError || error.status === 200 ||
            error.status === 408 || error.status === 429 || error.status >= 500;
        if (!temporary) throw error;
        readyUntil = 0;
        await waitForApi();
        startupSignal?.throwIfAborted();
        // The browser supplies its current HttpOnly cookie, including any
        // rotation that completed before a network interruption.
        accessToken = await refresh(undefined, startupSignal);
    }
    startupSignal?.throwIfAborted();
    const { data: user } = await send("/api/auth/profile", {}, accessToken);
    return { user, accessToken };
}

// Keep one stable object per login. Rotating its private token must not
// retrigger React effects that reload the trip while a form is being saved.
export function createSession(initialToken, userId, reauthenticate) {
    let lastActivity = Date.now();
    let token = initialToken;
    let renewing;
    let closed = false;
    let signingOut = false;

    function checkActive(isLogout = false) {
        if (closed || (signingOut && !isLogout)) throw new Error("This session has ended.");
    }

    async function renew() {
        try {
            token = await refresh(userId);
        } catch (error) {
            if (error.status !== 401 || signingOut) throw error;
            checkActive();
            token = await reauthenticate();
        }
    }

    async function request(path, options = {}) {
        const isLogout = path === "/api/auth/logout";
        const attempt = () => {
            checkActive(isLogout);
            return send(path, options, token);
        };
        const run = () => isLogout ? withCookieLock(attempt) : attempt();

        checkActive(isLogout);
        if (Date.now() - lastActivity >= idleThreshold) {
            await waitForApi();
            checkActive(isLogout);
        }
        lastActivity = Date.now();
        if (renewing) await renewing;
        const sentToken = token;
        try {
            return await run();
        } catch (error) {
            // Only auth middleware emits these codes, before any handler runs.
            // An invitation or permission error must never replay a mutation.
            if (error.status !== 401 ||
                !["ACCESS_TOKEN_EXPIRED", "ACCESS_TOKEN_INVALID"].includes(error.code)) {
                throw error;
            }
            checkActive(isLogout);
            if (sentToken === token) {
                renewing ??= renew().finally(() => { renewing = null; });
                await renewing;
            }
            return run();
        }
    }

    async function logout() {
        signingOut = true;
        try {
            await request("/api/auth/logout", { method: "POST", credentials: "include" });
        } catch (error) {
            if (error.status !== 401) throw error;
        } finally {
            signingOut = false;
        }
        closed = true;
    }

    return {
        request,
        logout,
        close() { closed = true; },
    };
}
