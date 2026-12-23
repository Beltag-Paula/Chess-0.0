const fs = require("fs"), path = require("path"), { Chess } = require("chess.js");
const { features, score, FILE } = require("../lib/style");
const games = fs.readFileSync(path.join(__dirname, "Kasparov.pgn"), "utf8").split(/(?=\[Event )/);
const book = {}, w = {}, test = { n: 0, top1: 0, top3: 0, random: 0 };
function run(g, train, rate) {
    const black = /\[Black "Kasparov/.test(g);
    if (!black && !/\[White "Kasparov/.test(g)) return;
    const c = new Chess();
    let last = "";
    const moves = g.replace(/\[.*?\]|\{[^}]*\}/g, "").replace(/\d+\.+/g, " ").trim().split(/\s+/);
    for (const san of moves) {
        if (/^(1-0|0-1|1\/2|\*)/.test(san)) break;
        const legal = train !== null && (c.turn() === "b") === black && c.moves();
        const key = c.fen().split(" ").slice(0, 2).join(" "), mine = (c.turn() === "b") === black;
        let played;
        try { played = c.move(san).san; } catch { break; }
        if (mine && c.moveNumber() <= 30 && train === null) (book[key] ||= {})[played] = (book[key][played] || 0) + 1;
        if (train !== null && legal && legal.length > 1) {
            const fs_ = legal.map((m) => features(m, c, last)), s = fs_.map((f) => score(w, f)), target = legal.indexOf(played);
            if (target >= 0 && train) {
                const max = Math.max(...s), e = s.map((x) => Math.exp(x - max)), sum = e.reduce((a, b) => a + b);
                fs_.forEach((f, i) => { const step = rate * ((i === target) - e[i] / sum); for (const k of f) w[k] = (w[k] || 0) + step; });
            } else if (target >= 0) {
                const rank = s.filter((x) => x > s[target]).length;
                test.n++; test.top1 += rank === 0; test.top3 += rank < 3; test.random += 1 / legal.length;
            }
        }
        last = played;
    }
}
for (const rate of [0.05, 0.02]) games.forEach((g, i) => i % 10 && run(g, true, rate));
games.forEach((g, i) => i % 10 === 0 && run(g, false));
games.forEach((g) => run(g, null));
fs.writeFileSync(path.join(__dirname, "book.json"), JSON.stringify(book));
fs.writeFileSync(FILE, JSON.stringify(w));
const pct = (x) => ((100 * x) / test.n).toFixed(1) + "%";
console.log(`Unseen games: ${test.n} moves. Top-1 ${pct(test.top1)}, top-3 ${pct(test.top3)}, random guess ${pct(test.random)}`);
