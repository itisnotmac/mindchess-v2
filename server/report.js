/**
 * report.js — in-app reporting of AI replies (Google Play AI-Generated Content policy).
 * Reports are saved to the Firestore collection `aiReports`; read them in the
 * Firebase console. Clients never touch the collection directly.
 */
// must match the ids in src/components/ReportButton.jsx
const REASONS = ['offensive', 'harmful', 'incorrect', 'bad_move', 'off_topic', 'other'];

const cut = (value, max) => (typeof value === 'string' ? value.slice(0, max) : '');

export function createReportHandler({ verifyIdToken, saveReport }) {
  return async function reportReply(req, res) {
    const header = req.get('authorization') || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) return res.status(401).json({ error: 'sign_in_required' });

    let uid;
    try {
      uid = (await verifyIdToken(token)).uid;
    } catch {
      return res.status(401).json({ error: 'invalid_token' });
    }

    const { source, reply, prompt, reason, details } = req.body || {};
    if (!cut(reply, 1).length) return res.status(400).json({ error: 'reply_required' });

    try {
      await saveReport({
        uid,
        source: source === 'analysis' ? 'analysis' : 'coach',
        reply: cut(reply, 8000),
        prompt: cut(prompt, 4000),
        // older app builds send no reason
        reason: REASONS.includes(reason) ? reason : 'unspecified',
        details: cut(details, 1000),
        createdAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error('Could not save AI report:', err?.message ?? err);
      return res.status(500).json({ error: 'report_failed' });
    }
    return res.json({ ok: true });
  };
}
