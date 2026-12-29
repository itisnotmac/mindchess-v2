/**
 * auth.js — only signed-in premium users may use the AI proxy.
 *
 * Flow per request:
 *   1. App sends `Authorization: Bearer <Firebase ID token>`.
 *   2. We verify the token (signature, expiry, project) with firebase-admin.
 *      verifyIdToken only needs the project ID — no service-account key.
 *   3. The Firebase uid is the RevenueCat app user ID (the app calls
 *      Purchases.logIn(uid)), so we ask RevenueCat's REST API whether that
 *      user holds the `premium` entitlement. Needs RC_SECRET_API_KEY (server only).
 *
 * Fails CLOSED: if verification or the RevenueCat lookup can't be completed,
 * the request is refused. Set REQUIRE_PREMIUM=false to switch enforcement off
 * (emergency escape hatch only).
 */

const POSITIVE_TTL_MS = 5 * 60 * 1000;
const NEGATIVE_TTL_MS = 60 * 1000;

export function createPremiumGuard({
  verifyIdToken,
  rcSecretKey,
  entitlementId = 'premium',
  fetchImpl = fetch,
  now = () => Date.now(),
  enabled = true,
}) {
  const cache = new Map(); // uid -> { premium, until }

  async function isPremium(uid) {
    const hit = cache.get(uid);
    if (hit && hit.until > now()) return hit.premium;

    const res = await fetchImpl(
      `https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(uid)}`,
      {
        headers: { Authorization: `Bearer ${rcSecretKey}`, 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!res.ok) throw new Error(`RevenueCat lookup failed (${res.status})`);
    const data = await res.json();
    const ent = data?.subscriber?.entitlements?.[entitlementId];
    // expires_date is null for lifetime / non-expiring entitlements.
    const premium = !!ent && (ent.expires_date == null || new Date(ent.expires_date).getTime() > now());
    cache.set(uid, { premium, until: now() + (premium ? POSITIVE_TTL_MS : NEGATIVE_TTL_MS) });
    return premium;
  }

  return async function requirePremium(req, res, next) {
    if (!enabled) return next();

    const header = req.get('authorization') || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) return res.status(401).json({ error: 'sign_in_required' });

    let uid;
    try {
      uid = (await verifyIdToken(token)).uid;
    } catch {
      return res.status(401).json({ error: 'invalid_token' });
    }

    if (!rcSecretKey) {
      console.error('RC_SECRET_API_KEY is not set — refusing AI request (fail closed).');
      return res.status(503).json({ error: 'premium_check_unavailable' });
    }

    try {
      if (!(await isPremium(uid))) return res.status(403).json({ error: 'premium_required' });
    } catch (err) {
      console.error('Premium check error:', err?.message ?? err);
      return res.status(503).json({ error: 'premium_check_unavailable' });
    }

    req.uid = uid;
    return next();
  };
}
