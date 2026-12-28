const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), os = require("os"), path = require("path");
const { spawn } = require("child_process");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "chess-"));
process.env.DATA_DIR = dir;
const PORT = 3999, url = `http://localhost:${PORT}`;

test("account, analysis, profile and analysis board", { timeout: 120000 }, async (t) => {
    const server = spawn("node", ["server.js"], { cwd: path.join(__dirname, ".."), env: { ...process.env, PORT } });
    t.after(() => server.kill());
    await new Promise((ok) => server.stdout.once("data", ok));
    const post = (p, body) => fetch(url + p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const creds = { username: "testplayer", password: "test1234" };
    const reg = await post("/api/auth/register", creds);
    assert.equal(reg.status, 200);
    const { id } = await reg.json(), cookie = reg.headers.get("set-cookie").split(";")[0];
    assert.equal((await post("/api/auth/register", creds)).status, 400);
    assert.equal((await post("/api/auth/login", { ...creds, password: "wrongpass" })).status, 401);
    assert.equal((await post("/api/auth/login", creds)).status, 200);

    // Black (the test account) walks into Scholar's mate
    const store = require("../lib/store"), gameId = require("crypto").randomUUID();
    await store.saveGame({ id: gameId, version: 1, mode: "player", endedAt: new Date().toISOString(),
        startFen: new (require("chess.js").Chess)().fen(), white: { name: "rival" }, black: { name: "testplayer", playerId: id },
        result: "1-0", reason: "checkmate", moves: "e2e4 e7e5 f1c4 b8c6 d1h5 g8f6 h5f7".split(" ") });
    const review = await require("../lib/reviewService").getReview(gameId, () => {});
    assert.equal(review.moves[5].class, "blunder");
    assert.match(review.moves[5].explain, /Qxf7#/);

    assert.equal((await fetch(`${url}/api/profile/${id}`)).status, 401);
    const { allowReview } = require("../lib/guest");
    assert.deepEqual(["a", "b", "c", "a", "d"].map((g) => allowReview("1.2.3.4", g)), [true, true, true, true, false]);
    const profile = await (await fetch(`${url}/api/profile/me`, { headers: { cookie } })).json();
    assert.equal(profile.games, 1);
    assert.ok(profile.puzzles.length >= 1);

    const lab = await (await fetch(`${url}/api/lab?` + new URLSearchParams({ fen: review.positions[6].fen }), { headers: { cookie } })).json();
    assert.equal(lab.lines[0].uci, "h5f7");
    for (const p of ["/profile", "/analysis", "/account", "/public/identity.js", "/public/imgPieces/whiteKing.svg"])
        assert.equal((await fetch(url + p, { headers: { cookie } })).status, 200, p);
    assert.equal((await fetch(url + "/coach", { redirect: "manual" })).status, 302);
});
