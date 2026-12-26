// One turn against the coach: judge the player's move, then answer it
const { Chess } = require("chess.js"), { UciEngine } = require("./uciEngine");
const { ideas } = require("./explain"), { bookMove, memory, recall } = require("./kasparov");
let engine, queue = Promise.resolve();
function analyse(fen, multipv = 3) {
    const job = queue.then(async () => {
        if (!engine || engine.dead) engine = await UciEngine.start();
        return engine.analyse(fen, { depth: 16, movetime: 600, multipv });
    });
    queue = job.catch(() => {});
    return job;
}
const parts = (u) => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || "q" });
const win = (l) => (l.score.type === "mate" ? (l.score.value > 0 ? 100 : 0) : 100 / (1 + Math.exp(-l.score.value / 270)));
const describe = (fen, uci) => {
    const c = new Chess(fen), m = c.move(parts(uci)), why = ideas({ c, m });
    return { c, m, text: why.length ? why.join(" and ") : "" };
};
// The idea behind well-known openings, longest move sequence first
const PLANS = [["e4 c5", "The Sicilian. Black refuses symmetry and plays to win. If you allow it, Black gets the initiative, so develop fast."],
    ["e4 e5 Nf3 Nc6 Bb5", "The Ruy Lopez. Long pressure on the centre. Patience, but never passivity."],
    ["e4 e5", "An open fight. Every tempo counts: pieces out, king safe."],
    ["d4 Nf6 c4 g6", "Black lets White take the centre, then strikes at it. Build it carefully or it becomes a target."],
    ["d4 d5 c4", "The Queen's Gambit. The c-pawn challenges the centre. Ask who will control e4."],
    ["e4", "The centre is claimed. Now support it with pieces, not with more pawn moves."],
    ["d4", "A strategic battle begins. Know your pawn break before you need it."]];
