const fs = require("fs/promises"), path = require("path"), { Chess } = require("chess.js");
const { DATA_DIR } = require("./store");
const avg = (a) => (a.length ? Math.round(a.reduce((s, x) => s + x, 0) / a.length) : null);
const readAll = async (d) => {
    const dir = path.join(DATA_DIR, d), names = await fs.readdir(dir).catch(() => []);
    return Promise.all(names.filter((n) => n.endsWith(".json"))
        .map((n) => fs.readFile(path.join(dir, n), "utf8").then(JSON.parse).catch(() => null)));
};
const { ideas } = require("./explain");
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 99 };
const DIRS = { b: [[1,1],[1,-1],[-1,1],[-1,-1]], r: [[1,0],[-1,0],[0,1],[0,-1]] };
DIRS.q = [...DIRS.b, ...DIRS.r];
function themes(fen, uci, phase) {
    const c = new Chess(fen), check = c.isCheck(), m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    const enemy = m.color === "w" ? "b" : "w";
    const hits = c.board().flat().filter((s) => s && s.color === enemy && c.attackers(s.square, m.color).includes(m.to));
    const t = [phase[0].toUpperCase() + phase.slice(1)];
    const add = (cond, name) => cond && !t.includes(name) && t.push(name);
    add(c.isCheckmate(), "Mate");
    add(hits.filter((s) => VAL[s.type] > 1).length > 1, "Fork");
    for (const [dx, dy] of DIRS[m.piece] || []) {
        const seen = [];
        for (let x = m.to.charCodeAt(0) + dx, y = +m.to[1] + dy; x >= 97 && x <= 104 && y >= 1 && y <= 8 && seen.length < 2; x += dx, y += dy) {
            const p = c.get(String.fromCharCode(x) + y);
            if (p) seen.push(p);
        }
        const [a, b] = seen;
        if (a?.color !== enemy || b?.color !== enemy) continue;
        add(VAL[b.type] > VAL[a.type], "Pin");
        add(VAL[a.type] > VAL[b.type] && VAL[b.type] > 1, "Skewer");
    }
    add(m.captured && !new Chess(m.after).attackers(m.to, enemy).length, "Hanging piece");
    add(c.attackers(m.to, enemy).length && VAL[m.piece] > (VAL[m.captured] || 0) + 1 && m.piece !== "k", "Sacrifice");
    add(m.captured, "Capture");
    add(c.isCheck(), "Check");
    add(check, "Defence");
    add(m.promotion, "Promotion");
    add(/[kq]/.test(m.flags), "Castling");
    add("nb".includes(m.piece) && "18".includes(m.from[1]), "Development");
    add(phase !== "endgame" && /[de][45]/.test(m.to), "Centre control");
    add(phase === "endgame" && m.piece === "k", "King activity");
    add(phase === "endgame" && m.piece === "p", "Pawn play");
    add(!m.captured && !c.isCheck(), "Quiet move");
    return t;
}
const OPENINGS = Object.entries({ "e4 c5": "Sicilian", "e4 e6": "French", "e4 c6": "Caro-Kann", "e4 d5": "Scandinavian", "e4 d6": "Pirc", "e4 g6": "Modern", "e4 Nf6": "Alekhine",
    "e4 e5 Nf3 Nc6 Bb5": "Ruy Lopez", "e4 e5 Nf3 Nc6 Bc4": "Italian", "e4 e5 Nf3 Nc6 d4": "Scotch", "e4 e5 Nf3 Nf6": "Petrov", "e4 e5 Nf3 d6": "Philidor", "e4 e5 Bc4": "Bishop's Opening", "e4 e5 Nc3": "Vienna", "e4 e5 f4": "King's Gambit", "e4 e5": "Other 1.e4 e5",
    "d4 d5 c4": "Queen's Gambit", "d4 d5 Bf4": "London", "d4 Nf6 Bf4": "London", "d4 Nf6 c4 g6": "King's Indian / Grünfeld", "d4 Nf6 c4 e6": "Nimzo / Queen's Indian", "d4 f5": "Dutch", "d4": "Other 1.d4", "c4": "English", "Nf3": "Réti", "e4": "Other 1.e4" }).sort((a, b) => b[0].length - a[0].length);
