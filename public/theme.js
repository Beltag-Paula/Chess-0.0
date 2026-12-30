(() => {
  const boards = { Green: ["#ebecd0", "#739552"], Brown: ["#f0d9b5", "#b58863"], Blue: ["#dee3e6", "#8ca2ad"], Red: ["#f0d8bf", "#ba5546"], Purple: ["#efefef", "#8877b7"], "Black & white": ["#eeeeee", "#6b6b6b"] };
  const vars = (bg, panel, text, strong, line) => `--bg-main:${bg};--bg-panel:${panel};--text-primary:${text};--text-highlight:${strong};--accent:${strong};--border-color:${line};`;
  const css = document.createElement("style");
  css.textContent = `html:root,html[data-theme]{${vars("#f7f7f6", "#ffffff", "#4a4a48", "#141413", "#e3e3e0")}}
  @media(prefers-color-scheme:dark){html:root,html[data-theme]{${vars("#212121", "#2b2b2b", "#c6c6c3", "#f5f5f4", "#3d3d3b")}}}
  html body{background:var(--bg-main)!important;color:var(--text-primary)!important}
  body,body *{font-family:Inter,system-ui,sans-serif!important;text-shadow:none!important}
  body{-webkit-font-smoothing:antialiased;padding-top:72px!important;box-sizing:border-box;font-feature-settings:"cv11","ss01"}
  html body h1,html body h2,html body h3,html body h4,#site-nav b{font-family:Fraunces,Georgia,serif!important;font-weight:600;letter-spacing:-.015em;line-height:1.2;color:var(--text-highlight)}
  html body h1{font-size:clamp(30px,5vw,44px)}
  #o b,#lines b,.big{font-variant-numeric:tabular-nums}
  body button,body .btn{font-weight:600;letter-spacing:.01em;cursor:pointer;transition:transform .15s ease,filter .15s ease!important}
  body button:hover,body .btn:hover{transform:translateY(-1px);filter:brightness(1.12)}
  body :focus-visible{outline:2px solid #c6613f;outline-offset:2px}
  html body #site-nav{position:fixed;inset:0 0 auto;height:56px;z-index:40;display:flex;flex-direction:row;align-items:center;gap:22px;padding:0 24px;background:var(--bg-panel);border-bottom:1px solid var(--border-color);overflow-x:auto;white-space:nowrap}
  #site-nav b{font-size:19px;margin-right:auto}html body #site-nav b a{font-size:19px;font-family:Fraunces,Georgia,serif!important;border:0;color:var(--text-highlight)}
  #site-nav a{text-decoration:none;font-size:14px;font-weight:500;color:var(--text-primary);padding:6px 0;border-bottom:2px solid transparent}
  #site-nav a:hover,#site-nav a[aria-current]{color:var(--text-highlight);border-color:#c6613f}
  body a{color:var(--text-highlight)} body button,body select,body input{background:var(--bg-panel)!important;color:var(--text-highlight)!important;border:1px solid var(--border-color)!important;border-radius:8px;box-shadow:none!important;padding:8px 12px}
  *{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}
  html body,html body div{transition-property:opacity,transform!important;box-shadow:none}
  html body a.btn[href$="/white"],html body .menu-card a.btn[href="/coach"],html body .menu-card a.btn[href="/puzzles"]{background:#c6613f!important;color:#fff!important;border-color:#c6613f!important}
  img[data-piece]{transition:none!important;will-change:top,left}
  img[src$=".svg"]{image-rendering:pixelated}
  .menu-card .hero{filter:drop-shadow(0 6px 8px #0006)}
  #board,#b{touch-action:none}
  html body #site-nav{padding-left:max(16px,env(safe-area-inset-left));padding-right:max(16px,env(safe-area-inset-right))}
  @media(max-width:1100px){body button,body .btn,body select{min-height:44px}}
  @media(max-width:640px){
    html,body{overflow-x:hidden}
    html body{padding-top:104px!important;padding-left:0;padding-right:0}
    html body #site-nav{height:96px;flex-wrap:wrap;gap:0;justify-content:space-between;align-content:center;overflow:visible;padding:4px 10px}
    #site-nav b{flex-basis:100%;text-align:center;margin:0}
    html body #site-nav a{font-size:14px;padding:10px 4px}
    html body h1{font-size:28px;text-align:center}
    .menu-grid{grid-template-columns:1fr!important;width:100%;padding:0 12px;box-sizing:border-box}
    .menu-card .hero{width:112px;height:112px}
    body>main,body>#o,body>#dash,body>p,body>h1,body>h2,body>input{box-sizing:border-box;max-width:calc(100% - 20px);margin-left:auto;margin-right:auto}
    main{gap:12px!important}#w{max-width:100%!important;gap:4px!important}#bar{width:8px!important}
    #o{grid-template-columns:1fr!important}section{padding:12px!important}
    aside{height:auto!important;max-height:60vh;position:static!important}
    #cct button{flex:1 1 30%}
    body input,body select{font-size:16px!important}
    svg text{font-size:14px}
    #site-foot{font-size:10px;padding:6px 6px calc(6px + env(safe-area-inset-bottom))}
    #board-pick{bottom:40px!important;right:8px;opacity:.9;font-size:13px!important}
    html body{padding-bottom:100px!important}
  }
  #theme-toggle{display:none!important} #site-foot{position:fixed;inset:auto 0 0;z-index:40;text-align:center;padding:8px;font-size:12px;background:var(--bg-panel);border-top:1px solid var(--border-color)}
  html body{padding-bottom:44px!important}
  .menu-name{display:none!important}
  html body .menu-header{justify-content:center!important;width:100%;text-align:center}
  #board-pick{position:fixed;right:12px;bottom:44px;left:auto;width:auto!important;z-index:50}`;
  const apply = (name) => { const [l, d] = boards[name] || boards.Green; for (const [k, v] of [["--white-square", l], ["--black-square", d]]) document.documentElement.style.setProperty(k, v, "important"); };
  let saved = "Green"; try { saved = localStorage.getItem("board-theme") || saved; } catch {}
  apply(saved);
  const init = () => {
    const font = document.createElement("link"); font.rel = "stylesheet";
    font.href = "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Inter:wght@400;500;600&display=swap";
    document.head.append(font, css);
    const nav = document.createElement("nav"); nav.id = "site-nav";
    nav.innerHTML = '<b><a href="/"><img src="/public/board.svg" width="22" height="22" alt=""> Chess</a></b>' + [["/", "Play"], ["/coach", "Coach"], ["/puzzles", "Puzzles"], ["/profile", "Profile"], ["/account", "Account"]]
      .map(([u, t]) => `<a href="${u}" ${location.pathname === u ? 'aria-current="page"' : ""}>${t}</a>`).join("");
    document.body.prepend(nav);
    const foot = document.createElement("footer"); foot.id = "site-foot";
    foot.textContent = `Built with Vanilla JS & Strong Coffee © ${new Date().getFullYear()} PumaBytes (alias Paula)`;
    document.body.append(foot);
    const extra = document.createElement("script"); extra.src = "/public/game.js"; document.body.append(extra);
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
