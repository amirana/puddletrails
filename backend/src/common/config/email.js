// Provider messages can contain addresses. Only expose fixed diagnostics.
export class EmailDeliveryError extends Error {}

const resendErrors = new Set([
    "validation_error", "invalid_from_address", "invalid_api_key", "restricted_api_key",
    "missing_api_key", "invalid_access", "rate_limit_exceeded", "daily_quota_exceeded",
    "monthly_quota_exceeded", "application_error", "internal_server_error",
]);

const sendEmail = async (to, subject, html) => {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) throw new EmailDeliveryError("RESEND_API_KEY is not configured");

    const fromEmail = process.env.RESEND_FROM_EMAIL;
    if (!fromEmail) throw new EmailDeliveryError("RESEND_FROM_EMAIL is not configured");

    const fromName = process.env.RESEND_FROM_NAME || "PuddleTrails";
    const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            from: `${fromName} <${fromEmail}>`,
            to: [to],
            subject,
            html,
        }),
    }).catch(() => {
        throw new EmailDeliveryError("Could not reach Resend");
    });

    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
        const reason = resendErrors.has(result?.name) ? result.name : "unknown";
        throw new EmailDeliveryError(`Resend HTTP ${response.status} (${reason})`);
    }

    return result;
};

function clientLink(path, invitationId) {
    const url = new URL(path, process.env.CLIENT_URL || process.env.FRONTEND_URL || "http://localhost:5173");
    if (invitationId) url.searchParams.set("invite", invitationId);
    return url.href;
}

const sendVerificationEmail = async (email, token, invitationId) => {
    const url = clientLink(`/verify-email/${token}`, invitationId);
    await sendEmail(
        email,
        "Verify your PuddleTrails email",
        `<h2>Welcome to PuddleTrails!</h2>
        <p><a href="${url}">Verify my email</a> on any device, then log in${invitationId ? " to review your trip invitation" : " to start planning"}.</p>
        ${invitationId ? "<p>You’ll choose whether to join the trip after you log in.</p>" : ""}`,
    );
};

const sendResetPasswordEmail = async (email, token, invitationId) => {
    const url = clientLink(`/reset-password/${token}`, invitationId);
    await sendEmail(
        email,
        "Reset your PuddleTrails password",
        `<h2>PuddleTrails</h2><p><a href="${url}">Reset your password</a> within 15 minutes.</p>
        ${invitationId ? "<p>Log in with your new password to review your invitation.</p>" : ""}`,
    );
};

const sendInvitationEmail = async (email, token, tripTitle, role) => {
    // Fragments stay out of hosting access logs and HTTP referrers.
    const url = clientLink(`/invitations#${token}`);
    const title = tripTitle.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
    await sendEmail(
        email,
        "You’re invited to a trip on PuddleTrails",
        `<h2>You’re invited!</h2>
        <p>Join <strong>${title}</strong> as a ${role} on PuddleTrails.</p>
        <p><a href="${url}">Review invitation</a></p>
        <p>Log in or sign up with this email address to accept or decline. This link expires in 7 days.</p>`,
    );
};

const sendWaitlistConfirmationEmail = async (email) => {
    await sendEmail(
        email,
        "You’re on the Traverse beta waitlist",
        `<h2>You’re on the list!</h2>
        <p>Thanks for joining the Traverse beta waitlist. We’re building a calmer place to plan trips together, and we’ll email you when beta invites are ready.</p>
        <p>This is a waitlist confirmation, not a beta invite. No need to reply.</p>`,
    );
};

const sendOrderConfirmationEmail = async (email, order) => {
    const items = order.items
        .map((i) => `<li>${i.title} x${i.quantity} — ₹${i.price}</li>`)
        .join("");

    await sendEmail(
        email,
        `Order Confirmed — ${order.orderNumber}`,
        `<h2>Order Confirmed!</h2>
    <p>Order: ${order.orderNumber}</p>
    <ul>${items}</ul>
    <p><strong>Total: ₹${order.totalAmount}</strong></p>`,
    );
};

export {
    sendVerificationEmail,
    sendResetPasswordEmail,
    sendInvitationEmail,
    sendWaitlistConfirmationEmail,
    sendOrderConfirmationEmail,
};
