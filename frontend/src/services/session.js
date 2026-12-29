// Login, refresh and logout update the shared HttpOnly cookie. Serialize those
// changes across tabs where Web Locks are available.
export function withCookieLock(operation) {
    const locks = globalThis.navigator?.locks;
    return locks ? locks.request("puddletrails-session", operation) : operation();
}

const apiUrl = import.meta.env?.VITE_API_URL || "";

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

function refresh(userId) {
    return withCookieLock(async () => {
        const { data } = await send("/api/auth/refresh", {
            credentials: "include",
            method: "POST",
            body: JSON.stringify({ userId }),
        });
        if (!data?.accessToken) throw new Error("Could not restore your session.");
        return data.accessToken;
    });
}

export async function restoreSession() {
    const accessToken = await refresh();
    const { data: user } = await send("/api/auth/profile", {}, accessToken);
    return { user, accessToken };
}

// Keep one stable object per login. Rotating its private token must not
// retrigger React effects that reload the trip while a form is being saved.
export function createSession(initialToken, userId, reauthenticate) {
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
