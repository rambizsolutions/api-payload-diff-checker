"use strict";

var assert = require("assert");
var Logic = require("../assets/logic.js");

var checks = 0;
function check(name, fn) {
  fn();
  checks++;
  console.log("ok - " + name);
}

// 1. identical objects produce no diff
check("identical objects produce no diff", function () {
  var d = Logic.diff({ a: 1, b: 2 }, { a: 1, b: 2 });
  assert.deepStrictEqual(d, []);
});

// 2. key order does not matter
check("key order does not matter", function () {
  var d = Logic.diff({ a: 1, b: 2 }, { b: 2, a: 1 });
  assert.deepStrictEqual(d, []);
});

// 3. added key
check("detects added key", function () {
  var d = Logic.diff({ a: 1 }, { a: 1, b: 2 });
  assert.strictEqual(d.length, 1);
  assert.strictEqual(d[0].kind, "added");
  assert.strictEqual(d[0].path, "b");
  assert.strictEqual(d[0].newValue, 2);
});

// 4. removed key
check("detects removed key", function () {
  var d = Logic.diff({ a: 1, b: 2 }, { a: 1 });
  assert.strictEqual(d.length, 1);
  assert.strictEqual(d[0].kind, "removed");
  assert.strictEqual(d[0].path, "b");
  assert.strictEqual(d[0].oldValue, 2);
});

// 5. changed value
check("detects changed value", function () {
  var d = Logic.diff({ a: 1 }, { a: 2 });
  assert.strictEqual(d.length, 1);
  assert.strictEqual(d[0].kind, "changed");
  assert.strictEqual(d[0].path, "a");
  assert.strictEqual(d[0].oldValue, 1);
  assert.strictEqual(d[0].newValue, 2);
});

// 6. type change is separate from value change
check("type change is reported separately", function () {
  var d = Logic.diff({ a: 1 }, { a: "1" });
  assert.strictEqual(d.length, 1);
  assert.strictEqual(d[0].kind, "type");
  assert.strictEqual(d[0].from, "number");
  assert.strictEqual(d[0].to, "string");
});

// 7. nested paths
check("nested paths are dotted", function () {
  var d = Logic.diff({ a: { b: { c: 1 } } }, { a: { b: { c: 2 } } });
  assert.strictEqual(d.length, 1);
  assert.strictEqual(d[0].path, "a.b.c");
});

// 8. array by index
check("arrays diff by index when no key given", function () {
  var d = Logic.diff([1, 2, 3], [1, 9, 3]);
  assert.strictEqual(d.length, 1);
  assert.strictEqual(d[0].path, "[1]");
  assert.strictEqual(d[0].kind, "changed");
});

// 9. array matched by key: reorder produces no diff
check("reordered array with key produces no diff", function () {
  var a = [{ id: "x", v: 1 }, { id: "y", v: 2 }];
  var b = [{ id: "y", v: 2 }, { id: "x", v: 1 }];
  var d = Logic.diff(a, b, { arrayKey: "id" });
  assert.deepStrictEqual(d, []);
});

// 10. array matched by key: added item
check("array key detects added item", function () {
  var a = [{ id: "x", v: 1 }];
  var b = [{ id: "x", v: 1 }, { id: "y", v: 2 }];
  var d = Logic.diff(a, b, { arrayKey: "id" });
  assert.strictEqual(d.length, 1);
  assert.strictEqual(d[0].kind, "added");
  assert.strictEqual(d[0].path, "y");
});

// 11. array matched by key: removed item
check("array key detects removed item", function () {
  var a = [{ id: "x", v: 1 }, { id: "y", v: 2 }];
  var b = [{ id: "x", v: 1 }];
  var d = Logic.diff(a, b, { arrayKey: "id" });
  assert.strictEqual(d.length, 1);
  assert.strictEqual(d[0].kind, "removed");
  assert.strictEqual(d[0].path, "y");
});

// 12. array matched by key: changed field
check("array key detects changed field", function () {
  var a = [{ id: "x", v: 1 }];
  var b = [{ id: "x", v: 2 }];
  var d = Logic.diff(a, b, { arrayKey: "id" });
  assert.strictEqual(d.length, 1);
  assert.strictEqual(d[0].kind, "changed");
  assert.strictEqual(d[0].path, "x.v");
});

// 13. ignore exact path
check("ignore exact path", function () {
  var a = { meta: { timestamp: 1, keep: 1 } };
  var b = { meta: { timestamp: 2, keep: 1 } };
  var d = Logic.diff(a, b, { ignorePaths: ["meta.timestamp"] });
  assert.deepStrictEqual(d, []);
});

// 14. ignore wildcard path
check("ignore wildcard path", function () {
  var a = { meta: { timestamp: 1, requestId: "a" } };
  var b = { meta: { timestamp: 2, requestId: "b" } };
  var d = Logic.diff(a, b, { ignorePaths: ["meta.*"] });
  assert.deepStrictEqual(d, []);
});

// 15. ignore array element path
check("ignore array element path", function () {
  var a = [{ id: "x", updatedAt: 1 }];
  var b = [{ id: "x", updatedAt: 2 }];
  var d = Logic.diff(a, b, { arrayKey: "id", ignorePaths: ["x.updatedAt"] });
  assert.deepStrictEqual(d, []);
});

// 16. flat list output
check("flat list output", function () {
  var d = Logic.diff({ a: 1, b: 2 }, { a: 2, c: 3 });
  var flat = Logic.toFlatList(d);
  assert.deepStrictEqual(flat, ["changed a", "removed b", "added c"]);
});

// 17. summarize counts
check("summarize counts by kind", function () {
  var d = Logic.diff({ a: 1, b: 2 }, { a: "1", c: 3 });
  var s = Logic.summarize(d);
  assert.strictEqual(s.type, 1);
  assert.strictEqual(s.removed, 1);
  assert.strictEqual(s.added, 1);
  assert.strictEqual(s.total, 3);
});

// 18. parseJson error handling
check("parseJson reports errors", function () {
  var ok = Logic.parseJson('{"a":1}');
  assert.strictEqual(ok.ok, true);
  assert.strictEqual(ok.value.a, 1);
  var bad = Logic.parseJson('{oops');
  assert.strictEqual(bad.ok, false);
  assert.strictEqual(typeof bad.error, "string");
});

// 19. null vs object is a type change
check("null vs object is a type change", function () {
  var d = Logic.diff({ a: null }, { a: {} });
  assert.strictEqual(d.length, 1);
  assert.strictEqual(d[0].kind, "type");
  assert.strictEqual(d[0].from, "null");
  assert.strictEqual(d[0].to, "object");
});

// 20. array length change by index
check("array length change by index", function () {
  var d = Logic.diff([1, 2], [1, 2, 3]);
  assert.strictEqual(d.length, 1);
  assert.strictEqual(d[0].kind, "added");
  assert.strictEqual(d[0].path, "[2]");
});

console.log("ok - " + checks + " checks passed");
