# JSON Structural Diff

Paste two JSON payloads and get a structural diff: added, removed, and changed keys with their paths. Type changes (e.g. `1` vs `"1"`) are highlighted separately from value changes. Arrays can be matched by an optional key field so reordered lists do not produce false diffs. Key order is ignored by default, specified paths (timestamps, request IDs) can be ignored, and the diff can be exported as a flat list of paths for pasting into a bug report.

Everything runs client-side in the browser. Nothing is uploaded and there are no network requests.

## What it does

- Parses two JSON payloads (left = before, right = after).
- Reports each difference as one of:
  - **added** &mdash; key present only on the right
  - **removed** &mdash; key present only on the left
  - **changed** &mdash; same type, different value
  - **type** &mdash; same path, different JSON type (number vs string, null vs object, etc.)
- Paths are dotted for objects (`a.b.c`) and bracketed for arrays (`items[0]`).
- **Array matching by key:** set an array match key (e.g. `id`). Array items are then matched by that field instead of by index, so reordering a list produces no diff. Items without the key fall back to index matching.
- **Ignore paths:** one per line. Exact paths (`meta.timestamp`) or wildcards (`meta.*`, `items[*].updatedAt`).
- **Ignore key order:** on by default; object key order never affects the result.
- **Flat export:** a plain list of `kind path` lines, copyable with one click.

## How to run

Open `index.html` directly in a browser (double-click it, or use `File > Open`). It works offline from the file system &mdash; no server, no build step, no dependencies.

Click **Load sample** to see a worked example, then **Diff**.

## How to test

The logic lives in `assets/logic.js` as pure functions. The test suite uses only Node's built-in `assert`:

```
node tests/logic.test.js
```

It prints one `ok - ...` line per check and finishes with `ok - N checks passed`. It exits non-zero on the first failure.

## Limits

- Compares JSON values only. It does not diff raw text, comments, or formatting.
- Numbers are compared with strict equality; `1` and `1.0` parse to the same number and are not reported as different.
- Array key matching uses the first occurrence of each key value; duplicate keys in one array are not fully disambiguated.
- Ignore patterns support `*` (any run of non-dot characters) and `[*]` (any array index). They are not full regular expressions.
- Very large payloads are parsed and walked in memory in the browser tab; there is no streaming.
- The flat export is a list of paths, not a patch format; it cannot be re-applied automatically.
