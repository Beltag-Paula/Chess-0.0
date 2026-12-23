// Opening book and statistics built from coaches/Kasparov.pgn
const fs = require("fs"), path = require("path");
const ECO = [["B80", "B99", "Sicilian Najdorf / Scheveningen"], ["B20", "B79", "Other Sicilians"], ["E60", "E99", "King's Indian"], ["D70", "D99", "Grünfeld"], ["D30", "D69", "Queen's Gambit"], ["C60", "C99", "Ruy Lopez"], ["C44", "C45", "Scotch"], ["E12", "E19", "Queen's Indian"], ["E20", "E59", "Nimzo-Indian"]];
let cache;
function load() {
    if (cache) return cache;
    const examples = new Map(), book = new Map(), stats = { white: {}, black: {} };
    let games = 0;
    for (const g of fs.readFileSync(path.join(__dirname, "..", "coaches", "Kasparov.pgn"), "utf8").split(/(?=\[Event )/)) {
        const tag = (n) => new RegExp(`\\[${n} "([^"]*)"`).exec(g)?.[1] || "";
        const color = tag("White").startsWith("Kasparov") ? "white" : tag("Black").startsWith("Kasparov") ? "black" : null;
        if (!color) continue;
        games++;
        const eco = tag("ECO").slice(0, 3), name = ECO.find(([a, b]) => eco >= a && eco <= b)?.[2] || "Other";
        const res = tag("Result"), o = (stats[color][name] ||= { name, games: 0, points: 0 });
        o.games++;
        o.points += res === "1/2-1/2" ? 0.5 : (res === "1-0") === (color === "white") ? 1 : 0;
        const moves = g.replace(/\[.*?\]|\{[^}]*\}/g, "").replace(/\d+\.+/g, " ").trim().split(/\s+/).slice(0, 40);
        moves.forEach((san, i) => {
            if ((i % 2 === 0) !== (color === "white")) return;
            const key = moves.slice(0, i).join(" "), seen = book.get(key) || {};
            seen[san] = (seen[san] || 0) + 1;
            book.set(key, seen);
            // remember one game for each choice, preferring one he won
            const won = res === (color === "white" ? "1-0" : "0-1"), id = key + "|" + san;
            if (!examples.get(id)?.won) examples.set(id, { won, text: `against ${tag(color === "white" ? "Black" : "White").split(",")[0]} in ${tag("Date").slice(0, 4)}${won ? ", and won" : ""}` });
        });
    }
    const top = (c) => Object.values(stats[c]).filter((o) => o.name !== "Other").sort((a, b) => b.games - a.games).slice(0, 4)
        .map((o) => ({ name: o.name, games: o.games, score: Math.round((100 * o.points) / o.games) }));
    return (cache = { examples, book, games, white: top("white"), black: top("black") });
}
// A move he played at least twice from this exact move order, weighted by frequency
function bookMove(history) {
    const options = Object.entries(load().book.get(history.join(" ")) || {}).filter(([, n]) => n >= (history.length < 16 ? 3 : 1));
    // squared weights: he mostly gets his main lines
    let pick = Math.random() * options.reduce((t, [, n]) => t + n * n, 0);
    return options.find(([, n]) => (pick -= n * n) < 0)?.[0] || null;
}
const summary = () => { const { games, white, black } = load(); return { games, white, black }; };
const played = (history) => Object.entries(load().book.get(history.join(" ")) || {}).sort((a, b) => b[1] - a[1]).slice(0, 3)
    .map(([san]) => san).join(", ");
function memory(history, san) {
    const key = history.join(" "), n = load().book.get(key)?.[san];
    return n ? `${san} is from Kasparov’s games: he chose it ${n} times from this move order, for example ${load().examples.get(key + "|" + san).text}.` : "";
}
let positions;
// The same position reached by any move order, up to move 30 of any of his games
function recall(fen) {
    const file = path.join(__dirname, "..", "coaches", "book.json");
    positions ||= fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
    const [san, n] = Object.entries(positions[fen.split(" ").slice(0, 2).join(" ")] || {}).sort((a, b) => b[1] - a[1])[0] || [];
    return san ? { san, n } : null;
}
module.exports = { recall, memory, played, bookMove, summary };
