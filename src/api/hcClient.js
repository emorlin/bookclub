// src/api/hcClient.js
// Klient mot vår egen Hardcover-proxy. Proxyn kör en fast ISBN-fråga och
// kräver inloggning (Clerk-token).

const endpoint = "/api/hardcover/hardcover";

export async function fetchEditionsByIsbn(isbn, token) {
    const res = await fetch(endpoint, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ isbn }),
    });

    if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(`Hardcover lookup failed: ${res.status} ${data?.error ?? ""}`.trim());
    }

    const data = await res.json();
    return data?.editions ?? [];
}

// Omslagsförslag för en bok: [{ url, source, title, authors }], bästa först.
export async function fetchCoverCandidates(token, { isbn, title, author }) {
    const res = await fetch(endpoint, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ mode: "covers", isbn, title, author }),
    });

    if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(`Cover search failed: ${res.status} ${data?.error ?? ""}`.trim());
    }

    const data = await res.json();
    return data?.candidates ?? [];
}
