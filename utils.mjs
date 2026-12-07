const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });

function requireCrypto() {
  if (!globalThis.crypto?.getRandomValues) {
    throw new Error("This browser does not provide secure random values.");
  }
  return globalThis.crypto;
}

function bytesToBinary(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return binary;
}

function binaryToBytes(binary) {
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

export function formatJson(source, indent = 2) {
  return JSON.stringify(JSON.parse(source), null, indent);
}

export function encodeBase64(source) {
  return btoa(bytesToBinary(encoder.encode(source)));
}

export function decodeBase64(source) {
  const compact = source.replace(/\s/g, "");
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(compact)) {
    throw new Error("Enter valid Base64 text.");
  }
  return decoder.decode(binaryToBytes(atob(compact)));
}

export function parseTimestamp(source) {
  const value = source.trim();
  if (!value) throw new Error("Enter a Unix timestamp or date.");

  const numberValue = Number(value);
  const milliseconds = Number.isFinite(numberValue) && /^-?\d+(?:\.\d+)?$/.test(value)
    ? Math.abs(numberValue) < 100_000_000_000 ? numberValue * 1000 : numberValue
    : Date.parse(value);
  const date = new Date(milliseconds);
  if (Number.isNaN(date.getTime())) throw new Error("That date or timestamp is not valid.");

  return {
    milliseconds: date.getTime(),
    seconds: Math.floor(date.getTime() / 1000),
    iso: date.toISOString(),
    local: date.toLocaleString(),
  };
}

function secureIndex(size) {
  const crypto = requireCrypto();
  const limit = 256 - (256 % size);
  const value = new Uint8Array(1);
  do crypto.getRandomValues(value); while (value[0] >= limit);
  return value[0] % size;
}

export function generatePassword({
  length = 18,
  upper = true,
  lower = true,
  numbers = true,
  symbols = true,
} = {}) {
  const groups = [
    upper && "ABCDEFGHJKLMNPQRSTUVWXYZ",
    lower && "abcdefghijkmnopqrstuvwxyz",
    numbers && "23456789",
    symbols && "!@#$%*+-_=?.",
  ].filter(Boolean);
  if (!groups.length) throw new Error("Choose at least one character set.");
  if (length < groups.length) throw new Error("Length must cover each selected character set.");

  const alphabet = groups.join("");
  const characters = groups.map((group) => group[secureIndex(group.length)]);
  while (characters.length < length) characters.push(alphabet[secureIndex(alphabet.length)]);

  for (let index = characters.length - 1; index > 0; index -= 1) {
    const target = secureIndex(index + 1);
    [characters[index], characters[target]] = [characters[target], characters[index]];
  }
  return characters.join("");
}

export function findRegexMatches(pattern, flags, source, maxMatches = 500) {
  const uniqueFlags = [...new Set(flags.replace(/g/g, "").split(""))].join("");
  const expression = new RegExp(pattern, `${uniqueFlags}g`);
  const matches = [];
  let match;
  while ((match = expression.exec(source)) !== null && matches.length < maxMatches) {
    matches.push({ value: match[0], index: match.index, groups: [...match].slice(1) });
    if (match[0] === "") expression.lastIndex += 1;
  }
  return { matches, truncated: matches.length === maxMatches };
}

function decodeBase64Url(source) {
  const normalized = source.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(normalized.length + ((4 - normalized.length % 4) % 4), "=");
  return decodeBase64(padded);
}

export function decodeJwt(token) {
  const [header, payload, signature] = token.trim().split(".");
  if (!header || !payload || signature === undefined) {
    throw new Error("A JWT needs header, payload, and signature sections.");
  }
  try {
    return {
      header: JSON.parse(decodeBase64Url(header)),
      payload: JSON.parse(decodeBase64Url(payload)),
      signature,
    };
  } catch {
    throw new Error("The JWT header or payload is not valid Base64URL JSON.");
  }
}

export async function hashText(source, algorithm = "SHA-256") {
  if (!globalThis.crypto?.subtle) throw new Error("This browser does not provide Web Crypto.");
  const result = await globalThis.crypto.subtle.digest(algorithm, encoder.encode(source));
  return [...new Uint8Array(result)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function encodeUrl(source) {
  return encodeURIComponent(source);
}

export function decodeUrl(source) {
  try {
    return decodeURIComponent(source);
  } catch {
    throw new Error("Enter valid percent-encoded text.");
  }
}
