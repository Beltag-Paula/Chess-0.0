(() => {
  const store = () => { try { return JSON.parse(localStorage.getItem("game")) || {}; } catch { return {}; } };
  const save = (g) => { try { localStorage.setItem("game", JSON.stringify(g)); } catch {} };
  const hud = () => "";
  const css = document.createElement("style");
  css.textContent = `.hud{display:flex;gap:12px;align-items:center;flex-wrap:wrap;justify-content:center;margin:12px 0}.xp{width:180px;height:10px;border-radius:9px;background:var(--border-color);overflow:hidden}.xp i{display:block;height:100%;background:#c6613f;transition:width .5s}
  #cct{display:flex;gap:8px;flex-wrap:wrap}#cct button.on{background:#c6613f!important;color:#fff!important}#cct p{flex-basis:100%;margin:4px 0}
  .menu-grid .menu-card{transition:transform .25s ease!important;text-align:center}.menu-card:hover{transform:translateY(-8px) scale(1.02);border-color:#c6613f!important}
  .hero{width:144px;height:144px;margin:0 auto;display:block;image-rendering:pixelated}`;
  document.head.append(css);

  if (location.pathname === "/") {
    document.getElementById("board-pick")?.remove();
    const grid = document.querySelector(".menu-grid");
    for (const [title, text, url, label] of [["Coach", "Learn move by move with proper arrows.", "/coach", "Start lesson"], ["Puzzles", "Fix the mistakes from your own games.", "/analysis?puzzle", "Train"]])
      grid.insertAdjacentHTML("beforeend", `<section class="menu-card"><h2>${title}</h2><p>${text}</p><div class="menu-actions"><a class="btn" href="${url}">${label}</a></div></section>`);
    [...grid.children].forEach((card, i) => card.insertAdjacentHTML("afterbegin", `<img class="hero" alt="" src="/public/${["robot", "human", "book", "board"][i]}.svg">`));
    fetch("/api/auth/me").then((r) => r.json()).then(({ user }) => {
      if (user) return;
      try { localStorage.removeItem("pixel-chess-player-name"); } catch {}
      grid.insertAdjacentHTML("beforebegin", '<p style="text-align:center">Playing as a guest: humans, bots and 3 free reviews. <a href="/account">Sign up</a> for the coach, puzzles and your profile report.</p>');
    });
  }
  if (location.search.includes("puzzle")) { const l = document.createElement("script"); l.src = "/public/lessons.js"; document.body.append(l); const s = document.createElement("script"); s.src = "/public/puzzle.js"; document.body.append(s); }
  if (location.pathname === "/coach") { const s = document.createElement("script"); s.src = "/public/lessons.js"; document.body.append(s); }
  if (location.pathname !== "/coach" || location.search.includes("lessons")) return;

  const panel = document.createElement("div"); panel.id = "cct";
  msg.after(panel);
  msg.insertAdjacentHTML("beforebegin", `<div id="hudbox">${hud()}</div>`);
  level.options[0].text = "Master (1900+)"; level.options[1].text = "Advanced (1200–1900)"; level.options[2].text = "Beginner (under 1200)";
  const info = {
    danger: ["⚠ Danger", "#d33", "First ask what your opponent wants. Red arrows show your pieces that are in danger."],
    checks: ["1. Checks", "#e8a200", "Look at every check: it forces a reply. Forcing is not always good."],
    captures: ["2. Captures", "#2a7de1", "Then every capture. Count what you win and what you lose."],
    threats: ["3. Threats", "#3a3", "Then quiet moves that attack something bigger or undefended."],
    space: ["▦ Space", "#8a5cd0", "Squares you control in the other half. More space gives your pieces more room."]
  };
  let data, shown;
  const show = (key) => {
    if (explaining || !data) return;
    shown = key; draw();
    const [, color, lesson] = info[key];
    let count = "";
    if (key === "space") {
      data.space.you.forEach((s) => { const [x, y] = xy(s); ga.insertAdjacentHTML("beforeend", `<rect x="${x}" y="${y}" width="1" height="1" fill="${color}" opacity=".4"/>`); });
      count = ` You ${data.space.you.length}, opponent ${data.space.them.length}.`;
    } else {
      data[key].slice(0, 8).forEach((u) => arrow(u, color));
      count = data[key].length ? "" : " None here.";
    }
    panel.querySelector("p").textContent = lesson + count;
    panel.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.k === key));
  };
  const refresh = async () => {
    const at = fen, r = await fetch("/api/insight", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fen: at }) }).catch(() => null);
    if (!r?.ok || at !== fen) return;
    data = await r.json();
    const keys = Object.keys(info).filter((k) => k !== "space" || level.value !== "beginner");
    panel.innerHTML = keys.map((k) => `<button data-k="${k}">${info[k][0]} (${k === "space" ? data.space.you.length : data[k].length})</button>`).join("") + "<p>Before you move, check these in order.</p>";
    if (level.value === "beginner" && data.danger.length) show("danger");
  };
  panel.onclick = (e) => { const k = e.target.dataset.k; if (k) show(k); };
  level.addEventListener("change", refresh);

  const marks = { Excellent: ["!", "#3a9d4a", 10], Good: ["✓", "#6a9f3a", 6], Inaccuracy: ["?!", "#e0a800", 2], Mistake: ["?", "#e57c23", 0], Blunder: ["??", "#d33", 0] };
  window.onTurn = async (d, move) => {
    await refresh();
    const mark = marks[d.verdict]; if (!move || !mark) return;
    const [sign, color, points] = mark, g = store();
    g.xp = (g.xp || 0) + points; g.streak = points >= 6 ? (g.streak || 0) + 1 : 0; g.best = Math.max(g.best || 0, g.streak);
    save(g); hudbox.innerHTML = hud();
    const [x, y] = xy(move.slice(2, 4)), cx = x + .84, cy = y + .16;
    ga.insertAdjacentHTML("beforeend", `<g ${me === "b" ? `transform="rotate(180 ${x + .5} ${y + .5})"` : ""}><circle cx="${cx}" cy="${cy}" r=".22" fill="${color}"/><text x="${cx}" y="${cy + .09}" font-size=".26" text-anchor="middle" fill="#fff">${sign}</text></g>`);
    if (points === 0 && d.review && level.value !== "full") explain(d.review);
  };
  // start at the level that matches the rating in the profile report
  (async () => {
    let elo;
    try { elo = (await (await fetch("/api/profile/" + encodeURIComponent(localStorage.getItem("pixel-chess-player-id")))).json()).elo; } catch {}
    level.value = !elo || elo >= 1200 && elo < 1900 ? "club" : elo < 1200 ? "beginner" : "full";
    refresh();
  })();
})();
