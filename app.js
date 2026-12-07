import {
  decodeBase64,
  decodeJwt,
  decodeUrl,
  encodeBase64,
  encodeUrl,
  findRegexMatches,
  formatJson,
  generatePassword,
  hashText,
  parseTimestamp,
} from "./utils.mjs";

const tools = [
  { id: "json", title: "JSON Formatter", description: "Format, validate, and tidy JSON.", category: "developer", icon: "{ }" },
  { id: "base64", title: "Base64", description: "Encode or decode text safely.", category: "developer", icon: "B64" },
  { id: "uuid", title: "UUID Generator", description: "Generate private UUID v4 values.", category: "developer", icon: "#" },
  { id: "timestamp", title: "Timestamp", description: "Convert Unix time and dates.", category: "utilities", icon: "◷" },
  { id: "password", title: "Password Generator", description: "Create strong random passwords.", category: "security", icon: "••" },
  { id: "qr", title: "QR Code Generator", description: "Make a QR code from text or a link.", category: "utilities", icon: "▦" },
  { id: "regex", title: "Regex Tester", description: "Test patterns and capture groups.", category: "developer", icon: ".*" },
  { id: "jwt", title: "JWT Decoder", description: "Read header and claims locally.", category: "security", icon: "◇" },
  { id: "hash", title: "Hash Generator", description: "Create SHA hashes with Web Crypto.", category: "developer", icon: "#" },
  { id: "url", title: "URL Encoder", description: "Encode or decode URL components.", category: "developer", icon: "↗" },
];

const state = {
  category: "all",
  favorites: readStore("citrine-favorites", []),
  recents: readStore("citrine-recents", []),
  commandIndex: 0,
  commandResults: [],
};

const toolGrid = document.querySelector("#tool-grid");
const toolCount = document.querySelector("#tool-count");
const recentList = document.querySelector("#recent-list");
const favoriteList = document.querySelector("#favorite-list");
const popularList = document.querySelector("#popular-list");
const commandDialog = document.querySelector("#command-dialog");
const commandInput = document.querySelector("#command-input");
const commandResults = document.querySelector("#command-results");
const toolDialog = document.querySelector("#tool-dialog");
const toast = document.querySelector("#toast");
let toastTimer;

