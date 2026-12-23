const test = require("node:test"), assert = require("node:assert");
const { convert } = require("../lib/importer");

test("converts a Chess.com game with clocks", () => {
    const g = convert({
        url: "https://www.chess.com/game/live/1", end_time: 1700000000, time_control: "180",
        white: { username: "Me", result: "win" }, black: { username: "you", result: "resigned" },
        pgn: "1. e4 {[%clk 0:02:58]} 1... e5 {[%clk 0:02:50]} 2. Nf3 {[%clk 0:02:40]} 1-0"
    }, "me", "id");
    assert.deepStrictEqual(g.moves, ["e2e4", "e7e5", "g1f3"]);
    assert.strictEqual(g.result, "1-0");
    assert.strictEqual(g.white.playerId, "id");
    assert.strictEqual(g.times[2] - g.times[1], 18000);
});