const logit = (p) => Math.log10(Math.min(0.98, Math.max(0.02, p / 100)) / (1 - Math.min(0.98, Math.max(0.02, p / 100))));
module.exports = async (id) => {
    const side = (g) => ["white", "black"].find((c) => g?.[c]?.playerId === id);
    const games = (await readAll("games")).filter((g) => g && side(g)).sort((a, b) => b.endedAt.localeCompare(a.endedAt)).slice(0, 100);
    const reviews = new Map((await readAll("reviews")).filter(Boolean).map((r) => [r.gameId, r]));
    const s = { Opening: [], Tactics: [], Endgame: [], Conversion: [], "Time Management": [], Resourcefulness: [] };
    const ratings = [], pending = [], puzzles = [], byTheme = {}, causes = {}, causeGames = {}, order = [], openings = {}, all = [];
    for (const g of games) {
        const r = reviews.get(g.id), color = side(g);
        if (!r) { pending.push(g.id); continue; }
        order.push(g.id);
        if (r.summary[color].gameRating) ratings.push(r.summary[color].gameRating);
        const score = g.result === "1/2-1/2" ? 50 : (g.result === "1-0") === (color === "white") ? 100 : 0;
        const line = r.moves.slice(0, 8).map((m) => m.san).join(" ") + " ";
        const opening = `${color}: ${OPENINGS.find(([k]) => line.startsWith(k + " "))?.[1] || "Other"}`;
        const o = (openings[opening] ||= { name: opening, games: 0, win: 0, draw: 0, loss: 0 });
        o.games++;
        o[score === 100 ? "win" : score === 50 ? "draw" : "loss"]++;
        const wins = r.positions.map((p) => (color === "white" ? p.winWhite : 100 - p.winWhite));
        if (Math.max(...wins) >= 80) s.Conversion.push(score);
        if (Math.min(...wins) <= 20) s.Resourcefulness.push(score);
        r.moves.forEach((m, i) => {
            if (m.color !== color || m.forced) return;
            all.push(m.accuracy);
            const bestThemes = m.bestUci ? themes(r.positions[i].fen, m.bestUci, m.phase) : [];
            bestThemes.forEach((t) => (byTheme[t] ||= []).push(m.accuracy >= 90 ? 100 : 0));
            if (m.phase === "opening") s.Opening.push(m.accuracy);
            if (m.phase === "endgame") s.Endgame.push(m.accuracy);
            if (/[x+#]/.test(m.bestSan || "")) s.Tactics.push(m.accuracy);
            if (g.times?.[i - 1] && g.times[i] - g.times[i - 1] < 5000) s["Time Management"].push(m.accuracy);
            if (["mistake", "blunder", "miss"].includes(m.class) && m.bestUci)
                {
                const fen = r.positions[i].fen, c = new Chess(fen), reply = r.moves[i + 1]?.bestUci;
                const best = c.move({ from: m.bestUci.slice(0, 2), to: m.bestUci.slice(2, 4), promotion: m.bestUci[4] });
                const why = ideas({ c, m: best }).join(", ") || "improves your position and limits the opponent's replies";
                puzzles.push({ prev: r.moves[i - 1]?.uci, prevFen: r.positions[i - 1]?.fen, played: m.uci, playedSan: m.san, key: g.id + ":" + i, fen, best: m.bestUci, themes: bestThemes, why: `${best.san}: ${why}.`, was: m.explain || "" });
                const after = reply ? themes(r.positions[i + 1].fen, reply, m.phase) : [];
                const cause = after.includes("Mate") ? "Allowing mate" : after.includes("Fork") ? "Allowing forks"
                    : after.includes("Capture") ? "Leaving material to be taken" : bestThemes.includes("Capture") ? "Missing a capture" : "Positional or planning errors";
                causes[cause] = (causes[cause] || 0) + 1;
                puzzles.at(-1).cause = cause;
                (causeGames[cause] ||= []).push(order.length - 1);
            }
        });
    }
    const w = ratings.map((_, i) => 0.95 ** i);
    const elo = ratings.length ? Math.round(ratings.reduce((t, x, i) => t + x * w[i], 0) / w.reduce((a, b) => a + b) / 10) * 10 : null;
    const recent = games.filter((g) => reviews.has(g.id)).map((g) => {
        const color = side(g), outcome = g.result === "1/2-1/2" ? "draw" : (g.result === "1-0") === (color === "white") ? "win" : "loss";
        return { id: g.id, date: g.endedAt.slice(0, 10), color, outcome, reason: g.reason, opponent: g[color === "white" ? "black" : "white"].name };
    });
    const overall = avg(all);
    // Estimate relative to the player's own overall level, not a measured rating
    const eloFor = (score, n) => (elo && n >= 5 ? Math.round((elo + Math.max(-400, Math.min(400, 400 * (logit(score) - logit(base))))) / 10) * 10 : null);
    let base = overall;
    const skills = Object.entries(s).map(([name, a]) => ({ name, score: avg(a), n: a.length, elo: ["Conversion", "Resourcefulness"].includes(name) ? null : eloFor(avg(a), a.length) }));
    base = avg(Object.values(byTheme).flat());
    const themeStats = Object.entries(byTheme).filter(([, a]) => a.length >= 5).map(([name, a]) => ({ name, score: avg(a), n: a.length, elo: eloFor(avg(a), a.length) }));
    // errors per game: newest 10 analysed games against the 10 before them
    const rate = (c, from) => +(causeGames[c].filter((i) => i >= from && i < from + 10).length / Math.min(10, order.length - from)).toFixed(1);
    const lessons = Object.entries(causes).sort((a, b) => b[1] - a[1]).map(([cause, count]) => ({ cause, count, recent: rate(cause, 0), before: order.length >= 20 ? rate(cause, 10) : null }));
    return {
        lessons, recent, themeStats, causes: Object.entries(causes).sort((a, b) => b[1] - a[1]), openings: Object.values(openings).sort((a, b) => b.games - a.games),
        games: games.length - pending.length, pending, elo, margin: elo && Math.round(400 / Math.sqrt(ratings.length)), puzzles,
        stats: skills
    };
};
