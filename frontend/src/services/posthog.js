import posthog from "posthog-js";

const posthogKey = import.meta.env.PUBLIC_POSTHOG_TOKEN;
const posthogHost = import.meta.env.VITE_POSTHOG_HOST;

export const isPostHogConfigured = Boolean(posthogKey && posthogHost);

if (isPostHogConfigured) {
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
}

export default posthog;
