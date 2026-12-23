const test = require("node:test"), assert = require("node:assert");
const { turn } = require("../lib/coach");

test("coach flags a blunder and replies", { timeout: 60000 }, async () => {
    const fen = "r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3";
    const t = await turn({ fen, move: "g8f6", history: [] });
    assert.strictEqual(t.verdict, "Blunder");
    assert.match(t.comment, /Qxf7#/);
    assert.ok(t.reply);
    setImmediate(() => process.exit(0)); // the engine stays open for the next turn
});
