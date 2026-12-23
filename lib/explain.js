const { Chess } = require("chess.js");
const NAME = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 99 };
const play = (fen, uci) => {
    try {
        const c = new Chess(fen);
        return { c, m: c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }) };
    } catch { return null; }
};
// What a move does, in words
function ideas({ c, m }) {
    const out = [];
    if (c.isCheckmate()) return ["delivers checkmate"];
    if (m.captured) out.push(`captures the ${NAME[m.captured]} on ${m.to}`);
    if (c.isCheck()) out.push("gives check");
    const hit = c.board().flat().filter((s) => s && s.color !== m.color && c.attackers(s.square, m.color).includes(m.to)
        && (VAL[s.type] > VAL[m.piece] || !c.attackers(s.square, s.color).length));
    if (hit.length > 1) out.push(`forks the ${hit.map((s) => NAME[s.type]).join(" and ")}`);
    else if (hit.length) out.push(`attacks the ${NAME[hit[0].type]} on ${hit[0].square}`);
    if (/[kq]/.test(m.flags)) out.push("castles the king to safety");
    else if ("nb".includes(m.piece) && "18".includes(m.from[1])) out.push("develops a piece");
    else if (/[de][45]/.test(m.to)) out.push("fights for the centre");
    if (m.promotion) out.push("promotes the pawn");
    return out;
}
module.exports = (review) => {
    review.moves.forEach((mv, i) => {
        const fen = review.positions[i].fen, did = play(fen, mv.uci);
        if (!did) return;
        const text = [], mine = ideas(did);
        if (mine.length) text.push(`${mv.san} ${mine.join(", ")}.`);
        if (["inaccuracy", "mistake", "blunder", "miss"].includes(mv.class)) {
            const next = review.moves[i + 1];
            const reply = next?.bestUci && play(review.positions[i + 1].fen, next.bestUci);
            if (reply) text.push(`It allows ${reply.m.san}${ideas(reply).length ? ", which " + ideas(reply).join(" and ") : ""}.`);
            const best = mv.bestUci && play(fen, mv.bestUci);
            if (best) text.push(`${best.m.san} was stronger${ideas(best).length ? ": it " + ideas(best).join(" and ") : ""}.`);
        }
        const w = (n) => (mv.color === "white" ? n : 100 - n);
        const a = w(review.positions[i].winWhite), b = w(review.positions[i + 1].winWhite);
        if (a - b >= 5) text.push(`Winning chances fell from ${Math.round(a)}% to ${Math.round(b)}%.`);
        mv.explain = text.join(" ");
    });
    return review;
};
module.exports.ideas = ideas;
