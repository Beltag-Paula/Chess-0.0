const test = require("node:test"), assert = require("node:assert");
const { collect } = require("../scripts/puzzles"), { convert } = require("../lib/library");

test("library puzzle: filtered, then opponent moves first", () => {
    const out = [];
    collect("x,6k1/5ppp/8/8/8/8/5PPP/3R2K1 b - - 0 1,g8h8 d1d8,800,80,95,900,mate mateIn1,url,", {}, out);
    const p = convert(out[0]);
    assert.strictEqual(p.prev, "g8h8");
    assert.strictEqual(p.best, "d1d8");
});
