// Each tab carries just its own record ID. Never navigate to a supplied URL.
export function invitationContext(search) {
    const params = new URLSearchParams(search);
    const id = params.get("invite");
    const invitationId = params.getAll("invite").length === 1 && /^[a-f0-9]{24}$/.test(id) ? id : undefined;
    return {
        invitationId,
        query: invitationId ? `?invite=${invitationId}` : "",
        destination: invitationId ? `/invitations/${invitationId}` : "/dashboard",
    };
}

export function invitationLink(pathname, hash, search) {
    const legacy = new URLSearchParams(search).get("redirect");
    const path = pathname === "/login" ? legacy : pathname;
    if (/^\/invitations\/?$/.test(path) && /^#[a-f0-9]{64}$/.test(hash)) return hash.slice(1);
    return /^\/invitations\/([a-f0-9]{64})\/?$/.exec(path)?.[1];
}

export async function resolveInvitation(token) {
    const response = await fetch(`${import.meta.env.VITE_API_URL}/api/trips/invitations/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
        referrerPolicy: "no-referrer",
    });
    if ([400, 404].includes(response.status)) return null;
    if (!response.ok) throw new Error("Invitation lookup failed");
    const { data } = await response.json();
    if (!/^[a-f0-9]{24}$/.test(data?.invitationId)) throw new Error("Missing invitation");
    return data.invitationId;
}
