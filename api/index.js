// زرعة — Vercel serverless entry point.
// All paths are rewritten here by vercel.json; server.js exports the
// request handler (API + static files from public/) and only listens
// when run directly with `node server.js` (local / Render).
module.exports = require('../server');
