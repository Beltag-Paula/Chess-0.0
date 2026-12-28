(async () => {
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  for (let i = 0; i < 40 && !list.length; i++) await new Promise((ok) => setTimeout(ok, 250));
  if (!list.length) return;
  const all = list;
  const lesson = new URLSearchParams(location.search).get("lesson"), results = {};
  document.querySelector("#who h3").textContent = "Coach";
  log.insertAdjacentHTML("beforebegin", `<h2 id="rating"></h2><p><button id="mine">Show what I played</button></p>`);
  document.querySelector("main").insertAdjacentHTML("afterend", `<div id="dash"></div>`);
  const tile = (v, t, c) => `<div style="background:${c};color:#fff;border-radius:12px;padding:14px 24px;text-align:center"><b style="font-size:30px">${v}</b><br>${t}</div>`;
  let theme = "";
  const dash = () => {
    const done = read("puzzles", {}), elo = read("puzzleElo", 400);
    rating.textContent = `Puzzle rating: ${elo}`;
    const played = all.filter((z) => z.key in done), solved = played.filter((z) => done[z.key]).length;
    const names = [...new Set(all.flatMap((z) => z.themes))];
    // theme rating: your puzzle rating, moved up or down by how that theme compares with your average
    const stats = names.map((t) => { const p = played.filter((z) => z.themes.includes(t)), ok = p.filter((z) => done[z.key]).length;
      return { t, n: p.length, total: all.filter((z) => z.themes.includes(t)).length, r: p.length ? Math.round(elo + 300 * (ok / p.length - solved / played.length)) : null }; });
    const pts = (f) => stats.map((s, i) => { const a = i / stats.length * 2 * Math.PI, r = f(s); return [200 + r * Math.sin(a), 180 - r * Math.cos(a)]; });
    const top = Math.max(500, ...stats.map((s) => s.r || 0));
    document.getElementById("dash").innerHTML = `<h2>Puzzle dashboard</h2><div style="display:flex;gap:12px;flex-wrap:wrap">${tile(played.length, "Played", "#555")}${tile(elo, "Performance", "#a0763a")}${tile(played.length ? Math.round(100 * solved / played.length) + "%" : "–", "Solved", "#a0443f")}${tile(played.length - solved, "To replay", "#4a7bb8")}</div>
    <svg viewBox="-60 0 520 360" style="max-width:640px;display:block">${[40, 80, 120].map((r) => `<polygon points="${pts(() => r)}" fill="none" stroke="#8885"/>`).join("")}<polygon points="${pts((s) => 120 * (s.r || 0) / top)}" fill="#c6613f55" stroke="#c6613f" stroke-width="2"/>${pts(() => 142).map(([x, y], i) => `<text x="${x}" y="${y}" font-size="11" text-anchor="middle" fill="currentColor">${stats[i].t} ${stats[i].r ?? ""}</text>`).join("")}</svg>
    <h3>Puzzle themes</h3><p>${["", ...names].map((t) => `<button data-t="${t}" ${t === theme ? 'style="border-color:#c6613f!important"' : ""}>${t || "All"} (${t ? stats.find((s) => s.t === t).total : all.length})</button>`).join(" ")}</p>`;
  };
  document.body.addEventListener("click", (e) => {
    const t = e.target.dataset.t; if (t === undefined) return;
    theme = t; list = t ? all.filter((z) => z.themes.includes(t)) : all; n = 0; show(); dash(); scrollTo(0, 0);
  });
  let peek = false;
  mine.onclick = () => {
    if (explaining) done();
    peek = !peek; mine.textContent = peek ? "Back to the puzzle" : "Show what I played";
    if (!peek) return show();
    const z = list[n]; fen = z.fen; best = null; draw(); arrow(z.played, "#e03131");
    top3.slice(0, 3).forEach((l) => arrow(l.uci, "#2f9e44"));
    say(`In your game you played ${z.playedSan} (red). ${z.was} Good moves (green): ${top3.map((l) => l.san.split(" ")[0]).join(", ")}.`);
  };
  const solve = play, next_ = show;
  show = () => { peek = false; mine.textContent = "Show what I played"; if (explaining) done(); log.innerHTML = ""; next_(); };
  play = async (move) => {
    const z = list[n], first = !(z.key in read("puzzles", {}));
    if (peek || tried || explaining) return draw();
    await solve(move);
    if (!tried) return;
    const ok = msg.textContent.startsWith("Correct");
    if (first) try { localStorage.setItem("puzzleElo", Math.max(100, read("puzzleElo", 400) + (ok ? 25 : -15))); } catch {}
    dash();
    if (lesson && !(z.key in results)) {
      results[z.key] = ok;
      const got = Object.values(results);
      if (got.length === list.length) {
        const pct = Math.round(100 * got.filter(Boolean).length / got.length), h = read("lessonHistory", {}), before = h[lesson]?.at(-1);
        h[lesson] = [...(h[lesson] || []), pct];
        try { localStorage.setItem("lessonHistory", JSON.stringify(h)); } catch {}
        say(`Lesson complete: ${pct}%${before === undefined ? "" : ` (last time ${before}%)`}. See your other lessons in Coach.`);
      }
    }
    say(ok ? `Correct! ${z.why}` : "Not the best. Let me show you why.");
    if (ok) return;
    const r = await fetch("/api/coach/turn", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fen: z.fen, move, history: [], level: "club" }) });
    const d = r.ok && (await r.json());
    if (d && d.review && list[n] === z) { say(d.comment.split("\n\n")[0].replace(" Take it back and try it.", "")); explain(d.review); }
  };
  log.innerHTML = ""; dash(); say("Find the best move. If you miss it, I will show you why.");
  if (lesson) {
    // five of your own positions for this mistake, unsolved ones first
    const done = read("puzzles", {});
    list = all.filter((z) => z.cause === lesson).sort((a, b) => !!done[a.key] - !!done[b.key]).slice(0, 5);
    n = 0; show();
    say(`Lesson: ${lesson}. ${window.LESSONS?.[lesson]?.[1] || ""} These ${list.length} positions come from your own games.`);
  }
})();
