/**
 * 부적 대전 — 정수와 레벨업 (battle_growth)
 * - 배틀에서 이기면 정수를 얻는다: 하급 정수(부하 하급 원귀 수만큼) · 대장 정수(대장 원귀 1)
 * - 정수 = 강시·원귀 동료의 레벨업 재료. 시작 화면 "⬆️ 레벨업" 줄에서 파티 동료를 키운다
 *   Lv → Lv+1 비용: 하급 정수 Lv×2, Lv3 부터는 대장 정수 Lv-2 개도 필요. 최대 Lv10
 * - 효과: 그 동료의 공격력 +12%/레벨 (내 쪽에서만. 상대로 나온 같은 원귀는 그대로)
 * - 저장: localStorage "gangsi_growth_v1" = { low, boss, lv: { 동료id: 레벨 } }
 * battle_main.js 뒤에 불러온다 (battle.html)
 */
(function () {
  var L = window.GangsiLab;
  var S = L.stage;
  var B = S.battle;
  var KEY = "gangsi_growth_v1", MAX = 10, PER = 0.12;

  function load() {
    try {
      var g = JSON.parse(window.localStorage.getItem(KEY) || "null");
      if (g && g.lv) return g;
    } catch (e) {}
    return { low: 0, boss: 0, lv: {} };
  }
  function save(g) { try { window.localStorage.setItem(KEY, JSON.stringify(g)); } catch (e) {} }
  function lv(id) { return load().lv[id] || 1; }
  function cost(l) { return { low: l * 2, boss: l >= 3 ? l - 2 : 0 }; }

  B.growth = {
    get: load,
    lv: lv,
    cost: cost,
    // 내 쪽 동료 공격력 배율
    boost: function (ids) {
      var b = {};
      ids.forEach(function (id) { b[id] = 1 + PER * (lv(id) - 1); });
      return b;
    },
    give: function (low, boss) {
      var g = load();
      g.low += low;
      g.boss += boss;
      save(g);
    },
    up: function (id) {
      var g = load(), l = g.lv[id] || 1, c = cost(l);
      if (l >= MAX || g.low < c.low || g.boss < c.boss) return false;
      g.low -= c.low;
      g.boss -= c.boss;
      g.lv[id] = l + 1;
      save(g);
      return true;
    }
  };

  // ---------- 시작 화면: 정수 + 레벨업 줄 ----------
  function $(id) { return document.getElementById(id); }
  var note = $("synergy-note");
  if (!note) return;
  var row = document.createElement("div");
  row.className = "setup-row";
  row.innerHTML = '<b>⬆️ 레벨업 <small id="ess-count"></small></b><div id="grow-list" class="grow-list"></div>';
  note.parentNode.insertBefore(row, note.nextSibling);
  var st = document.createElement("style");
  st.textContent = ".grow-list{display:flex;gap:6px;overflow-x:auto;padding-bottom:4px}" +
    ".grow-btn{flex:0 0 auto;min-width:96px;background:#241c33;border:1px solid #5a4a7a;border-radius:10px;color:#fff;padding:6px 8px;font:700 13px sans-serif;text-align:center}" +
    ".grow-btn small{display:block;font-weight:400;color:#cabfa4;font-size:11px;margin-top:2px}" +
    ".grow-btn[disabled]{opacity:.45}.grow-btn.pop{animation:growpop .5s}" +
    "@keyframes growpop{0%{transform:scale(1)}40%{transform:scale(1.15);background:#5a3a8a}100%{transform:scale(1)}}" +
    ".party-card .lvtag{position:absolute;right:4px;top:3px;font:900 10px sans-serif;color:#ffd457}";
  document.head.appendChild(st);

  function party() { return B.myParty ? B.myParty() : []; }
  function render(popId) {
    var g = load();
    $("ess-count").textContent = "· 💠 하급 정수 " + g.low + " · 🔶 대장 정수 " + g.boss;
    $("grow-list").innerHTML = party().filter(function (id) { return B.UNITS[id]; }).map(function (id) {
      var l = lv(id), c = cost(l), can = l < MAX && g.low >= c.low && g.boss >= c.boss;
      var need = l >= MAX ? "최대 레벨" : "💠" + c.low + (c.boss ? " 🔶" + c.boss : "");
      return '<button class="grow-btn' + (id === popId ? " pop" : "") + '" data-id="' + id + '"' + (can ? "" : " disabled") + ">" +
        B.UNITS[id].name + " Lv." + l + "<small>" + (l < MAX ? "→ Lv." + (l + 1) + " · " : "") + need + "</small></button>";
    }).join("");
    // 파티 카드에도 레벨 표시
    document.querySelectorAll("#party-list .party-card").forEach(function (card) {
      if (card.querySelector(".lvtag")) return;
      var t = document.createElement("span");
      t.className = "lvtag";
      t.textContent = "Lv." + lv(card.dataset.id);
      card.style.position = "relative";
      card.appendChild(t);
    });
  }
  $("grow-list").addEventListener("click", function (e) {
    var b = e.target.closest(".grow-btn");
    if (!b || b.disabled) return;
    if (B.growth.up(b.dataset.id)) {
      try { if (L.sfx && L.sfx.tick) L.sfx.tick(8); } catch (err) {}
      document.querySelectorAll("#party-list .lvtag").forEach(function (x) { x.remove(); });
      render(b.dataset.id);
    }
  });
  // 파티를 바꾸면 다시 그림
  new MutationObserver(function () { render(); }).observe($("party-list"), { childList: true });
  render();
})();
