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
  const css = document.createElement("style");
  css.textContent = `html body #rating{color:#8f8d88;font-size:22px;transform-origin:left center;transition:transform .35s cubic-bezier(.3,1.6,.5,1),color .35s;font-variant-numeric:tabular-nums}html body #rating.up{color:#40c057;transform:scale(1.35);text-shadow:0 0 14px #40c05788!important}html body #rating.down{color:#fa5252;transform:scale(1.35);text-shadow:0 0 14px #fa525288!important}.badge{animation:pop .3s cubic-bezier(.3,1.6,.5,1);transform-box:fill-box;transform-origin:center}@keyframes pop{from{transform:scale(0)}}#state{padding:14px;border-radius:12px;border:2px solid var(--border-color);margin:8px 0;font-weight:600}#state button{margin:8px 6px 0 0}`;
  document.head.append(css);
  log.insertAdjacentHTML("beforebegin", `<div id="state"></div>`);
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  let step = 0, clean = true, locked = true, run = 0, last = null;
  const spot = (sq, color) => { const [x, y] = xy(sq); gs.insertAdjacentHTML("beforeend", `<rect x="${x}" y="${y}" width="1" height="1" fill="${color}" opacity=".45" pointer-events="none"/>`); };
  // last move squares and a red glow on a king in check
  const paint = () => {
    if (last) [last.slice(0, 2), last.slice(2, 4)].forEach((s) => spot(s, "#e0b84a"));
    if (window.lastLab?.check) { const k = [...gp.children].find((p) => p.dataset.n === (fen.split(" ")[1] === "w" ? "white" : "black") + "King"); if (k) spot(k.dataset.p, "#e03131"); }
  };
  const badge = (sq, ok) => { const [x, y] = xy(sq), turn = me === "b" ? `transform="rotate(180 ${x + .5} ${y + .5})"` : "";
    ga.insertAdjacentHTML("beforeend", `<g ${turn}><g class="badge"><circle cx="${x + .82}" cy="${y + .18}" r=".24" fill="${ok ? "#2f9e44" : "#e03131"}" stroke="#fff" stroke-width=".03"/><path d="${ok ? `M${x + .7} ${y + .18}l.08 .09l.16 -.18` : `M${x + .73} ${y + .09}l.18 .18m0 -.18l-.18 .18`}" fill="none" stroke="#fff" stroke-width=".06" stroke-linecap="round" stroke-linejoin="round"/></g></g>`); };
  const dots = (sq) => (window.lastLab?.legal || []).filter((m) => sq && m.startsWith(sq)).forEach((m) => { const [x, y] = xy(m.slice(2)); ga.insertAdjacentHTML("beforeend", `<circle cx="${x + .5}" cy="${y + .5}" r=".14" fill="#0004"/>`); });
  b.addEventListener("pointerdown", () => !locked && dots(down));
  addEventListener("pointerup", () => !locked && from && dots(from));
  const say_ = (html) => (state.innerHTML = html);
  const turnText = () => say_(`Your turn<br><small>Find the best move for ${me === "w" ? "White" : "Black"}.</small>`);

  show = async () => {
    const z = list[n], id = ++run;
    peek = false; mine.textContent = "Show what I played"; if (explaining) done();
    log.innerHTML = ""; lines.innerHTML = ""; step = 0; clean = true; locked = true; tried = false; best = null; last = null;
    if (!z) return say_("No puzzles yet.");
    me = z.fen.split(" ")[1]; mine.hidden = !!z.solution; msg.textContent = `Puzzle ${n + 1}/${list.length}`;
    if (z.prev) { fen = z.prevFen; draw(); await wait(500); if (id !== run) return; slide(z.prev); last = z.prev; await wait(260); }
    fen = z.fen; draw(); paint(); turnText();
    await engine(); if (id !== run) return;
    paint(); locked = false;
  };
  const score = (z, ok) => {
    const done = read("puzzles", {}), elo = read("puzzleElo", 400);
    if (z.key in done) return null;
    const next = Math.max(100, elo + (z.rating ? Math.round(40 * (ok - 1 / (1 + 10 ** ((z.rating - elo) / 400)))) : ok ? 25 : -15));
    done[z.key] = ok;
    try { localStorage.setItem("puzzles", JSON.stringify(done)); localStorage.setItem("puzzleElo", next); } catch {}
    return { from: elo, to: next };
  };
  let timer;
  // big green or red while the number counts, then back to normal grey
  const flash = (c) => {
    if (!c || c.from === c.to) return;
    clearInterval(timer);
    const up = c.to > c.from, diff = `${up ? "+" : "−"}${Math.abs(c.to - c.from)}`;
    let i = 0;
    rating.className = up ? "up" : "down";
    timer = setInterval(() => {
      const t = ++i / 25;
      rating.textContent = `Puzzle rating: ${Math.round(c.from + (c.to - c.from) * Math.min(1, t))} ${diff}`;
      if (i < 45) return;
      clearInterval(timer);
      rating.className = "";
      rating.textContent = `Puzzle rating: ${c.to}`;
    }, 30);
  };
  const finish = (z) => {
    const first = !(z.key in read("puzzles", {})), elo = read("puzzleElo", 400);
    const change = score(z, clean);
    if (lesson && !(z.key in results)) {
      results[z.key] = clean;
      const got = Object.values(results);
      if (got.length === list.length) {
        const pct = Math.round(100 * got.filter(Boolean).length / got.length), h = read("lessonHistory", {});
        h[lesson] = [...(h[lesson] || []), pct];
        try { localStorage.setItem("lessonHistory", JSON.stringify(h)); } catch {}
        say(`Lesson complete: ${pct}%.`);
      }
    }
    dash(); flash(change);
    say_(`✅ Puzzle solved! ${first ? "rating " + read("puzzleElo", 400) : ""}<br><button id="again">Continue training ▶</button>`);
    again.onclick = () => { if (z.solution && n + 1 >= list.length) return location.reload(); n = (n + 1) % list.length; show(); };
  };
  play = async (move) => {
    const z = list[n], id = run;
    if (locked || peek || tried || explaining) return draw();
    if (!window.lastLab?.legal.includes(move)) return (draw(), paint());
    locked = true;
    const side = me === "w", win = (l) => (side ? l.win : 100 - l.win), forced = z.solution?.[step * 2], hit = top3.find((l) => l.uci.startsWith(move));
    const good = forced ? forced.startsWith(move) : (step === 0 && z.best.startsWith(move)) || (!!hit && win(top3[0]) - win(hit) <= 5);
    const before = fen, to = move.slice(2, 4);
    if (!good) {
      clean = false; slide(move); badge(to, false);
      const lost = score(z, false); dash(); flash(lost);
      say_(`❌ That's not the move. Try something else.<br><button id="why">Why was it wrong?</button>`);
      why.onclick = async () => {
        const r = await fetch("/api/coach/turn", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fen: before, move, history: [], level: "club" }) });
        const d = r.ok && (await r.json());
        if (d && d.review && id === run) { say(d.comment.split("\n\n")[0].replace(" Take it back and try it.", "")); explain(d.review); }
      };
      await wait(900); if (id !== run) return;
      if (!explaining) { fen = before; draw(); paint(); }
      return (locked = false);
    }
    await engine(move); if (id !== run) return;
    last = move; paint(); badge(to, true);
    const reply = z.solution ? z.solution[step * 2 + 1] : top3[0]?.uci;
    if ((!z.solution && step >= 1) || !reply || (z.solution && step * 2 + 2 >= z.solution.length)) return finish(z);
    say_("✅ Best move! Keep going…");
    await wait(700); if (id !== run) return;
    await engine(reply); if (id !== run) return;
    last = reply; step++; paint(); locked = false;
    if (!top3.length) return finish(z);
    turnText();
  };
  retry.onclick = () => show();
  log.innerHTML = ""; dash(); 
  if (lesson) {
    // five of your own positions for this mistake, unsolved ones first
    const done = read("puzzles", {});
    list = all.filter((z) => z.cause === lesson).sort((a, b) => !!done[a.key] - !!done[b.key]).slice(0, 5);
    n = 0; show();
    say(`Lesson: ${lesson}. ${window.LESSONS?.[lesson]?.[1] || ""} These ${list.length} positions come from your own games.`);
  }
  else show();
})();
