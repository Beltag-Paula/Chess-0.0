(() => {
  const boards = { Green: ["#ebecd0", "#739552"], Brown: ["#f0d9b5", "#b58863"], Blue: ["#dee3e6", "#8ca2ad"], Red: ["#f0d8bf", "#ba5546"], Purple: ["#efefef", "#8877b7"], "Black & white": ["#eeeeee", "#6b6b6b"] };
  const vars = (bg, panel, text, strong, line) => `--bg-main:${bg};--bg-panel:${panel};--text-primary:${text};--text-highlight:${strong};--accent:${strong};--border-color:${line};`;
  const css = document.createElement("style");
  css.textContent = `html:root,html[data-theme]{${vars("#f7f7f6", "#ffffff", "#4a4a48", "#141413", "#e3e3e0")}}
  @media(prefers-color-scheme:dark){html:root,html[data-theme]{${vars("#212121", "#2b2b2b", "#c6c6c3", "#f5f5f4", "#3d3d3b")}}}
  html body{background:var(--bg-main)!important;color:var(--text-primary)!important}
  body,body *{font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif!important;text-shadow:none!important}
  body a{color:var(--text-highlight)} body button,body select,body input{background:var(--bg-panel)!important;color:var(--text-highlight)!important;border:1px solid var(--border-color)!important;border-radius:8px;box-shadow:none!important;padding:8px 12px}
  *{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}
  html body,html body div{transition-property:opacity,transform!important;box-shadow:none}
  html body a.btn[href$="/white"]{background:#c6613f!important;color:#fff!important;border-color:#c6613f!important}
  img[data-piece]{transition:none!important;will-change:top,left}
  #theme-toggle{display:none!important} #board-pick{position:fixed;right:12px;bottom:12px;z-index:50}`;
  const apply = (name) => { const [l, d] = boards[name] || boards.Green; for (const [k, v] of [["--white-square", l], ["--black-square", d]]) document.documentElement.style.setProperty(k, v, "important"); };
  let saved = "Green"; try { saved = localStorage.getItem("board-theme") || saved; } catch {}
  apply(saved);
  const init = () => {
    document.head.append(css);
    const s = document.createElement("select"); s.id = "board-pick"; s.setAttribute("aria-label", "Board colour");
    s.innerHTML = Object.keys(boards).map((n) => `<option ${n === saved ? "selected" : ""}>${n}</option>`).join("");
    s.onchange = () => { apply(s.value); try { localStorage.setItem("board-theme", s.value); } catch {} };
    document.body.append(s);
  };
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", init) : init();
  window.endText = (reason = "", outcome) => {
    const r = reason.toLowerCase(), by = /resign/.test(r) ? "resignation" : /time(out)?($|vs)|flag/.test(r) && !/insufficient/.test(r) ? "time" : /mate/.test(r) && !/stale/.test(r) ? "checkmate" : /abandon|disconnect|left/.test(r) ? "abandonment" : /stalemate/.test(r) ? "stalemate" : /repetition/.test(r) ? "repetition" : /insufficient/.test(r) ? "insufficient material" : /agree/.test(r) ? "agreement" : /50/.test(r) ? "50-move rule" : reason || "unknown";
    if (outcome === "draw") return "Draw by " + by;
    const you = outcome === "win" ? "Opponent" : "You";
    return by === "resignation" ? `${you} resigned` : by === "time" ? `${you} lost on time` : by === "checkmate" ? `${you} got checkmated` : by === "abandonment" ? `${you} abandoned` : `${outcome === "win" ? "Won" : "Lost"}: ${by}`;
  };
})();
