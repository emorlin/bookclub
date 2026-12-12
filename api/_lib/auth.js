import { verifyToken } from "@clerk/backend";

/**
 * Verifierar Clerk-token i Authorization-headern.
 * Returnerar { userId } vid lyckad verifiering, annars { error: { status, message } }.
 */
export async function requireUser(req) {
    const authHeader = req.headers["authorization"] ?? "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;

    if (!token) {
        return { error: { status: 401, message: "Unauthorized" } };
    }

    let payload;
    try {
        payload = await verifyToken(token, { secretKey: process.env.CLERK_SECRET_KEY });
    } catch {
        return { error: { status: 401, message: "Unauthorized" } };
    }

    const userId = payload.sub;
    const allowed = getAllowedUserIds();

    if (allowed.length === 0) {
        console.warn("ALLOWED_USER_IDS is not set: every signed-in Clerk user is allowed.");
    } else if (!allowed.includes(userId)) {
        return { error: { status: 403, message: "Forbidden" } };
    }

    return { userId };
}

// Kommaseparerad lista med Clerk-användar-id:n (user_...) som får skriva.
function getAllowedUserIds() {
    return (process.env.ALLOWED_USER_IDS ?? "")
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean);
}
