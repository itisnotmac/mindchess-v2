/** Firebase Functions entry point: the same server, exported as the function `ai`. */
import { onRequest } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';

const secrets = [defineSecret('GEMINI_API_KEY'), defineSecret('RC_SECRET_API_KEY')];

let app; // built on first request: secrets only exist at run time

export const ai = onRequest(
  { region: 'us-central1', secrets, maxInstances: 2, timeoutSeconds: 120, invoker: 'public' },
  async (req, res) => {
    process.env.GEMINI_MODEL ||= 'gemini-3.5-flash-lite';
    process.env.MAX_TOKENS ||= '4096';
    app ??= (await import('./app.js')).default;
    return app(req, res);
  },
);
