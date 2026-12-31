// Login, refresh and logout update the shared HttpOnly cookie. Serialize those
// changes across tabs where Web Locks are available.
function withCookieLock(operation) {
    const locks = globalThis.navigator?.locks;
    return locks ? locks.request("puddletrails-session", operation) : operation();
}

const apiUrl = import.meta.env?.VITE_API_URL || "";

export const healthUrl = `${apiUrl}/api/health`;
const idleThreshold = 10 * 60 * 1000;
let readyUntil = 0;
let checking;

// A sleeping host can answer OPTIONS before Express is available. Only retry
// a credential-free, simple request, never a login or rotating refresh POST.
async function checkApi() {
    const initialCheck = globalThis.puddleTrailsStartup;
    delete globalThis.puddleTrailsStartup;
    const deadline = Date.now() + 75000;
    for (const delay of [0, 2000, 5000, 10000, 15000, 20000, 20000]) {
        if (globalThis.navigator?.onLine === false) break;
        if (Date.now() + delay >= deadline) break;
        if (delay) await new Promise(resolve => setTimeout(resolve, delay));
        const remaining = deadline - Date.now();
        if (remaining <= 0) break;
        try {
            const response = delay === 0 && initialCheck ? await initialCheck : await fetch(healthUrl, {
                method: "HEAD", credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer",
                signal: AbortSignal.timeout(Math.min(remaining, 12000)),
            });
            if (!response) continue;
            // Older API deployments return a CORS-readable 404 during rollout.
            if (response.status === 204 || response.status === 404) {
                readyUntil = Date.now() + idleThreshold;
                return;
            }
            if (response.status >= 400 && response.status < 500 && ![408, 429].includes(response.status)) break;
        } catch (error) {
            if (!(error instanceof TypeError) && error.name !== "TimeoutError") throw error;
        }
    }
    throw new TypeError("Could not connect to PuddleTrails. Please try again in a minute.");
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
    const run = userId === undefined ? withReadyApi : withCookieLock;
    return run(async () => {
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
    const accessToken = await refresh(undefined, startupSignal);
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
