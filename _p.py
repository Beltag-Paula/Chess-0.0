s=open('lib/chat.js').read()
i=s.index('const SYSTEM'); j=s.index('const clip'); s=s[:i]+s[j:]
s=s.replace('uses the Claude API when ANTHROPIC_API_KEY is set, otherwise replies with engine facts','a local model through Ollama (no API key). Falls back to engine facts if Ollama is not running')
i=s.index('    const key = process.env'); 
s=s[:i]+r'''    const past = (Array.isArray(body.history) ? body.history.slice(-4) : [])
        .map((h) => `${h.me ? "Player" : "Coach"}: ${clip(h.text, 500)}`).join("\n");
    try {
        const r = await fetch(`${process.env.OLLAMA_URL || "http://127.0.0.1:11434"}/api/chat`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ model: process.env.COACH_MODEL || "kasparov-coach", stream: false,
                messages: [{ role: "user", content: `${facts}\n\nEarlier chat:\n${past}\n\nQuestion: ${clip(body.question, 500)}` }] }),
            signal: AbortSignal.timeout(180000)
        });
        if (!r.ok) throw new Error(`Ollama answered ${r.status}`);
        return (await r.json()).message.content;
    } catch (e) {
        console.error("Coach model:", e.message);
        return `Basic mode: the local model is not available (is Ollama running, and was kasparov-coach created?).\n${facts.split("\n").slice(1).join("\n")}`;
    }
};
'''
open('lib/chat.js','w').write(s)
t=open('test/chat.test.js').read()
i=t.index('test("coach'); t=t[:i]+'''test("coach chat: local model, and basic mode when it is off", async (t) => {
    const real = global.fetch;
    t.after(() => (global.fetch = real));
    global.fetch = async () => { throw new Error("offline"); };
    assert.match(await chat("a", { fen: "x", note: "Nf6: blunder", moves: [] }), /Basic mode[\\s\\S]*blunder/);
    global.fetch = async () => ({ ok: true, json: async () => ({ message: { content: "Develop first." } }) });
    assert.strictEqual(await chat("a", { question: "why?" }), "Develop first.");
});
'''
open('test/chat.test.js','w').write(t)
