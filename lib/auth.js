const fs = require("fs"), path = require("path"), crypto = require("crypto"), express = require("express");
const { DATA_DIR } = require("./store");
const FILE = path.join(DATA_DIR, "users.json"), KEY = path.join(DATA_DIR, "secret");
fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(KEY)) fs.writeFileSync(KEY, crypto.randomBytes(32).toString("hex"), { mode: 0o600 });
const secret = fs.readFileSync(KEY, "utf8");
const load = () => { try { return JSON.parse(fs.readFileSync(FILE, "utf8")); } catch (e) { if (e.code === "ENOENT") return {}; throw e; } };
const hash = (pw, salt) => crypto.scryptSync(pw, salt, 32).toString("hex");
const sign = (s) => crypto.createHmac("sha256", secret).update(s).digest("hex");
function register(username, password) {
    const users = load(), name = String(username || "").toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(name) || String(password || "").length < 8) throw new Error("Username: 3-20 letters/digits. Password: 8+ characters.");
    if (Object.hasOwn(users, name)) throw new Error("Username is taken.");
    const salt = crypto.randomBytes(16).toString("hex");
    users[name] = { id: crypto.randomUUID(), salt, hash: hash(password, salt) };
    fs.writeFileSync(FILE, JSON.stringify(users));
    return users[name];
}
const isUser = (id) => Object.values(load()).some((u) => u.id === id);
function userFrom(req) {
    const [, id, exp, mac] = /(?:^|; )session=([\w-]+)\.(\d+)\.(\w+)/.exec(req.headers.cookie || "") || [];
    return mac && mac === sign(`${id}.${exp}`) && +exp > Date.now() ? id : null;
}
const router = express.Router();
const start = (res, id) => {
    const body = `${id}.${Date.now() + 30 * 864e5}`;
    res.cookie("session", `${body}.${sign(body)}`, { httpOnly: true, sameSite: "lax", maxAge: 30 * 864e5, encode: String }).json({ id });
};
router.post("/register", (req, res) => {
    try { start(res, register(req.body?.username, req.body?.password).id); } catch (e) { res.status(400).json({ error: e.message }); }
});
router.post("/login", (req, res) => {
    const users = load(), name = String(req.body?.username || "").toLowerCase();
    const u = Object.hasOwn(users, name) && users[name];
    if (!u || hash(String(req.body.password), u.salt) !== u.hash) return res.status(401).json({ error: "Wrong username or password." });
    start(res, u.id);
});
router.get("/me", (req, res) => res.json({ user: !!userFrom(req) }));
router.post("/logout", (req, res) => res.clearCookie("session").json({}));
module.exports = { router, register, userFrom, isUser };
