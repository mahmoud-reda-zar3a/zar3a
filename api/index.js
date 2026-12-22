// زرعة — Vercel serverless entry point.
// All paths are rewritten here by vercel.json; start.js wraps server.js with the
// shared write lock (one writer across Vercel + Railway) and exports the handler.
module.exports = require('../start');
