import assert from "node:assert/strict";
import test from "node:test";
import {
  decodeBase64,
  decodeJwt,
  decodeUrl,
  encodeBase64,
  encodeUrl,
  findRegexMatches,
  formatJson,
  generatePassword,
  parseTimestamp,
} from "../utils.mjs";

test("formats JSON and rejects invalid JSON", () => {
  assert.equal(formatJson('{"b":2,"a":[true]}'), '{\n  "b": 2,\n  "a": [\n    true\n  ]\n}');
  assert.throws(() => formatJson("{nope}"));
});

test("Base64 round-trips Unicode text", () => {
  const input = "Citrine ✦ नमस्ते";
  assert.equal(decodeBase64(encodeBase64(input)), input);
  assert.throws(() => decodeBase64("not valid!"));
});

test("parses Unix seconds and ISO dates", () => {
  assert.equal(parseTimestamp("0").iso, "1970-01-01T00:00:00.000Z");
  assert.equal(parseTimestamp("2026-01-02T03:04:05Z").seconds, 1767323045);
});

test("generates a password containing each selected character family", () => {
  const password = generatePassword({ length: 24 });
  assert.match(password, /[A-Z]/);
  assert.match(password, /[a-z]/);
  assert.match(password, /\d/);
  assert.match(password, /[!@#$%*+\-_=?.]/);
});

test("finds regular-expression matches without looping on empty matches", () => {
  const result = findRegexMatches("", "", "abc");
  assert.equal(result.matches.length, 4);
  assert.deepEqual(findRegexMatches("a(\\d)", "", "a1 a2").matches.map((item) => item.groups), [["1"], ["2"]]);
});

test("decodes a JWT payload but makes no verification claim", () => {
  const token = "eyJhbGciOiJub25lIn0.eyJzdWIiOiIxMjMiLCJuYW1lIjoiQ2l0cmluZSJ9.";
  assert.deepEqual(decodeJwt(token).payload, { sub: "123", name: "Citrine" });
});

test("URL encoding round-trips reserved characters", () => {
  const input = "a query & emoji ✦";
  assert.equal(decodeUrl(encodeUrl(input)), input);
});