function readStore(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return Array.isArray(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

function saveStore(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* browser storage may be disabled */ }
}

function readPreference(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function toolById(id) {
  return tools.find((tool) => tool.id === id);
}

function iconMarkup(tool) {
  return `<span class="tool-icon ${tool.category}" aria-hidden="true">${tool.icon}</span>`;
}

function renderToolCards() {
  const displayed = state.category === "all" ? tools : tools.filter((tool) => tool.category === state.category);
  toolCount.textContent = `${displayed.length} tool${displayed.length === 1 ? "" : "s"}`;
  toolGrid.innerHTML = displayed.map((tool) => `
    <article class="tool-card">
      <button class="tool-card-open" type="button" data-open="${tool.id}" aria-label="Open ${tool.title}">
        ${iconMarkup(tool)}
        <h3>${tool.title}</h3>
        <p>${tool.description}</p>
        <span class="card-meta"><span class="category-tag">${tool.category}</span><span aria-hidden="true">↗</span></span>
      </button>
      <button class="favorite-toggle ${state.favorites.includes(tool.id) ? "is-favorite" : ""}" type="button" data-favorite="${tool.id}" aria-label="${state.favorites.includes(tool.id) ? "Remove" : "Add"} ${tool.title} ${state.favorites.includes(tool.id) ? "from" : "to"} favorites">★</button>
    </article>
  `).join("");
}

function renderRecents() {
  const recentTools = state.recents.map(toolById).filter(Boolean);
  recentList.innerHTML = recentTools.length ? recentTools.map((tool, index) => `
    <button class="recent-item" type="button" data-open="${tool.id}">
      <span class="list-icon">${tool.icon}</span>
      <span class="list-copy"><strong>${tool.title}</strong><small>${index === 0 ? "Opened just now" : `Opened ${index + 1} tools ago`}</small></span>
      <span class="list-open" aria-hidden="true">↗</span>
    </button>
  `).join("") : `<div class="empty-state">Open a tool and it will appear here.<br />Recent tools live only in this browser.</div>`;
}

function renderFavorites() {
  const favoriteTools = state.favorites.map(toolById).filter(Boolean);
  favoriteList.innerHTML = favoriteTools.length ? favoriteTools.map((tool) => `
    <button class="favorite-item" type="button" data-open="${tool.id}">
      <span class="list-icon">${tool.icon}</span>
      <span class="list-copy"><strong>${tool.title}</strong><small>${tool.category}</small></span>
      <span class="list-open" aria-hidden="true">↗</span>
    </button>
  `).join("") : `<div class="empty-state">Star a tool to keep it close.<br />Favorites stay on this device.</div>`;
}

function renderPopular() {
  popularList.innerHTML = tools.map((tool, index) => `
    <li><button type="button" data-open="${tool.id}"><span class="rank">${String(index + 1).padStart(2, "0")}</span><span><strong>${tool.title}</strong><small>${tool.category}</small></span><span aria-hidden="true">↗</span></button></li>
  `).join("");
}

function toggleFavorite(id) {
  state.favorites = state.favorites.includes(id)
    ? state.favorites.filter((favorite) => favorite !== id)
    : [id, ...state.favorites];
  saveStore("citrine-favorites", state.favorites);
  renderToolCards();
  renderFavorites();
  const tool = toolById(id);
  showToast(state.favorites.includes(id) ? `${tool.title} added to favorites` : `${tool.title} removed from favorites`);
}

function addRecent(id) {
  state.recents = [id, ...state.recents.filter((recent) => recent !== id)].slice(0, 4);
  saveStore("citrine-recents", state.recents);
  renderRecents();
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 2500);
}

async function copyText(value) {
  try {
    await navigator.clipboard.writeText(value);
    showToast("Copied to your clipboard");
  } catch {
    showToast("Clipboard access is unavailable here");
  }
}

function openCommand() {
  if (!commandDialog.open) commandDialog.showModal();
  commandInput.value = "";
  state.commandIndex = 0;
  renderCommandResults();
  requestAnimationFrame(() => commandInput.focus());
}

function renderCommandResults() {
  const needle = commandInput.value.trim().toLowerCase();
  state.commandResults = tools.filter((tool) => `${tool.title} ${tool.description} ${tool.category}`.toLowerCase().includes(needle));
  if (state.commandIndex >= state.commandResults.length) state.commandIndex = 0;
  commandResults.innerHTML = state.commandResults.length ? state.commandResults.map((tool, index) => `
    <button class="command-result ${index === state.commandIndex ? "is-highlighted" : ""}" type="button" data-command-open="${tool.id}">
      ${iconMarkup(tool)}<span><strong>${tool.title}</strong><small>${tool.description}</small></span><kbd>${index + 1}</kbd>
    </button>
  `).join("") : `<div class="empty-state">No tools match that search.</div>`;
}

function closeCommand() {
  if (commandDialog.open) commandDialog.close();
}

function toolShell(tool, body) {
  return `
    <header class="tool-head">
      ${iconMarkup(tool)}
      <div><h2 id="tool-title">${tool.title}</h2><p>${tool.description} Everything runs in your browser.</p></div>
      <button class="icon-button" data-close-tool type="button" aria-label="Close ${tool.title}">×</button>
    </header>
    <div class="tool-body">${body}</div>
  `;
}

function setStatus(element, message = "", kind = "") {
  element.textContent = message;
  element.className = `status-message ${kind}`;
  element.setAttribute("role", "status");
  element.setAttribute("aria-live", kind === "error" ? "assertive" : "polite");
}

function writeOutput(element, value) {
  element.textContent = value;
}

function setupJson() {
  const input = toolDialog.querySelector("#json-input");
  const output = toolDialog.querySelector("#json-output");
  const status = toolDialog.querySelector("#json-status");
  const run = (space) => {
    try { writeOutput(output, space ? formatJson(input.value, space) : JSON.stringify(JSON.parse(input.value))); setStatus(status, "Valid JSON", "success"); }
    catch (error) { writeOutput(output, ""); setStatus(status, error.message, "error"); }
  };
  toolDialog.querySelector("#json-format").addEventListener("click", () => run(2));
  toolDialog.querySelector("#json-minify").addEventListener("click", () => run(0));
  toolDialog.querySelector("#json-copy").addEventListener("click", () => copyText(output.textContent));
  run(2);
}

function setupBase64() {
  const input = toolDialog.querySelector("#base64-input");
  const mode = toolDialog.querySelector("#base64-mode");
  const output = toolDialog.querySelector("#base64-output");
  const status = toolDialog.querySelector("#base64-status");
  const run = () => {
    try { writeOutput(output, mode.value === "encode" ? encodeBase64(input.value) : decodeBase64(input.value)); setStatus(status, "Done", "success"); }
    catch (error) { writeOutput(output, ""); setStatus(status, error.message, "error"); }
  };
  toolDialog.querySelector("#base64-run").addEventListener("click", run);
  toolDialog.querySelector("#base64-copy").addEventListener("click", () => copyText(output.textContent));
  mode.addEventListener("change", () => { input.placeholder = mode.value === "encode" ? "Enter plain text" : "Enter Base64"; run(); });
  run();
}

function setupUuid() {
  const count = toolDialog.querySelector("#uuid-count");
  const output = toolDialog.querySelector("#uuid-output");
  const create = () => {
    const amount = Math.max(1, Math.min(50, Number(count.value) || 1));
    writeOutput(output, Array.from({ length: amount }, () => crypto.randomUUID()).join("\n"));
  };
  toolDialog.querySelector("#uuid-generate").addEventListener("click", create);
  toolDialog.querySelector("#uuid-copy").addEventListener("click", () => copyText(output.textContent));
  create();
}

function setupTimestamp() {
  const input = toolDialog.querySelector("#timestamp-input");
  const output = toolDialog.querySelector("#timestamp-output");
  const status = toolDialog.querySelector("#timestamp-status");
  const run = () => {
    try {
      const result = parseTimestamp(input.value);
      writeOutput(output, `Unix seconds  ${result.seconds}\nMilliseconds  ${result.milliseconds}\nISO 8601     ${result.iso}\nLocal        ${result.local}`);
      setStatus(status, "Converted", "success");
    } catch (error) { writeOutput(output, ""); setStatus(status, error.message, "error"); }
  };
  toolDialog.querySelector("#timestamp-run").addEventListener("click", run);
  toolDialog.querySelector("#timestamp-now").addEventListener("click", () => { input.value = String(Math.floor(Date.now() / 1000)); run(); });
  toolDialog.querySelector("#timestamp-copy").addEventListener("click", () => copyText(output.textContent));
  run();
}

function setupPassword() {
  const length = toolDialog.querySelector("#password-length");
  const number = toolDialog.querySelector("#password-number");
  const output = toolDialog.querySelector("#password-output");
  const status = toolDialog.querySelector("#password-status");
  const meter = toolDialog.querySelectorAll(".strength-meter i");
  const sync = () => { number.value = length.value; };
  const run = () => {
    try {
      const value = generatePassword({
        length: Number(length.value),
        upper: toolDialog.querySelector("#upper").checked,
        lower: toolDialog.querySelector("#lower").checked,
        numbers: toolDialog.querySelector("#numbers").checked,
        symbols: toolDialog.querySelector("#symbols").checked,
      });
      writeOutput(output, value);
      const strength = Number(length.value) >= 20 ? 4 : Number(length.value) >= 14 ? 3 : 2;
      meter.forEach((item, index) => item.classList.toggle("is-active", index < strength));
      setStatus(status, `${length.value} characters · generated with secure browser randomness`, "success");
    } catch (error) { setStatus(status, error.message, "error"); }
  };
  length.addEventListener("input", sync);
  number.addEventListener("change", () => { length.value = Math.max(8, Math.min(64, Number(number.value) || 18)); sync(); run(); });
  toolDialog.querySelector("#password-generate").addEventListener("click", run);
  toolDialog.querySelector("#password-copy").addEventListener("click", () => copyText(output.textContent));
  run();
}

function setupQr() {
  const input = toolDialog.querySelector("#qr-input");
  const canvas = toolDialog.querySelector("#qr-canvas");
  const status = toolDialog.querySelector("#qr-status");
  const run = async () => {
    if (!input.value.trim()) return setStatus(status, "Enter text or a link first.", "error");
    if (!window.QRCode?.toCanvas) return setStatus(status, "The QR renderer is still loading. Try again in a moment.", "error");
    try {
      await window.QRCode.toCanvas(canvas, input.value, { width: 240, margin: 2, color: { dark: "#1d1f28", light: "#ffffff" } });
      setStatus(status, "QR code generated locally", "success");
    } catch (error) { setStatus(status, error.message || "Could not generate that QR code.", "error"); }
  };
  toolDialog.querySelector("#qr-generate").addEventListener("click", run);
  toolDialog.querySelector("#qr-download").addEventListener("click", () => {
    if (!canvas.width) return showToast("Generate a QR code first");
    const link = document.createElement("a");
    link.download = "citrine-qr.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  });
  run();
}

function setupRegex() {
  const pattern = toolDialog.querySelector("#regex-pattern");
  const flags = toolDialog.querySelector("#regex-flags");
  const source = toolDialog.querySelector("#regex-source");
  const list = toolDialog.querySelector("#regex-list");
  const status = toolDialog.querySelector("#regex-status");
  const run = () => {
    try {
      const { matches, truncated } = findRegexMatches(pattern.value, flags.value, source.value);
      list.replaceChildren();
      matches.forEach((item) => {
        const entry = document.createElement("div");
        entry.className = "match-item";
        const value = document.createElement("code");
        value.textContent = item.value || "(empty match)";
        const detail = document.createElement("small");
        detail.textContent = `Index ${item.index}${item.groups.length ? ` · Groups: ${item.groups.map((group) => group ?? "∅").join(" | ")}` : ""}`;
        entry.append(value, detail);
        list.append(entry);
      });
      setStatus(status, `${matches.length} match${matches.length === 1 ? "" : "es"}${truncated ? " (first 500 shown)" : ""}`, matches.length ? "success" : "");
    } catch (error) { list.replaceChildren(); setStatus(status, error.message, "error"); }
  };
  toolDialog.querySelector("#regex-run").addEventListener("click", run);
  run();
}

function setupJwt() {
  const input = toolDialog.querySelector("#jwt-input");
  const header = toolDialog.querySelector("#jwt-header");
  const payload = toolDialog.querySelector("#jwt-payload");
  const status = toolDialog.querySelector("#jwt-status");
  const run = () => {
    try {
      const result = decodeJwt(input.value);
      writeOutput(header, JSON.stringify(result.header, null, 2));
      writeOutput(payload, JSON.stringify(result.payload, null, 2));
      setStatus(status, "Decoded locally. Signature has not been verified.", "success");
    } catch (error) { writeOutput(header, ""); writeOutput(payload, ""); setStatus(status, error.message, "error"); }
  };
  toolDialog.querySelector("#jwt-run").addEventListener("click", run);
  toolDialog.querySelector("#jwt-copy").addEventListener("click", () => copyText(payload.textContent));
  run();
}

function setupHash() {
  const input = toolDialog.querySelector("#hash-input");
  const algorithm = toolDialog.querySelector("#hash-algorithm");
  const output = toolDialog.querySelector("#hash-output");
  const status = toolDialog.querySelector("#hash-status");
  const run = async () => {
    try { writeOutput(output, await hashText(input.value, algorithm.value)); setStatus(status, `${algorithm.value} digest created locally`, "success"); }
    catch (error) { writeOutput(output, ""); setStatus(status, error.message, "error"); }
  };
  toolDialog.querySelector("#hash-run").addEventListener("click", run);
  toolDialog.querySelector("#hash-copy").addEventListener("click", () => copyText(output.textContent));
  run();
}

function setupUrl() {
  const input = toolDialog.querySelector("#url-input");
  const mode = toolDialog.querySelector("#url-mode");
  const output = toolDialog.querySelector("#url-output");
  const status = toolDialog.querySelector("#url-status");
  const run = () => {
    try { writeOutput(output, mode.value === "encode" ? encodeUrl(input.value) : decodeUrl(input.value)); setStatus(status, "Done", "success"); }
    catch (error) { writeOutput(output, ""); setStatus(status, error.message, "error"); }
  };
  toolDialog.querySelector("#url-run").addEventListener("click", run);
  toolDialog.querySelector("#url-copy").addEventListener("click", () => copyText(output.textContent));
  mode.addEventListener("change", run);
  run();
}

function openTool(id) {
  const tool = toolById(id);
  if (!tool) return;
  closeCommand();
  addRecent(id);
  const bodies = {
    json: `<div class="tool-layout"><div><label class="field-label" for="json-input">Paste JSON</label><textarea id="json-input" class="text-field" spellcheck="false">{"project":"Citrine","private":true,"tools":["JSON","Regex"]}</textarea><div class="tool-actions"><button id="json-format" class="action-button" type="button">Format JSON</button><button id="json-minify" class="secondary-button" type="button">Minify</button></div></div><div><span class="field-label">Output</span><pre id="json-output" class="output-field"></pre><div class="tool-actions"><button id="json-copy" class="secondary-button" type="button">Copy result</button></div></div></div><p id="json-status" class="status-message"></p>`,
    base64: `<div class="tool-layout"><div><label class="field-label" for="base64-input">Input <select id="base64-mode" aria-label="Base64 mode"><option value="encode">Encode text</option><option value="decode">Decode Base64</option></select></label><textarea id="base64-input" class="text-field" spellcheck="false">Citrine ✦</textarea><div class="tool-actions"><button id="base64-run" class="action-button" type="button">Convert</button></div></div><div><span class="field-label">Output</span><pre id="base64-output" class="output-field"></pre><div class="tool-actions"><button id="base64-copy" class="secondary-button" type="button">Copy result</button></div></div></div><p id="base64-status" class="status-message"></p>`,
    uuid: `<div class="single-tool"><div class="form-row"><label class="form-control" for="uuid-count">How many UUID v4 values?<input id="uuid-count" type="number" min="1" max="50" value="3" /></label><button id="uuid-generate" class="action-button" type="button">Generate UUIDs</button></div><pre id="uuid-output" class="output-field"></pre><div class="tool-actions"><button id="uuid-copy" class="secondary-button" type="button">Copy all</button></div></div>`,
    timestamp: `<div class="single-tool"><div class="form-row"><label class="form-control" for="timestamp-input">Unix seconds, milliseconds, or date<input id="timestamp-input" type="text" value="${Math.floor(Date.now() / 1000)}" /></label><button id="timestamp-run" class="action-button" type="button">Convert</button><button id="timestamp-now" class="secondary-button" type="button">Use now</button></div><pre id="timestamp-output" class="output-field"></pre><div class="tool-actions"><button id="timestamp-copy" class="secondary-button" type="button">Copy result</button></div><p id="timestamp-status" class="status-message"></p></div>`,
    password: `<div class="single-tool"><div class="form-row"><label class="form-control" for="password-length">Length <input id="password-number" aria-label="Password length" type="number" min="8" max="64" value="18" /></label><label class="form-control" for="password-length">Adjust <input id="password-length" type="range" min="8" max="64" value="18" /></label></div><div class="check-row"><label><input id="upper" type="checkbox" checked /> Uppercase</label><label><input id="lower" type="checkbox" checked /> Lowercase</label><label><input id="numbers" type="checkbox" checked /> Numbers</label><label><input id="symbols" type="checkbox" checked /> Symbols</label></div><div class="result-card"><code id="password-output" class="password-output"></code></div><div class="strength-meter" aria-label="Password strength"><i></i><i></i><i></i><i></i></div><div class="tool-actions"><button id="password-generate" class="action-button" type="button">Generate password</button><button id="password-copy" class="secondary-button" type="button">Copy password</button></div><p id="password-status" class="status-message"></p></div>`,
    qr: `<div class="tool-layout"><div class="single-tool"><label class="field-label" for="qr-input">Text or URL</label><textarea id="qr-input" class="text-field" spellcheck="false">https://example.com</textarea><div class="tool-actions"><button id="qr-generate" class="action-button" type="button">Generate QR code</button><button id="qr-download" class="secondary-button" type="button">Save PNG</button></div><p id="qr-status" class="status-message"></p></div><div class="qr-stage"><canvas id="qr-canvas" aria-label="Generated QR code"></canvas></div></div>`,
    regex: `<div class="single-tool"><div class="form-row"><label class="form-control" for="regex-pattern">Pattern <input id="regex-pattern" type="text" value="\\b(\\w+)@([\\w.-]+\\.\\w+)\\b" /></label><label class="form-control" for="regex-flags">Flags <input id="regex-flags" type="text" value="gi" /></label><button id="regex-run" class="action-button" type="button">Test pattern</button></div><label class="field-label" for="regex-source">Test text</label><textarea id="regex-source" class="text-field" spellcheck="false">Reach ana@example.com or team@citrine.tools for details.</textarea><div id="regex-list" class="match-list"></div><p id="regex-status" class="status-message"></p></div>`,
    jwt: `<div class="single-tool"><div class="notice">JWT Decoder reads the header and payload in your browser. It cannot prove a token is authentic or safe.</div><label class="field-label" for="jwt-input">JWT</label><textarea id="jwt-input" class="text-field" spellcheck="false">eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJzdWIiOiJjaXRyaW5lIiwicm9sZSI6ImxvY2FsIiwiaWF0IjoxNzAwMDAwMDAwfQ.</textarea><div class="tool-actions"><button id="jwt-run" class="action-button" type="button">Decode token</button><button id="jwt-copy" class="secondary-button" type="button">Copy payload</button></div><div class="jwt-output"><div><span class="field-label">Header</span><pre id="jwt-header" class="output-field"></pre></div><div><span class="field-label">Payload</span><pre id="jwt-payload" class="output-field"></pre></div></div><p id="jwt-status" class="status-message"></p></div>`,
    hash: `<div class="single-tool"><div class="form-row"><label class="form-control" for="hash-algorithm">Algorithm <select id="hash-algorithm"><option>SHA-256</option><option>SHA-384</option><option>SHA-512</option></select></label><button id="hash-run" class="action-button" type="button">Create hash</button></div><label class="field-label" for="hash-input">Text to hash</label><textarea id="hash-input" class="text-field" spellcheck="false">Citrine keeps inputs local.</textarea><div class="result-card"><code id="hash-output"></code></div><div class="tool-actions"><button id="hash-copy" class="secondary-button" type="button">Copy hash</button></div><p id="hash-status" class="status-message"></p></div>`,
    url: `<div class="tool-layout"><div><label class="field-label" for="url-input">Input <select id="url-mode" aria-label="URL conversion mode"><option value="encode">Encode component</option><option value="decode">Decode component</option></select></label><textarea id="url-input" class="text-field" spellcheck="false">a query & emoji ✦</textarea><div class="tool-actions"><button id="url-run" class="action-button" type="button">Convert</button></div></div><div><span class="field-label">Output</span><pre id="url-output" class="output-field"></pre><div class="tool-actions"><button id="url-copy" class="secondary-button" type="button">Copy result</button></div></div></div><p id="url-status" class="status-message"></p>`,
  };
  toolDialog.innerHTML = toolShell(tool, bodies[id]);
  if (!toolDialog.open) toolDialog.showModal();
  toolDialog.querySelector("[data-close-tool]").addEventListener("click", () => toolDialog.close());
  ({ json: setupJson, base64: setupBase64, uuid: setupUuid, timestamp: setupTimestamp, password: setupPassword, qr: setupQr, regex: setupRegex, jwt: setupJwt, hash: setupHash, url: setupUrl })[id]();
}

function handleOpenClick(event) {
  const target = event.target.closest("[data-open]");
  if (target) openTool(target.dataset.open);
}

toolGrid.addEventListener("click", (event) => {
  const favorite = event.target.closest("[data-favorite]");
  if (favorite) return toggleFavorite(favorite.dataset.favorite);
  handleOpenClick(event);
});
recentList.addEventListener("click", handleOpenClick);
favoriteList.addEventListener("click", handleOpenClick);
popularList.addEventListener("click", handleOpenClick);

document.querySelectorAll("[data-category]").forEach((button) => button.addEventListener("click", () => {
  state.category = button.dataset.category;
  document.querySelectorAll("[data-category]").forEach((item) => item.classList.toggle("is-selected", item === button));
  renderToolCards();
  document.querySelector("#quick-title").scrollIntoView({ behavior: "smooth", block: "start" });
}));

document.querySelector("#search-launch").addEventListener("click", openCommand);
document.querySelector("#topbar-search").addEventListener("click", openCommand);
document.querySelector("#hero-search").addEventListener("click", openCommand);
document.querySelector("[data-close-command]").addEventListener("click", closeCommand);
document.querySelector("#explore-tools").addEventListener("click", () => document.querySelector("#quick-title").scrollIntoView({ behavior: "smooth", block: "start" }));
document.querySelector("#recent-link").addEventListener("click", () => recentList.closest(".workspace-grid").scrollIntoView({ behavior: "smooth", block: "start" }));
document.querySelector("#favorites-link").addEventListener("click", () => favoriteList.closest(".workspace-grid").scrollIntoView({ behavior: "smooth", block: "start" }));
document.querySelector("#clear-recents").addEventListener("click", () => { state.recents = []; saveStore("citrine-recents", state.recents); renderRecents(); showToast("Recent tools cleared"); });

commandInput.addEventListener("input", () => { state.commandIndex = 0; renderCommandResults(); });
commandResults.addEventListener("click", (event) => { const target = event.target.closest("[data-command-open]"); if (target) openTool(target.dataset.commandOpen); });
document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); openCommand(); return; }
  if (!commandDialog.open) return;
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    const direction = event.key === "ArrowDown" ? 1 : -1;
    state.commandIndex = (state.commandIndex + direction + state.commandResults.length) % state.commandResults.length;
    renderCommandResults();
  }
  if (event.key === "Enter" && state.commandResults[state.commandIndex]) { event.preventDefault(); openTool(state.commandResults[state.commandIndex].id); }
});

