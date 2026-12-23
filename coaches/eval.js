// How often does each way of choosing match Kasparov's real move in games the model never trained on?
const fs = require("fs"), path = require("path"), { Chess } = require("chess.js");
const { UciEngine } = require("../lib/uciEngine"), { pick } = require("../lib/style");
(async () => {
    const games = fs.readFileSync(path.join(__dirname, "Kasparov.pgn"), "utf8").split(/(?=\[Event )/).filter((g, i) => i % 10 === 0);
    const engine = await UciEngine.start(), margins = [15, 30, 60], hit = { stockfish: 0, 15: 0, 30: 0, 60: 0 };
    let n = 0;
    for (const g of games) {
        const color = /\[White "Kasparov/.test(g) ? "w" : "b", c = new Chess();
        let last = "";
        for (const san of g.replace(/\[.*?\]|\{[^}]*\}/g, "").replace(/\d+\.+/g, " ").trim().split(/\s+/)) {
            // two middlegame positions per game
            if (c.turn() === color && (c.moveNumber() === 16 || c.moveNumber() === 24) && n < 300) {
                const lines = await engine.analyse(c.fen(), { depth: 14, movetime: 300, multipv: 5 });
                const value = (l) => (l.score.type === "mate" ? Math.sign(l.score.value) * 1e5 : l.score.value);
                const sans = lines.map((l) => new Chess(c.fen()).move({ from: l.pv[0].slice(0, 2), to: l.pv[0].slice(2, 4), promotion: l.pv[0][4] }).san);
                let real;
                try { real = new Chess(c.fen()).move(san).san; } catch { break; }
                n++;
                hit.stockfish += sans[0] === real;
                for (const m of margins) hit[m] += pick(sans.filter((s, i) => value(lines[0]) - value(lines[i]) <= m), c, last) === real;
            }
            try { last = c.move(san).san; } catch { break; }
        }
    }
    console.log(n, Object.entries(hit).map(([k, v]) => `${k}: ${((100 * v) / n).toFixed(1)}%`).join("  "));
    process.exit();
})();
