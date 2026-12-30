// Builds puzzles/library.json from the Lichess puzzle database (CC0): npm run puzzles
const fs = require("fs"), path = require("path"), zlib = require("zlib"), readline = require("readline"), { Readable } = require("stream");
const URL_ = "https://database.lichess.org/lichess_db_puzzle.csv.zst";
const band = (r) => (r < 1200 ? 0 : r < 1900 ? 1 : 2);
function collect(line, buckets, out) {
    const [id, fen, moves, rating, , popularity, plays, themes] = line.split(",");
    if (!themes || !(+popularity >= 85) || +plays < 300) return;
    let wanted = false;
    for (const t of themes.split(" ")) {
        const key = t + band(+rating);
        if ((buckets[key] || 0) < 40) { buckets[key] = (buckets[key] || 0) + 1; wanted = true; }
    }
    if (wanted) out.push({ id, fen, moves: moves.split(" "), rating: +rating, themes: themes.split(" ") });
}
async function main() {
    if (!zlib.createZstdDecompress) throw new Error("Please update Node.js to version 22.15 or newer.");
    const res = await fetch(URL_);
    if (!res.ok) throw new Error(`Download failed: ${res.status}`);
    const lines = readline.createInterface({ input: Readable.fromWeb(res.body).pipe(zlib.createZstdDecompress()), crlfDelay: Infinity });
    const buckets = {}, out = [];
    let n = 0;
    for await (const line of lines) {
        collect(line, buckets, out);
        if (++n % 200000 === 0) console.log(`${n} read, ${out.length} kept`);
        if (n >= 1500000) break;
    }
    fs.writeFileSync(path.join(__dirname, "..", "puzzles", "library.json"), JSON.stringify(out));
    console.log(`Saved ${out.length} puzzles.`);
}
module.exports = { collect };
if (require.main === module) main().then(() => process.exit(), (e) => { console.error(e.message); process.exit(1); });