const themeButton = document.querySelector("#theme-toggle");
function setTheme(theme) {
  document.body.classList.toggle("dark", theme === "dark");
  themeButton.setAttribute("aria-label", `Switch to ${theme === "dark" ? "light" : "dark"} theme`);
  themeButton.textContent = theme === "dark" ? "☀" : "◐";
  try { localStorage.setItem("citrine-theme", theme); } catch { /* optional preference */ }
}
setTheme(readPreference("citrine-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
themeButton.addEventListener("click", () => setTheme(document.body.classList.contains("dark") ? "light" : "dark"));

const sidebar = document.querySelector("#sidebar");
const appShell = document.querySelector(".app-shell");
const sidebarToggle = document.querySelector("#sidebar-toggle");
document.querySelector("#mobile-menu").addEventListener("click", () => sidebar.classList.toggle("is-open"));
sidebarToggle.addEventListener("click", () => {
  const collapsed = sidebar.classList.toggle("is-collapsed");
  appShell.classList.toggle("sidebar-collapsed", collapsed);
  sidebarToggle.setAttribute("aria-label", collapsed ? "Expand sidebar" : "Collapse sidebar");
  sidebarToggle.setAttribute("title", collapsed ? "Expand sidebar" : "Collapse sidebar");
});

renderToolCards();
renderRecents();
renderFavorites();
renderPopular();
