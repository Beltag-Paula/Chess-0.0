// Coach chat: uses a local Ollama model, or replies with engine facts if none is running
const { played } = require("./kasparov");
const clip = (v, n = 1200) => String(v || "").slice(0, n);
const hits = new Map();
module.exports = async function chat(userId, body) {
    const recent = (hits.get(userId) || []).filter((t) => t > Date.now() - 600000);
    if (recent.length >= 30) throw new Error("Too many questions. Wait a few minutes.");
    hits.set(userId, [...recent, Date.now()]);
    const moves = Array.isArray(body.moves) ? body.moves.slice(0, 24).map((m) => clip(m, 8)) : null;
    const his = !body.puzzle && moves ? played(moves) : "";
    const facts = [`Position (FEN): ${clip(body.fen, 100)}`, `Board note: ${clip(body.note)}`, `Engine lines: ${clip(body.lines)}`,
        his && `Kasparov's recorded choices from this move order: ${his}`, body.puzzle && "The player is solving a puzzle."].filter(Boolean).join("\n");
    const past = (Array.isArray(body.history) ? body.history.slice(-6) : [])
        .map((h) => ({ role: h.me ? "user" : "assistant", content: clip(h.text, 600) }));
    // A free local model served by Ollama: no API key, nothing leaves this computer
    try {
        const r = await fetch(`${process.env.OLLAMA_URL || "http://127.0.0.1:11434"}/api/chat`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ model: process.env.COACH_MODEL || "kasparov-coach", stream: false,
                messages: [...past, { role: "user", content: `${facts}\n\nQuestion: ${clip(body.question, 500)}` }] }),
            signal: AbortSignal.timeout(180000)
        });
        if (!r.ok) throw new Error(`Ollama answered ${r.status}`);
        return (await r.json()).message.content;
    } catch (e) {
        console.error("Coach model:", e.message);
        return `Basic mode (the local model is not available).\n${facts.split("\n").slice(1).join("\n")}`;
    }
};
