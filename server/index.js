/** Starts the AI proxy as a normal Node server (Railway or local). */
import app, { info } from './app.js';

const PORT = process.env.PORT || 3001;
const { PROVIDER, GEMINI_MODEL, CLAUDE_MODEL, ALLOWED_ORIGINS } = info;

app.listen(PORT, () => {
  console.log(`✅  Mind Chess AI proxy running on port ${PORT}`);
  console.log(`    Provider : ${PROVIDER}`);
  console.log(`    Model    : ${PROVIDER === 'gemini' ? GEMINI_MODEL : CLAUDE_MODEL}`);
  console.log(`    Origins  : ${ALLOWED_ORIGINS.join(', ')}`);
});