// What the player should think about now
function task(game) {
    const me = game.turn(), rank = me === "w" ? "1" : "8";
    if (game.isCheck()) return "You are in check. Do not just escape: find the escape that leaves your pieces working.";
    const home = ["b", "c", "f", "g"].filter((f) => ["n", "b"].includes(game.get(f + rank)?.type) && game.get(f + rank).color === me).length;
    if (game.moveNumber() > 7 && game.get("e" + rank)?.type === "k") return "Your king is still in the centre. That is an invitation to me. Deal with it.";
    if (game.moveNumber() < 15 && home) return "You still have pieces asleep. Bring one out with a threat if you can.";
    return "Before you move: what do I threaten? Then: which of your pieces is doing nothing?";
}
// Step-by-step lines that show why a move was worse than the engine's choice
const material = (fen, color) => new Chess(fen).board().flat().reduce((t, p) => t + (p ? ({ p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 })[p.type] * (p.color === color ? 1 : -1) : 0), 0);
function explanation(fen, move, replyPv, bestPv) {
    const color = fen.split(" ")[1];
    const line = (pv) => {
        let at = fen;
        return pv.slice(0, 6).map((uci, i) => {
            const d = describe(at, uci);
            at = d.c.fen();
            return { uci, fen: at, text: `${i % 2 ? "I answer" : "You play"} ${d.m.san}${d.text ? `: it ${d.text}` : ""}.` };
        });
    };
    const bad = line([move, ...replyPv]), good = line(bestPv);
    const end = bad.at(-1).fen, lost = material(fen, color) - material(end, color);
    const why = new Chess(end).isCheckmate() ? "This line ends with you checkmated."
        : lost > 0 ? `Follow the line: you end up ${lost} point${lost > 1 ? "s" : ""} of material down.`
        : "No material falls at once. The cost is position: I get the more active game.";
    return { fen, played: move, better: bestPv[0], why, bad, good };
}
async function turn({ fen, move, history = [], level }) {
    const game = new Chess(fen);
    const sans = history.slice(0, 200).map(String);
    let comment = "", verdict = "", mine = null, review = null;
    if (move) {
        const before = await analyse(fen), you = describe(fen, move);
        mine = you.m;
        game.move(parts(move));
        const after = game.isGameOver() ? [] : await analyse(game.fen());
        // "after" is scored for the opponent, so flip it
        const now = game.isCheckmate() ? 100 : after.length ? 100 - win(after[0]) : 50;
        const drop = Math.max(0, win(before[0]) - now);
        const best = describe(fen, before[0].pv[0]);
        verdict = best.m.lan === mine.lan || drop < 3 ? "Excellent" : drop < 8 ? "Good" : drop < 15 ? "Inaccuracy" : drop < 25 ? "Mistake" : "Blunder";
        const voice = { Excellent: "Keep the initiative.", Good: "Playable, but ask whether you could demand more.", Inaccuracy: "Too passive. Every move needs a purpose.", Mistake: "No. You did not ask what your opponent wants.", Blunder: "Stop. Check every forcing reply before you touch a piece." }[verdict];
        comment = `${mine.san}: ${verdict}. ${voice} ${you.text ? `Your move ${you.text}. ` : ""}`;
        if (drop >= 8) {
            if (after.length) {
                const threat = describe(game.fen(), after[0].pv[0]);
                comment += `But now I have ${threat.m.san}${threat.text ? `, which ${threat.text}` : ""}. `;
            }
            comment += `Better was ${best.m.san}${best.text ? `: it ${best.text}` : ""}. Take it back and try it.`;
        }
        if (verdict !== "Excellent") review = explanation(fen, move, after[0]?.pv || [], before[0].pv);
        sans.push(mine.san);
    }
    const userFen = game.fen();
    let reply = null, hint = null, winWhite = game.isCheckmate() ? (game.turn() === "w" ? 0 : 100) : 50;
    if (!game.isGameOver()) {
        const lines = await analyse(userFen, 5);
        const legal = game.moves();
        let san = bookMove(sans), story = san && memory(sans, san) && sans.length > 7 ? "This is preparation: I know this ground." : "";
        const seen = !san && level === "full" && recall(userFen);
        if (seen && legal.includes(seen.san)) {
            san = seen.san;
            story = "This position is familiar from his games.";
        }
        if (!san && level === "beginner" && Math.random() < 0.3) san = legal[Math.floor(Math.random() * legal.length)];
        if (!san) {
            const margin = level === "full" ? 60 : 150;
            const near = lines.filter((l) => win(lines[0]) - win(l) <= margin / 10).map((l) => describe(userFen, l.pv[0]).m.san);
                        // measured on unseen games: the engine's first choice matches his moves most often (coaches/eval.js)
            san = level === "full" ? near[0] : near[Math.floor(Math.random() * near.length)];
        }
        const m = game.move(san);
        reply = { san: m.san, uci: m.from + m.to + (m.promotion || "") };
        const line = [...sans, m.san].join(" ") + " ";
        const plan = sans.length < 8 && PLANS.find(([k]) => line.startsWith(k + " "));
        const why = ideas({ c: game, m }).join(" and ") || "improves my position and waits for your weakness";
        comment += `${comment ? "\n\n" : ""}I play ${m.san}. ${plan ? plan[1] : `It ${why}.`}${story ? " " + story : ""}`;
        if (!game.isGameOver()) comment += `\n${task(game)}`;
        if (!game.isGameOver()) {
            const next = await analyse(game.fen());
            hint = next[0].pv[0];
            winWhite = game.turn() === "w" ? win(next[0]) : 100 - win(next[0]);
        } else if (game.isCheckmate()) winWhite = game.turn() === "w" ? 0 : 100;
    }
    return { review, comment, verdict, userFen, fen: game.fen(), reply, hint, winWhite, mySan: mine?.san, over: game.isGameOver() };
}
module.exports = { turn };
