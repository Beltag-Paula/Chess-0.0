const crypto = require("crypto"), { Chess } = require("chess.js");
const store = require("./store"), { getReview } = require("./reviewService");
const jobs = new Map();

async function get(url) {
    const r = await fetch(url, { headers: { "User-Agent": "chess-clone-import" }, signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error(r.status === 404 ? "Chess.com user not found." : `Chess.com answered ${r.status}.`);
    return r.json();
}
const secs = (s) => s.split(":").reduce((t, x) => t * 60 + +x, 0);
function convert(g, username, playerId) {
    const c = new Chess();
    c.loadPgn(g.pgn);
    const history = c.history({ verbose: true });
    if (!history.length) return null;
    const clocks = new Map(c.getComments().map((x) => [x.fen, /%clk ([\d:.]+)/.exec(x.comment)?.[1]]));
    const [base, inc = 0] = g.time_control.split("+").map(Number), left = { w: base, b: base };
    let t = 1;
    const times = history.map((m) => {
        const clk = clocks.get(m.after);
        if (!clk) return (t += 60000); // no clock: never counted as a fast move
        t += Math.max(1, (left[m.color] + Number(inc) - secs(clk)) * 1000);
        left[m.color] = secs(clk);
        return Math.round(t);
    });
    const h = crypto.createHash("sha256").update(playerId + g.url).digest("hex");
    const side = (p) => ({ name: p.username, ...(p.username.toLowerCase() === username && { playerId }) });
    return {
        id: [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20, 32)].join("-"),
        version: 1, mode: "player", endedAt: new Date(g.end_time * 1000).toISOString(),
        startFen: new Chess().fen(), white: side(g.white), black: side(g.black), times,
        result: g.white.result === "win" ? "1-0" : g.black.result === "win" ? "0-1" : "1/2-1/2",
        reason: g.white.result === "win" ? g.black.result : g.white.result,
        moves: history.map((m) => m.from + m.to + (m.promotion || ""))
    };
}
async function run(job, username, playerId, type) {
    const { archives } = await get(`https://api.chess.com/pub/player/${username}/games`+"/archives");
    const found = [];
    for (const url of archives.reverse()) {
        const { games } = await get(url);
        found.push(...games.reverse().filter((g) => g.rules === "chess" && g.pgn && (!type || g.time_class === type)));
        if (found.length >= 100) break;
    }
    const list = found.slice(0, 100);
    job.total = list.length;
    for (const raw of list) {
        try {
            const game = convert(raw, username, playerId);
            if (!game) throw new Error("empty game");
            await store.saveGame(game);
            await getReview(game.id, () => {});
        } catch (e) {
            job.failed++;
            job.lastError = e.message;
        }
        job.done++;
    }
}
function start(user, playerId, type) {
    const username = String(user || "").trim().toLowerCase();
    if (!/^[\w-]{2,30}$/.test(username)) throw new Error("Invalid Chess.com username.");
    if (jobs.get(playerId)?.running) throw new Error("An import is already running.");
    const job = { running: true, total: 0, done: 0, failed: 0 };
    jobs.set(playerId, job);
    job.promise = run(job, username, playerId, type)
        .catch((e) => (job.error = e.message))
        .finally(() => (job.running = false));
    return job;
}
const status = (id) => { const { promise, ...s } = jobs.get(id) || {}; return s; };
module.exports = { start, status, convert };
