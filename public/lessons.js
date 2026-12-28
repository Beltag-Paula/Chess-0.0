// What each common mistake is and the habit that fixes it
window.LESSONS = {
  "Allowing mate": ["Your move let the opponent force checkmate.", "Before moving, list every check your opponent will have. Look after your king first."],
  "Allowing forks": ["Your move let one enemy piece attack two of yours.", "Look for enemy knight and queen jumps. Watch for two pieces sharing a knight's reach or one line."],
  "Leaving material to be taken": ["You left a piece loose or under-defended.", "After choosing a move, count attackers and defenders on every piece it affects."],
  "Missing a capture": ["Material was there to win and you played something else.", "Check every capture, including ones that look bad at first, and calculate the recapture."],
  "Positional or planning errors": ["No instant tactic: your move made your position worse.", "Find your least active piece and improve it, or stop your opponent's idea."]
};
(async () => {
  if (location.pathname !== "/coach") return;
  const on = location.search.includes("lessons"), h1 = document.querySelector("main") || document.body;
  h1.insertAdjacentHTML("beforebegin", `<p id="modes" style="display:flex;gap:8px;justify-content:center"><a class="btn" href="/coach"><button ${on ? "" : 'style="border-color:#c6613f!important"'}>Play with coach</button></a><a class="btn" href="/coach?lessons"><button ${on ? 'style="border-color:#c6613f!important"' : ""}>Lessons</button></a></p>`);
  if (!on) return;
  h1.style.display = "none";
  const box = document.createElement("div"); box.style.cssText = "max-width:720px;margin:auto"; h1.before(box);
  box.textContent = "Studying your games…";
  const p = await (await fetch("/api/profile/me")).json();
  let history = {}; try { history = JSON.parse(localStorage.getItem("lessonHistory")) || {}; } catch {}
  if (!p.lessons?.length) return (box.innerHTML = 'No lessons yet. <a href="/profile">Import or analyse some games</a> first.');
  box.innerHTML = `<h2>Your lessons, biggest problem first</h2><p>Based on ${p.games} analysed games.</p>` + p.lessons.map((l, i) => {
    const [what, habit] = LESSONS[l.cause], scores = (history[l.cause] || []).slice(-5);
    const trend = l.before === null ? "Play and analyse more games to see a trend." : `In your games: ${l.before} → ${l.recent} per game ${l.recent < l.before ? "✅ improving" : l.recent > l.before ? "⚠ getting worse" : "(no change)"}`;
    return `<section style="border:1px solid var(--border-color);background:var(--bg-panel);border-radius:14px;padding:16px;margin:12px 0"><h3>${i + 1}. ${l.cause}</h3><p>${what} It happened ${l.count} times.</p><p><b>Habit:</b> ${habit}</p><p>${trend}</p>${scores.length ? `<p>Lesson scores: ${scores.join("% → ")}%</p>` : ""}<a href="/analysis?puzzle&lesson=${encodeURIComponent(l.cause)}"><button>Start lesson</button></a></section>`;
  }).join("");
})();
