import ConnectionHelp from "./ConnectionHelp.jsx";
import { useContext } from "react";
import { Navigate } from "react-router-dom";
import AuthContext from "../context/AuthContext.jsx";

const ProtectedRoute = ({ children }) => {
    const { user, authLoading, restoreFailed } = useContext(AuthContext);

    if (authLoading) {
        return (
            <div className="flex min-h-screen items-center justify-center text-sm text-[#172033]/60">
                <div className="max-w-sm px-6 text-center">
                    Checking your session…
                    <ConnectionHelp />
                </div>
            </div>
        );
    }

    if (restoreFailed) {
        return (
            <main className="grid min-h-screen place-content-center gap-4 p-6 text-center">
                <p role="alert">We couldn’t check your session. Please check your connection.</p>
                <ConnectionHelp failed />
                <button className="auth-link" onClick={() => window.location.reload()}>Try again</button>
            </main>
        );
    }

    if (!user) {
        return <Navigate to="/login" />;
    }

    return children;
};

export default ProtectedRoute;
