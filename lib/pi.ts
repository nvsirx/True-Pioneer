// lib/pi.ts — server-side calls to the Pi Platform API (api.minepi.com/v2).
// Official docs: github.com/pi-apps/pi-platform-docs (platform_API.md)

export const PI_API_BASE = "https://api.minepi.com/v2";

export interface PiMeUser {
  uid: string;
  username: string;
}

/**
 * Verify a Pi access token from the frontend SDK against GET /me.
 * This is the source of truth for identity — never trust the client-side
 * user object. Returns null if Pi rejects the token (401) or the call fails.
 *
 * NOTE (Phase 0 spike 2): UserDTO contains ONLY uid, credentials and
 * username. There is no KYC field — KYC status cannot be read from Pi.
 */
export async function verifyPiAccessToken(
  accessToken: string
): Promise<PiMeUser | null> {
  try {
    const res = await fetch(`${PI_API_BASE}/me`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
    if (!res.ok) return null;

    const data = (await res.json()) as { uid?: string; username?: string };
    if (!data.uid) return null;
    return { uid: data.uid, username: data.username ?? "" };
  } catch {
    return null;
  }
}
