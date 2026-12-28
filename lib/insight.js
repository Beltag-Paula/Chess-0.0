// What a player should look at: danger, checks, captures, threats and space
const { Chess } = require("chess.js");
const V = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 99 };
module.exports = (fen) => {
    const c = new Chess(fen), me = c.turn(), them = me === "w" ? "b" : "w";
    const moves = c.moves({ verbose: true }), uci = (m) => m.from + m.to;
    const threats = moves.filter((m) => {
        if (m.captured || /[+#]/.test(m.san)) return false;
        const a = new Chess(m.after, { skipValidation: true });
        if (a.attackers(m.to, them).length) return false;
        return a.board().flat().some((p) => p && p.color === them && p.type !== "k" && a.attackers(p.square, me).includes(m.to)
            && (V[p.type] > V[m.piece] || !a.attackers(p.square, them).length));
    });
    const danger = [], space = { you: [], them: [] };
    for (const p of c.board().flat()) {
        if (!p || p.color !== me || p.type === "k") continue;
        const from = c.attackers(p.square, them).find((s) => V[c.get(s).type] < V[p.type] || !c.attackers(p.square, me).length);
        if (from) danger.push(from + p.square);
    }
    for (let i = 0; i < 64; i++) {
        const rank = Math.floor(i / 8) + 1, sq = "abcdefgh"[i % 8] + rank;
        if ((me === "w" ? rank > 4 : rank < 5) && c.attackers(sq, me).length) space.you.push(sq);
        if ((me === "w" ? rank < 5 : rank > 4) && c.attackers(sq, them).length) space.them.push(sq);
    }
    return {
        danger, space, checks: moves.filter((m) => /[+#]/.test(m.san)).map(uci),
        captures: moves.filter((m) => m.captured).map(uci), threats: threats.map(uci)
    };
};
