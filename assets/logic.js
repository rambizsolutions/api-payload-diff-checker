(function (root) {
  "use strict";

  // ---------- helpers ----------

  function typeOf(value) {
    if (value === null) return "null";
    if (Array.isArray(value)) return "array";
    return typeof value;
  }

  function isPlainObject(value) {
    return typeOf(value) === "object";
  }

  function joinPath(base, segment) {
    if (segment === null || segment === undefined) return base;
    if (base === "") return String(segment);
    return base + "." + String(segment);
  }

  function joinIndex(base, index) {
    return base + "[" + index + "]";
  }

  // Convert a wildcard pattern like meta.* or items[*].updatedAt into a RegExp.
  function patternToRegExp(pattern) {
    var escaped = pattern.replace(/[.+?^${}()|\\]/g, "\\$&");
    escaped = escaped.replace(/\*/g, "[^.]*");
    escaped = escaped.replace(/\[\*\]/g, "\\[[0-9]+\\]");
    return new RegExp("^" + escaped + "$");
  }

  function buildIgnoreMatchers(ignorePaths) {
    if (!ignorePaths) return [];
    var list = Array.isArray(ignorePaths)
      ? ignorePaths
      : String(ignorePaths).split(/\r?\n/);
    return list
      .map(function (p) { return String(p).trim(); })
      .filter(function (p) { return p.length > 0; })
      .map(function (p) {
        if (p.indexOf("*") === -1) {
          return function (path) { return path === p; };
        }
        var re = patternToRegExp(p);
        return function (path) { return re.test(path); };
      });
  }

  function isIgnored(path, matchers) {
    for (var i = 0; i < matchers.length; i++) {
      if (matchers[i](path)) return true;
    }
    return false;
  }

  // ---------- core diff ----------

  // Options:
  //   arrayKey: string|null  -> match array items by this field
  //   ignorePaths: string[]  -> paths (or wildcard patterns) to skip
  //   ignoreKeyOrder: boolean (default true) -> object key order never matters
  function diff(left, right, options) {
    options = options || {};
    var arrayKey = options.arrayKey || null;
    var matchers = buildIgnoreMatchers(options.ignorePaths);
    var entries = [];

    function walk(a, b, path) {
      if (isIgnored(path, matchers)) return;

      var ta = typeOf(a);
      var tb = typeOf(b);

      if (ta !== tb) {
        entries.push({ kind: "type", path: path, from: ta, to: tb, oldValue: a, newValue: b });
        return;
      }

      if (ta === "array") {
        walkArray(a, b, path);
        return;
      }

      if (ta === "object") {
        walkObject(a, b, path);
        return;
      }

      // primitives
      if (a !== b) {
        entries.push({ kind: "changed", path: path, oldValue: a, newValue: b });
      }
    }

    function walkObject(a, b, path) {
      var keys = {};
      Object.keys(a).forEach(function (k) { keys[k] = true; });
      Object.keys(b).forEach(function (k) { keys[k] = true; });

      Object.keys(keys).forEach(function (k) {
        var childPath = joinPath(path, k);
        var hasA = Object.prototype.hasOwnProperty.call(a, k);
        var hasB = Object.prototype.hasOwnProperty.call(b, k);
        if (hasA && !hasB) {
          if (!isIgnored(childPath, matchers)) {
            entries.push({ kind: "removed", path: childPath, oldValue: a[k] });
          }
        } else if (!hasA && hasB) {
          if (!isIgnored(childPath, matchers)) {
            entries.push({ kind: "added", path: childPath, newValue: b[k] });
          }
        } else {
          walk(a[k], b[k], childPath);
        }
      });
    }

    function walkArray(a, b, path) {
      if (arrayKey) {
        walkArrayByKey(a, b, path);
      } else {
        walkArrayByIndex(a, b, path);
      }
    }

    function walkArrayByIndex(a, b, path) {
      var max = Math.max(a.length, b.length);
      for (var i = 0; i < max; i++) {
        var childPath = joinIndex(path, i);
        if (isIgnored(childPath, matchers)) continue;
        if (i >= a.length) {
          entries.push({ kind: "added", path: childPath, newValue: b[i] });
        } else if (i >= b.length) {
          entries.push({ kind: "removed", path: childPath, oldValue: a[i] });
        } else {
          walk(a[i], b[i], childPath);
        }
      }
    }

    function keyOf(item) {
      if (isPlainObject(item) && Object.prototype.hasOwnProperty.call(item, arrayKey)) {
        return String(item[arrayKey]);
      }
      return null;
    }

    function walkArrayByKey(a, b, path) {
      var aMap = {};
      var bMap = {};
      var aOrder = [];
      var bOrder = [];
      var i, k;

      for (i = 0; i < a.length; i++) {
        k = keyOf(a[i]);
        if (k === null) {
          // fall back to index-based for items without the key
          walkArrayByIndex([a[i]], b[i] !== undefined ? [b[i]] : [], joinIndex(path, i));
          continue;
        }
        if (!Object.prototype.hasOwnProperty.call(aMap, k)) {
          aMap[k] = a[i];
          aOrder.push(k);
        }
      }
      for (i = 0; i < b.length; i++) {
        k = keyOf(b[i]);
        if (k === null) continue;
        if (!Object.prototype.hasOwnProperty.call(bMap, k)) {
          bMap[k] = b[i];
          bOrder.push(k);
        }
      }

      aOrder.forEach(function (key) {
        var childPath = joinPath(path, key);
        if (isIgnored(childPath, matchers)) return;
        if (!Object.prototype.hasOwnProperty.call(bMap, key)) {
          entries.push({ kind: "removed", path: childPath, oldValue: aMap[key] });
        } else {
          walk(aMap[key], bMap[key], childPath);
        }
      });

      bOrder.forEach(function (key) {
        var childPath = joinPath(path, key);
        if (isIgnored(childPath, matchers)) return;
        if (!Object.prototype.hasOwnProperty.call(aMap, key)) {
          entries.push({ kind: "added", path: childPath, newValue: bMap[key] });
        }
      });
    }

    walk(left, right, "");

    // stable ordering: by path then kind
    entries.sort(function (x, y) {
      if (x.path < y.path) return -1;
      if (x.path > y.path) return 1;
      return x.kind < y.kind ? -1 : x.kind > y.kind ? 1 : 0;
    });

    return entries;
  }

  // Flat list of paths for pasting into a bug report.
  function toFlatList(entries) {
    return entries.map(function (e) {
      var label = e.kind === "type" ? "type-change" : e.kind;
      return label + " " + (e.path === "" ? "(root)" : e.path);
    });
  }

  function summarize(entries) {
    var s = { added: 0, removed: 0, changed: 0, type: 0, total: entries.length };
    entries.forEach(function (e) {
      if (e.kind === "added") s.added++;
      else if (e.kind === "removed") s.removed++;
      else if (e.kind === "changed") s.changed++;
      else if (e.kind === "type") s.type++;
    });
    return s;
  }

  function parseJson(text) {
    try {
      return { ok: true, value: JSON.parse(text) };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }

  var api = {
    diff: diff,
    toFlatList: toFlatList,
    summarize: summarize,
    parseJson: parseJson,
    typeOf: typeOf,
    buildIgnoreMatchers: buildIgnoreMatchers
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.JsonDiffLogic = api;
  }
})(typeof window !== "undefined" ? window : null);
