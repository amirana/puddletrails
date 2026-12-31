import { useLocation } from "react-router-dom";
import { createContext, useCallback, useEffect, useRef, useState } from "react";
import * as auth from "../services/authService.js";
import { createSession, restoreSession } from "../services/session.js";
import SessionDialog from "../components/SessionDialog.jsx";
import posthog, { isPostHogConfigured, startAnalytics } from "../services/posthog.js";
import posthogLogger from "../services/posthogLogger.js";

const AuthContext = createContext();

function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [session, setSession] = useState(null);
    const [challenge, setChallenge] = useState(null);
    const [authLoading, setAuthLoading] = useState(true);
    const [restoreFailed, setRestoreFailed] = useState(false);
    const current = useRef(null);
    const startup = useRef(null);

    const location = useLocation();
    useEffect(() => {
        if (startAnalytics() && user) posthog.identify(user._id);
    }, [location, user]);

    const startSession = useCallback(({ user, accessToken }) => {
        current.current?.close();
        const next = createSession(accessToken, user._id, () =>
            new Promise((resolve, reject) => setChallenge({ resolve, reject })),
        );
        current.current = next;
        setRestoreFailed(false);
        setSession(next);
        setUser(user);
        if (isPostHogConfigured) posthog.identify(user._id);
    }, []);

    useEffect(() => {
        if (startup.current) return;
        startup.current = new AbortController();
        const { signal } = startup.current;
        restoreSession(signal).then(data => {
            if (signal.aborted || current.current) return;
            startSession(data);
            posthogLogger.info("authenticated session restored", { operation: "session_restore" });
        }).catch(error => {
            // No refresh cookie is normal on a first visit.
            if (!signal.aborted && error.status !== 401 && !current.current) setRestoreFailed(true);
        }).finally(() => setAuthLoading(false));
    }, [startSession]);

    async function login(data, signal) {
        startup.current?.abort();
        const result = await auth.login(data, signal);
        if (isPostHogConfigured && user && user._id !== result.data.user._id) posthog.reset();
        startSession(result.data);
        return result;
    }

    function clearSession() {
        session.close();
        current.current = null;
        challenge?.reject(new Error("Signed out."));
        setChallenge(null);
        setUser(null);
        setSession(null);
        if (isPostHogConfigured) posthog.reset();
    }

    async function logout() {
        await session.logout();
        if (current.current === session) clearSession();
    }

    async function updateProfile(data) {
        const result = await auth.updateProfile(session, data);
        if (current.current === session) setUser(result.data);
        return result;
    }

    async function updateAvatar(file) {
        const result = await auth.updateAvatar(session, file);
        if (current.current === session) setUser(result.data);
        return result;
    }

    return (
        <AuthContext.Provider value={{ user, session, login, logout, updateProfile, updateAvatar, authLoading, restoreFailed }}>
            {children}
            {challenge && (
                <SessionDialog user={user} onSignOut={clearSession} onResume={token => {
                    setChallenge(null);
                    challenge.resolve(token);
                }} />
            )}
        </AuthContext.Provider>
    );
}
export { AuthProvider };
export default AuthContext;
