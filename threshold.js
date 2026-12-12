/* Threshold: the first time someone opens the log, one line from the texts that built international
   humanitarian and human rights law fades in over the page for a few seconds, then gives way to the log.
   Shown once per browser (remembered like the compact-view setting). Never shown to visitors who ask for
   reduced motion. A click, tap, key or scroll dismisses it at once. Nothing on the page changes.
   Preview: add ?threshold to the address to see it again (?threshold=3 shows quote 3).
   Every quote is from a public-domain or freely reproducible text; keep the source and year exact. */
(function () {
  var QUOTES = [
    ["Tutti fratelli. (All are brothers.)", "The women of Castiglione, tending the wounded of every army, as recorded by Henry Dunant", "A Memory of Solferino, 1862"],
    ["Wounded or sick combatants, to whatever nation they may belong, shall be collected and cared for.", "Geneva Convention, Article 6", "1864"],
    ["Men who take up arms against one another in public war do not cease on this account to be moral beings, responsible to one another and to God.", "Lieber Code, Article 15", "1863"],
    ["Military necessity does not admit of cruelty.", "Lieber Code, Article 16", "1863"],
    ["The only legitimate object which States should endeavour to accomplish during war is to weaken the military forces of the enemy.", "St Petersburg Declaration", "1868"],
    ["Populations and belligerents remain under the protection and empire of the principles of international law, as they result from … the laws of humanity, and the requirements of the public conscience.", "The Martens Clause, Hague Convention II", "1899"],
    ["The right of belligerents to adopt means of injuring the enemy is not unlimited.", "Hague Regulations, Article 22", "1907"],
    ["To save succeeding generations from the scourge of war, which twice in our lifetime has brought untold sorrow to mankind.", "Charter of the United Nations, Preamble", "1945"],
    ["The wrongs which we seek to condemn and punish have been so calculated, so malignant, and so devastating, that civilization cannot tolerate their being ignored, because it cannot survive their being repeated.", "Robert H. Jackson, opening statement at Nuremberg", "1945"],
    ["Crimes against international law are committed by men, not by abstract entities, and only by punishing individuals who commit such crimes can the provisions of international law be enforced.", "Judgment of the International Military Tribunal, Nuremberg", "1946"],
    ["All human beings are born free and equal in dignity and rights.", "Universal Declaration of Human Rights, Article 1", "1948"],
    ["Everyone has the right to life, liberty and security of person.", "Universal Declaration of Human Rights, Article 3", "1948"],
    ["No one shall be subjected to torture or to cruel, inhuman or degrading treatment or punishment.", "Universal Declaration of Human Rights, Article 5", "1948"],
    ["At all periods of history genocide has inflicted great losses on humanity.", "Genocide Convention, Preamble", "1948"],
    ["Persons taking no active part in the hostilities … shall in all circumstances be treated humanely.", "Geneva Conventions, Common Article 3", "1949"],
    ["In any armed conflict, the right of the Parties to the conflict to choose methods or means of warfare is not unlimited.", "Additional Protocol I, Article 35", "1977"],
    ["The civilian population as such, as well as individual civilians, shall not be the object of attack.", "Additional Protocol I, Article 51", "1977"],
    ["No exceptional circumstances whatsoever, whether a state of war or a threat of war, internal political instability or any other public emergency, may be invoked as a justification of torture.", "Convention against Torture, Article 2", "1984"],
    ["Millions of children, women and men have been victims of unimaginable atrocities that deeply shock the conscience of humanity.", "Rome Statute of the International Criminal Court, Preamble", "1998"]
  ];
  var KEY = "vw-threshold-seen", HOLD = 6500, FADE = 1200;
  var params = new URLSearchParams(location.search), preview = params.has("threshold");
  var seen = false;
  try { seen = localStorage.getItem(KEY) === "1"; } catch (e) { seen = true; } // no storage: never risk showing it on every visit
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!preview && (seen || reduce)) return;
  try { localStorage.setItem(KEY, "1"); } catch (e) { /* not remembered */ }

  var n = parseInt(params.get("threshold"), 10);
  var q = QUOTES[(n >= 1 && n <= QUOTES.length) ? n - 1 : Math.floor(Math.random() * QUOTES.length)];
  var el = document.createElement("div");
  el.className = "threshold";
  el.setAttribute("aria-hidden", "true"); // a brief visual moment; screen readers go straight to the log
  el.innerHTML = '<figure><svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="8.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="16" cy="16" r="2.8" fill="currentColor"/></svg>' +
    '<blockquote></blockquote><figcaption><span class="who"></span><span class="when"></span></figcaption></figure><p class="skip">Click or tap to continue</p>';
  el.querySelector("blockquote").textContent = q[0];
  el.querySelector(".who").textContent = q[1];
  el.querySelector(".when").textContent = q[2];
  document.body.appendChild(el);
  document.documentElement.classList.add("threshold-on");

  var done = false, timer;
  function close(e) {
    if (done) return; done = true; clearTimeout(timer);
    // a key that only closes the quote should not also scroll the page underneath
    if (e && e.type === "keydown" && /^( |Spacebar|PageDown|PageUp|ArrowDown|ArrowUp|Home|End)$/.test(e.key)) e.preventDefault();
    el.classList.add("out");
    document.documentElement.classList.remove("threshold-on");
    ["pointerdown", "keydown", "wheel", "touchmove"].forEach(function (t) { window.removeEventListener(t, close, true); });
    setTimeout(function () { el.remove(); }, FADE);
  }
  requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add("in"); }); });
  timer = setTimeout(close, HOLD);
  ["pointerdown", "keydown", "wheel", "touchmove"].forEach(function (t) { window.addEventListener(t, close, {capture: true, passive: t !== "keydown"}); });
})();
