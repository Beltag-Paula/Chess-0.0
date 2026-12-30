const fs = require("fs"), path = require("path"), { Chess } = require("chess.js");
const FILE = path.join(__dirname, "..", "puzzles", "library.json");
let cache;
const all = () => (cache ||= fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, "utf8")) : null) || [];
// In the database the first move is the opponent's; the solution follows it
function convert(p) {
    const c = new Chess(p.fen), [first, ...solution] = p.moves;
    c.move({ from: first.slice(0, 2), to: first.slice(2, 4), promotion: first[4] });
    return { key: "lib:" + p.id, rating: p.rating, themes: p.themes, prevFen: p.fen, prev: first, fen: c.fen(), best: solution[0], solution, why: `Solution: ${solution.length > 1 ? "a forcing line" : "one precise move"}.`, was: "" };
}
function pick(theme, rating) {
    const pool = all().filter((p) => theme === "mix" || p.themes.includes(theme));
    let near = [];
    for (let range = 150; near.length < 10 && range <= 2400; range *= 2) near = pool.filter((p) => Math.abs(p.rating - rating) <= range);
    return near.map((p) => [Math.random(), p]).sort((a, b) => a[0] - b[0]).slice(0, 10).map(([, p]) => convert(p));
}
const counts = () => all().reduce((t, p) => (p.themes.forEach((k) => (t[k] = (t[k] || 0) + 1)), (t.mix = (t.mix || 0) + 1), t), {});
module.exports = { convert, pick, counts };
