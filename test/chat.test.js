const test = require("node:test"), assert = require("node:assert");
const chat = require("../lib/chat");

test("coach chat: local model and fallback", async (t) => {
    const real = global.fetch;
    t.after(() => (global.fetch = real));
    global.fetch = async () => { throw new Error("offline"); };
    assert.match(await chat("a", { fen: "x", note: "Nf6: blunder", moves: [] }), /Basic mode[\s\S]*blunder/);
    global.fetch = async () => ({ ok: true, json: async () => ({ message: { content: "Develop first." } }) });
    assert.strictEqual(await chat("a", { question: "why?" }), "Develop first.");
});
