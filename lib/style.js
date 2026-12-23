// A small move-preference model (softmax regression) trained on Kasparov's moves: node coaches/train.js
const fs = require("fs"), path = require("path");
const FILE = path.join(__dirname, "..", "coaches", "style.json");
const flip = (sq, black) => (black ? sq[0] + (9 - sq[1]) : sq);
function features(san, c, last) {
    const black = c.turn() === "b";
    if (san.startsWith("O-O")) return [san.replace(/[+#]/, "")];
    const piece = /^[KQRBN]/.test(san) ? san[0] : "P";
    const to = flip(san.match(/[a-h][1-8](?!.*[a-h][1-8])/)[0], black);
    const f = [piece, piece + to, "to" + to, piece + "rank" + to[1]];
    if (san.includes("x")) f.push("x", piece + "x", ...(last && last.includes(san.match(/[a-h][1-8]/)[0]) ? ["recapture"] : []));
    if (/[+#]/.test(san)) f.push("check");
    // position-aware features: safety, king attack, game phase
    const sq = san.match(/[a-h][1-8](?!.*[a-h][1-8])/)[0], them = black ? "w" : "b";
    const phase = c.moveNumber() < 13 ? "o" : c.moveNumber() < 30 ? "m" : "e";
    f.push(phase + piece, phase + piece + to);
    if (c.isAttacked(sq, them)) f.push("attacked", piece + "attacked", (c.isAttacked(sq, c.turn()) ? "held" : "loose") + piece);
    const king = c.board().flat().find((p) => p && p.type === "k" && p.color === them).square;
    const d = Math.max(Math.abs(sq.charCodeAt(0) - king.charCodeAt(0)), Math.abs(sq[1] - king[1]));
    f.push("king" + d, piece + "king" + Math.min(d, 4));
    return f;
}
const score = (w, f) => f.reduce((t, k) => t + (w[k] || 0), 0);
let weights;
function pick(sans, c, last) {
    weights ||= fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, "utf8")) : {};
    return sans.map((s) => [s, score(weights, features(s, c, last))]).sort((a, b) => b[1] - a[1])[0][0];
}
module.exports = { features, score, pick, FILE };
