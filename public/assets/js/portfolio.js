/* MS Production — portfolio page: every published video, in a grid */
(function () {
  "use strict";

  var MS = window.MS, UI = window.MSUI;
  var $ = UI.$;
  var PAGE = 24;

  var grid = $("#pf-grid");
  var countEl = $("#pf-count");
  var empty = $("#pf-empty");
  var moreBtn = $("#pf-more");

  var all = [], filtered = [], shown = 0, category = "all";

  function plural(n) { return n + (n === 1 ? " piece" : " pieces"); }

  function render(reset) {
    if (reset) { grid.innerHTML = ""; shown = 0; }
    var next = filtered.slice(shown, shown + PAGE);
    var frag = document.createDocumentFragment();
    next.forEach(function (it, k) { frag.appendChild(UI.buildCard(it, shown + k, { crop: true })); });
    grid.appendChild(frag);
    var firstNew = grid.children[shown];
    shown += next.length;
    moreBtn.hidden = shown >= filtered.length;
    countEl.textContent = plural(filtered.length) + (category === "all" ? "" : " in " + category);
    return firstNew;
  }

  function applyFilter(cat) {
    category = cat;
    filtered = cat === "all" ? all.slice() : all.filter(function (i) { return i.category === cat; });
    render(true);
  }

  moreBtn.addEventListener("click", function () {
    var first = render(false);
    if (first) { var b = first.querySelector(".work-card"); if (b) b.focus(); }
  });

  grid.addEventListener("click", function (e) {
    var card = e.target.closest(".work-card");
    if (!card) return;
    UI.openCase(filtered, Number(card.getAttribute("data-index")), card);
  });

  MS.getContent().then(function (content) {
    UI.applyContact(content.settings);
    all = content.videos;
    if (!all.length) {
      empty.hidden = false;
      empty.textContent = content.mode === "offline"
        ? "The portfolio couldn't load right now. Please refresh the page in a moment."
        : "New work is on its way. Check back soon.";
      $("#pf-filters").hidden = true;
      document.documentElement.classList.add("ms-ready");
      return;
    }
    UI.buildFilters($("#pf-filters"), MS.categoriesFor(content.settings, all), applyFilter);
    applyFilter("all");
    document.documentElement.classList.add("ms-ready");
  });
})();
