// Guests may play humans and bots and get 3 Stockfish reviews; everything else needs an account
const fs = require("fs"), path = require("path");
const { DATA_DIR } = require("./store"), { userFrom } = require("./auth");
const FILE = path.join(DATA_DIR, "guests.json"), LIMIT = 3;
// behind a proxy the last forwarded address is the one the proxy saw
const ip = (req) => req.headers["cf-connecting-ip"] || String(req.headers["x-forwarded-for"] || "").split(",").pop().trim() || req.socket.remoteAddress;
function allowReview(who, gameId) {
    let all = {};
    try { all = JSON.parse(fs.readFileSync(FILE, "utf8")); } catch (e) { if (e.code !== "ENOENT") throw e; }
    const used = all[who] || [];
    if (used.includes(gameId)) return true;
    if (used.length >= LIMIT) return false;
    all[who] = [...used, gameId];
    fs.writeFileSync(FILE, JSON.stringify(all));
    return true;
}
function gate(req, res, next) {
    if (userFrom(req)) return next();
    if (req.originalUrl.startsWith("/api/")) return res.status(401).json({ error: "Sign up to use this feature." });
    res.redirect("/account?premium");
}
module.exports = { ip, allowReview, gate, LIMIT };
