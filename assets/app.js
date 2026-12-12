(function () {
  "use strict";

  var Logic = window.JsonDiffLogic;

  var el = {
    left: document.getElementById("left"),
    right: document.getElementById("right"),
    arrayKey: document.getElementById("arrayKey"),
    ignorePaths: document.getElementById("ignorePaths"),
    ignoreKeyOrder: document.getElementById("ignoreKeyOrder"),
    diffBtn: document.getElementById("diffBtn"),
    sampleBtn: document.getElementById("sampleBtn"),
    clearBtn: document.getElementById("clearBtn"),
    error: document.getElementById("error"),
    results: document.getElementById("results"),
    countAdded: document.getElementById("countAdded"),
    countRemoved: document.getElementById("countRemoved"),
    countChanged: document.getElementById("countChanged"),
    countType: document.getElementById("countType"),
    diffTree: document.getElementById("diffTree"),
    noDiff: document.getElementById("noDiff"),
    flatList: document.getElementById("flatList"),
    copyFlat: document.getElementById("copyFlat"),
    copyStatus: document.getElementById("copyStatus")
  };

  var SAMPLE_LEFT = JSON.stringify({
    id: 42,
    name: "Widget",
    price: 9.99,
    tags: ["a", "b"],
    meta: { timestamp: "2024-01-01T00:00:00Z", requestId: "abc" },
    items: [
      { id: "x", qty: 1, note: "keep" },
      { id: "y", qty: 2 },
      { id: "z", qty: 3 }
    ]
  }, null, 2);

  var SAMPLE_RIGHT = JSON.stringify({
    id: 42,
    name: "Widget Pro",
    price: "9.99",
    tags: ["a", "b", "c"],
    meta: { timestamp: "2024-06-01T00:00:00Z", requestId: "xyz" },
    items: [
      { id: "z", qty: 3 },
      { id: "x", qty: 5, note: "keep" },
      { id: "w", qty: 1 }
    ]
  }, null, 2);

  function showError(msg) {
    el.error.textContent = msg;
    el.error.hidden = false;
    el.results.hidden = true;
  }

  function clearError() {
    el.error.hidden = true;
    el.error.textContent = "";
  }

  function formatValue(v) {
    if (v === undefined) return "undefined";
    if (typeof v === "string") return JSON.stringify(v);
    if (v === null) return "null";
    if (typeof v === "object") {
      try { return JSON.stringify(v); } catch (e) { return String(v); }
    }
    return String(v);
  }

  function renderTree(entries) {
    el.diffTree.innerHTML = "";
    if (entries.length === 0) {
      el.noDiff.hidden = false;
      return;
    }
    el.noDiff.hidden = true;

    entries.forEach(function (e) {
      var li = document.createElement("li");
      li.className = e.kind;

      var kind = document.createElement("span");
      kind.className = "kind " + e.kind;
      kind.textContent = e.kind === "type" ? "type" : e.kind;
      li.appendChild(kind);

      var path = document.createElement("span");
      path.className = "path";
      path.textContent = e.path === "" ? "(root)" : e.path;
      li.appendChild(path);

      var vals = document.createElement("span");
      vals.className = "vals";
      if (e.kind === "added") {
        vals.textContent = " = " + formatValue(e.newValue);
      } else if (e.kind === "removed") {
        vals.textContent = " was " + formatValue(e.oldValue);
      } else if (e.kind === "changed") {
        var o = document.createElement("span");
        o.className = "old";
        o.textContent = formatValue(e.oldValue);
        var arrow = document.createTextNode(" -> ");
        var n = document.createElement("span");
        n.className = "new";
        n.textContent = formatValue(e.newValue);
        vals.appendChild(o);
        vals.appendChild(arrow);
        vals.appendChild(n);
      } else if (e.kind === "type") {
        vals.textContent = " " + e.from + " -> " + e.to;
      }
      li.appendChild(vals);
      el.diffTree.appendChild(li);
    });
  }

  function renderFlat(entries) {
    var lines = Logic.toFlatList(entries);
    el.flatList.textContent = lines.length ? lines.join("\n") : "(no differences)";
  }

  function runDiff() {
    clearError();
    el.copyStatus.textContent = "";

    var leftParsed = Logic.parseJson(el.left.value);
    if (!leftParsed.ok) {
      showError("Left payload is not valid JSON:\n" + leftParsed.error);
      return;
    }
    var rightParsed = Logic.parseJson(el.right.value);
    if (!rightParsed.ok) {
      showError("Right payload is not valid JSON:\n" + rightParsed.error);
      return;
    }

    var arrayKey = el.arrayKey.value.trim() || null;
    var ignorePaths = el.ignorePaths.value.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);

    var entries = Logic.diff(leftParsed.value, rightParsed.value, {
      arrayKey: arrayKey,
      ignorePaths: ignorePaths,
      ignoreKeyOrder: el.ignoreKeyOrder.checked
    });

    var summary = Logic.summarize(entries);
    el.countAdded.textContent = summary.added + " added";
    el.countRemoved.textContent = summary.removed + " removed";
    el.countChanged.textContent = summary.changed + " changed";
    el.countType.textContent = summary.type + " type changes";

    renderTree(entries);
    renderFlat(entries);
    el.results.hidden = false;
  }

  function loadSample() {
    el.left.value = SAMPLE_LEFT;
    el.right.value = SAMPLE_RIGHT;
    el.arrayKey.value = "id";
    el.ignorePaths.value = "meta.timestamp\nmeta.requestId";
    runDiff();
  }

  function clearAll() {
    el.left.value = "";
    el.right.value = "";
    el.ignorePaths.value = "";
    el.arrayKey.value = "id";
    clearError();
    el.results.hidden = true;
    el.copyStatus.textContent = "";
  }

  function copyFlat() {
    var text = el.flatList.textContent || "";
    function done() {
      el.copyStatus.textContent = "Copied.";
      setTimeout(function () { el.copyStatus.textContent = ""; }, 1500);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () {
        fallbackCopy(text, done);
      });
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, done) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); done(); } catch (e) { el.copyStatus.textContent = "Copy failed."; }
    document.body.removeChild(ta);
  }

  function setupTabs() {
    var tabs = document.querySelectorAll(".tab");
    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        tabs.forEach(function (t) { t.classList.remove("active"); });
        tab.classList.add("active");
        var name = tab.getAttribute("data-tab");
        document.getElementById("tab-tree").hidden = name !== "tree";
        document.getElementById("tab-flat").hidden = name !== "flat";
      });
    });
  }

  el.diffBtn.addEventListener("click", runDiff);
  el.sampleBtn.addEventListener("click", loadSample);
  el.clearBtn.addEventListener("click", clearAll);
  el.copyFlat.addEventListener("click", copyFlat);
  setupTabs();
})();
