const { Chess } = require("chess.js"), { UciEngine } = require("./uciEngine");
let engine, queue = Promise.resolve();
module.exports = async (req, res) => {
    let c;
    try {
        c = new Chess(req.query.fen);
        const m = req.query.move;
        if (m) c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: "q" });
    } catch { return res.status(400).end(); }
    const fen = c.fen(), sign = c.turn() === "w" ? 1 : -1;
    const job = queue.then(async () => {
        if (c.isGameOver() || res.destroyed) return []; // skip requests the page has abandoned
        if (!engine || engine.dead) engine = await UciEngine.start();
        return engine.analyse(fen, { depth: 18, movetime: 700, multipv: 3 });
    });
    queue = job.catch(() => {});
    try {
        const lines = (await job).map((l) => {
            const t = new Chess(fen), v = l.score.value * sign, mate = l.score.type === "mate";
            const san = l.pv.slice(0, 8).map((u) => t.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san).join(" ");
            return { uci: l.pv[0], san, eval: mate ? "M" + v : (v / 100).toFixed(2), win: mate ? (v > 0 ? 100 : 0) : 100 / (1 + Math.exp(-v / 270)) };
        });
        res.json({ fen, lines, check: c.inCheck(), legal: c.moves({ verbose: true }).map((m) => m.from + m.to) });
    } catch (e) { console.error(e.message); res.status(500).end(); }
};
