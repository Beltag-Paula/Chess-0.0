const fs = require("fs/promises"), path = require("path"), { Chess } = require("chess.js");
const { DATA_DIR } = require("./store");
const avg = (a) => (a.length ? Math.round(a.reduce((s, x) => s + x, 0) / a.length) : null);
const readAll = async (d) => {
    const dir = path.join(DATA_DIR, d), names = await fs.readdir(dir).catch(() => []);
    return Promise.all(names.filter((n) => n.endsWith(".json"))
        .map((n) => fs.readFile(path.join(dir, n), "utf8").then(JSON.parse).catch(() => null)));
};
function themes(fen, uci, phase) {
    const c = new Chess(fen), m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    const hits = c.board().flat().filter((s) => s && s.color !== m.color && "kqrbn".includes(s.type) && c.attackers(s.square, m.color).includes(m.to));
    const t = [phase[0].toUpperCase() + phase.slice(1)];
    if (c.isCheckmate()) t.push("Mate");
    if (hits.length > 1) t.push("Fork");
    if (m.captured) t.push("Capture");
    if (c.isCheck()) t.push("Check");
    if (!m.captured && !c.isCheck()) t.push("Quiet move");
    return t;
}
module.exports = async (id) => {
    const side = (g) => ["white", "black"].find((c) => g?.[c]?.playerId === id);
    const games = (await readAll("games")).filter((g) => g && side(g)).sort((a, b) => b.endedAt.localeCompare(a.endedAt)).slice(0, 40);
    const reviews = new Map((await readAll("reviews")).filter(Boolean).map((r) => [r.gameId, r]));
    const s = { Opening: [], Tactics: [], Endgame: [], Conversion: [], "Time Management": [], Resourcefulness: [] };
    const ratings = [], pending = [], puzzles = [];
    for (const g of games) {
        const r = reviews.get(g.id), color = side(g);
        if (!r) { pending.push(g.id); continue; }
        if (r.summary[color].gameRating) ratings.push(r.summary[color].gameRating);
        const score = g.result === "1/2-1/2" ? 50 : (g.result === "1-0") === (color === "white") ? 100 : 0;
        const wins = r.positions.map((p) => (color === "white" ? p.winWhite : 100 - p.winWhite));
        if (Math.max(...wins) >= 80) s.Conversion.push(score);
        if (Math.min(...wins) <= 20) s.Resourcefulness.push(score);
        r.moves.forEach((m, i) => {
            if (m.color !== color || m.forced) return;
            if (m.phase === "opening") s.Opening.push(m.accuracy);
            if (m.phase === "endgame") s.Endgame.push(m.accuracy);
            if (/[x+#]/.test(m.bestSan || "")) s.Tactics.push(m.accuracy);
            if (g.times?.[i - 1] && g.times[i] - g.times[i - 1] < 5000) s["Time Management"].push(m.accuracy);
            if (["mistake", "blunder", "miss"].includes(m.class) && m.bestUci)
                puzzles.push({ key: g.id + ":" + i, fen: r.positions[i].fen, best: m.bestUci, themes: themes(r.positions[i].fen, m.bestUci, m.phase) });
        });
    }
    const w = ratings.map((_, i) => 0.95 ** i);
    const elo = ratings.length ? Math.round(ratings.reduce((t, x, i) => t + x * w[i], 0) / w.reduce((a, b) => a + b) / 10) * 10 : null;
    return {
        games: games.length - pending.length, pending, elo, margin: elo && Math.round(400 / Math.sqrt(ratings.length)), puzzles,
        stats: Object.entries(s).map(([name, a]) => ({ name, score: avg(a), n: a.length }))
    };
};
