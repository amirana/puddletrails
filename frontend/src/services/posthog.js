import posthog from "posthog-js";

const posthogKey = import.meta.env.PUBLIC_POSTHOG_TOKEN;
const posthogHost = import.meta.env.VITE_POSTHOG_HOST;

export let isPostHogConfigured = false;

// Delay automatic page views, replay and log enrichment until sensitive links
// are out of the address bar, including on a hard refresh midway through auth.
export function startAnalytics() {
    if (isPostHogConfigured || !posthogKey || !posthogHost) return false;
    const params = new URLSearchParams(location.search);
    if (/^\/(invitations|verify-email|reset-password)(\/|$)/i.test(location.pathname)
        || params.has("redirect") || params.has("invite")) return false;

    posthog.init(posthogKey, {
        api_host: posthogHost,
        defaults: "2026-05-30",
        capture_pageview: "history_change",
        logs: {
            serviceName: "puddletrails-frontend",
            environment: import.meta.env.MODE,
        },
        capture_exceptions: {
            capture_unhandled_errors: true,
            capture_unhandled_rejections: true,
            capture_console_errors: false,
        },
    });
    isPostHogConfigured = true;
    return true;
}

startAnalytics();

export default posthog;
