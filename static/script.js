// ---------------------------------------------------------------------------
// Theme config — mirrors the desktop app's Razer/Logitech-style accent picks
// ---------------------------------------------------------------------------
const THEMES = {
  "Razer Green":        { primary: "#44d62c", hover: "#33a821", text: "#0a0a0d" },
  "Logitech Blue":       { primary: "#00b8fc", hover: "#0090c7", text: "#0a0a0d" },
  "Corsair Yellow":      { primary: "#f2c200", hover: "#c29e00", text: "#0a0a0d" },
  "SteelSeries Orange":  { primary: "#ff5200", hover: "#cc4200", text: "#ffffff" },
  "HyperX Red":          { primary: "#e2231a", hover: "#b81b14", text: "#ffffff" },
};

const POLLING_RATES = [125, 250, 500, 1000, 2000, 4000, 8000];

// ---------------------------------------------------------------------------
// Field config per gear type — this is what drives dynamic form generation
// ---------------------------------------------------------------------------
const FIELD_CONFIG = {
  mouse: {
    title: "MOUSE PICKER",
    budget: { min: 10, max: 300, default: 100 },
    core: [
      { key: "game", label: "Game you'll be playing", type: "text", placeholder: "e.g. Valorant" },
      { key: "size", label: "Hand size", type: "select", options: ["Small", "Medium", "Large", "Any"] },
    ],
    advanced: [
      { key: "color", label: "Color Preference", type: "text", placeholder: "e.g. Black, White, RGB, Any" },
      { key: "switches", label: "Switches", type: "select", options: [
          "Any", "Optical (e.g. Razer Gen-3)", "Huano Blue Shell Pink Dot", "Huano Pink Dot",
          "Omron D2FC-F-7N (20M/50M)", "Kailh GM 4.0", "Kailh GM 8.0", "Kailh GX Optical", "TTC Golden",
        ] },
      { key: "sensor", label: "Sensor", type: "text", placeholder: "e.g. HERO 2, PAW3395, Any" },
      { key: "weight", label: "Weight Class", type: "select", options: [
          "Any", "Ultra Light (<40g)", "Featherweight (40-50g)", "Light (50-65g)", "Medium (65-80g)", "Heavy (80g+)",
        ] },
      { key: "grip", label: "Grip Style", type: "select", options: ["Any", "Palm", "Claw", "Fingertip"] },
      { key: "cable", label: "Cable Type", type: "select", options: ["Any", "Wired", "Wireless", "Either"] },
    ],
  },
  keyboard: {
    title: "KEYBOARD PICKER",
    budget: { min: 20, max: 400, default: 100 },
    core: [
      { key: "game", label: "Game you'll be playing", type: "text", placeholder: "e.g. Valorant" },
      { key: "size", label: "Layout size", type: "select", options: ["60%", "65%", "75%", "TKL", "Full-size", "Any"] },
    ],
    advanced: [
      { key: "color", label: "Color Preference", type: "text", placeholder: "e.g. Black, White, RGB, Any" },
      { key: "switches", label: "Switch Type", type: "select", options: [
          "Any", "Linear", "Tactile", "Clicky", "Optical", "Hall Effect (Magnetic)",
        ] },
      { key: "hotswap", label: "Hot-Swappable", type: "select", options: ["Any", "Yes", "No"] },
      { key: "connectivity", label: "Connectivity", type: "select", options: [
          "Any", "Wired", "2.4GHz Wireless", "Bluetooth", "Wired + Wireless",
        ] },
      { key: "keycap", label: "Keycap Material", type: "select", options: ["Any", "PBT", "ABS", "POM"] },
      { key: "nkro", label: "N-Key Rollover", type: "select", options: ["Any", "Full NKRO required", "6-key is fine"] },
      { key: "actuation", label: "Actuation Point", type: "select", options: [
          "Any", "Adjustable / Rapid Trigger", "Ultra-low fixed (~1.0mm)", "Standard (~2.0mm)",
        ] },
    ],
  },
};

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
let currentKind = "mouse";
let lastPicks = { mouse: [], keyboard: [] };
let currentTheme = "Razer Green";
let wishlist = JSON.parse(localStorage.getItem("wishlist") || "[]");

// ---------------------------------------------------------------------------
// Theme + appearance
// ---------------------------------------------------------------------------
function initTheme() {
  const select = document.getElementById("themeSelect");
  Object.keys(THEMES).forEach((name) => {
    const opt = document.createElement("option");
    opt.value = name; opt.textContent = name.toUpperCase();
    select.appendChild(opt);
  });
  select.value = currentTheme;
  select.addEventListener("change", (e) => applyTheme(e.target.value));
  applyTheme(currentTheme);

  document.getElementById("lightModeToggle").addEventListener("change", (e) => {
    document.body.classList.toggle("light", e.target.checked);
  });
}

function applyTheme(name) {
  currentTheme = name;
  const t = THEMES[name];
  document.documentElement.style.setProperty("--accent", t.primary);
  document.documentElement.style.setProperty("--accent-hover", t.hover);
  document.documentElement.style.setProperty("--accent-text", t.text);
}

// ---------------------------------------------------------------------------
// Form building
// ---------------------------------------------------------------------------
function buildField(field) {
  const wrap = document.createElement("div");
  wrap.className = "field";
  const label = document.createElement("label");
  label.textContent = field.label;
  wrap.appendChild(label);

  if (field.type === "text") {
    const input = document.createElement("input");
    input.type = "text"; input.id = `f_${field.key}`;
    input.placeholder = field.placeholder || "";
    wrap.appendChild(input);
  } else if (field.type === "select") {
    const select = document.createElement("select");
    select.id = `f_${field.key}`;
    [...field.options, "Other"].forEach((opt) => {
      const o = document.createElement("option");
      o.value = opt; o.textContent = opt;
      select.appendChild(o);
    });
    wrap.appendChild(select);

    const other = document.createElement("input");
    other.type = "text"; other.className = "other-input";
    other.placeholder = "Type your own...";
    other.id = `f_${field.key}_other`;
    wrap.appendChild(other);

    select.addEventListener("change", () => {
      other.classList.toggle("visible", select.value === "Other");
    });
  }
  return wrap;
}

function renderForm(kind) {
  const config = FIELD_CONFIG[kind];
  document.getElementById("specTitle").textContent = config.title;

  const coreFields = document.getElementById("coreFields");
  coreFields.innerHTML = "";
  config.core.forEach((f) => coreFields.appendChild(buildField(f)));

  // Polling rate slider
  const pollingWrap = document.createElement("div");
  pollingWrap.className = "field";
  pollingWrap.innerHTML = `
    <label>Polling Rate (Hz) <span class="range-value" id="pollingValue">1000 Hz</span></label>
    <input type="range" id="f_polling" min="0" max="${POLLING_RATES.length - 1}" value="3" step="1" />
  `;
  coreFields.appendChild(pollingWrap);
  document.getElementById("f_polling").addEventListener("input", (e) => {
    document.getElementById("pollingValue").textContent = `${POLLING_RATES[e.target.value]} Hz`;
  });

  // Budget slider
  const b = config.budget;
  const budgetWrap = document.createElement("div");
  budgetWrap.className = "field";
  budgetWrap.innerHTML = `
    <label>Max Budget ($) <span class="range-value" id="budgetValue">$${b.default}</span></label>
    <input type="range" id="f_budget" min="${b.min}" max="${b.max}" value="${b.default}" step="1" />
  `;
  coreFields.appendChild(budgetWrap);
  document.getElementById("f_budget").addEventListener("input", (e) => {
    document.getElementById("budgetValue").textContent = `$${e.target.value}`;
  });

  // Advanced fields, each in its own collapsible section
  const advancedFields = document.getElementById("advancedFields");
  advancedFields.innerHTML = "";
  config.advanced.forEach((f) => {
    const details = document.createElement("details");
    details.className = "collapsible";
    const summary = document.createElement("summary");
    summary.textContent = f.label.toUpperCase();
    const body = document.createElement("div");
    body.className = "collapsible-body";
    body.appendChild(buildField({ ...f, label: "" }));
    details.appendChild(summary);
    details.appendChild(body);
    advancedFields.appendChild(details);
  });
}

function fieldValue(key) {
  const el = document.getElementById(`f_${key}`);
  if (!el) return "Any";
  if (el.tagName === "SELECT" && el.value === "Other") {
    const other = document.getElementById(`f_${key}_other`);
    return (other && other.value.trim()) || "Other (unspecified)";
  }
  return el.value.trim() || "Any";
}

function collectSpec(kind) {
  const config = FIELD_CONFIG[kind];
  const spec = {};
  [...config.core, ...config.advanced].forEach((f) => {
    spec[f.key] = fieldValue(f.key);
  });
  spec.polling = `${POLLING_RATES[document.getElementById("f_polling").value]} Hz`;
  spec.budget = `$${document.getElementById("f_budget").value}`;
  spec.other = document.getElementById("otherSpec").value.trim() || "None";
  return spec;
}

// ---------------------------------------------------------------------------
// API calls + rendering
// ---------------------------------------------------------------------------
async function getRecommendations(append = false) {
  const kind = currentKind;
  const spec = collectSpec(kind);
  const exclude = append ? lastPicks[kind].map((p) => p.name) : [];
  const rankStart = append ? lastPicks[kind].length + 1 : 1;

  setBusy(true);
  setStatus(append ? "Requesting more alternatives..." : "Requesting recommendations...");
  if (!append) showMessage("Thinking...");

  try {
    const res = await fetch("/api/recommend", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, spec, exclude, rank_start: rankStart }),
    });
    const data = await res.json();
    if (!res.ok || data.error) {
      showMessage(data.error || "Something went wrong.", true);
      setStatus("Error — see results.");
    } else {
      lastPicks[kind] = append ? [...lastPicks[kind], ...data.picks] : data.picks;
      renderCards(lastPicks[kind]);
      setStatus("Done.");
    }
  } catch (err) {
    showMessage(`Error: ${err.message}`, true);
    setStatus("Network error.");
  } finally {
    setBusy(false);
  }
}

function showMessage(text, isError = false) {
  const list = document.getElementById("resultsList");
  list.innerHTML = `<p class="placeholder" style="color:${isError ? "#ff8a80" : ""}">${escapeHtml(text)}</p>`;
}

function renderCards(picks) {
  const list = document.getElementById("resultsList");
  list.innerHTML = "";
  picks.forEach((pick) => list.appendChild(buildPickCard(pick)));
}

function buildPickCard(pick) {
  const card = document.createElement("div");
  card.className = "pick-card";

  const rank = String(pick.rank ?? "").padStart(2, "0");
  const sourceHtml = pick.source_url && pick.source_url.startsWith("http")
    ? `<a href="${escapeAttr(pick.source_url)}" target="_blank" rel="noopener">SOURCE: ${escapeHtml((pick.source || "VIEW LISTING").toUpperCase())}</a>`
    : escapeHtml(`SOURCE: ${(pick.source || "").toUpperCase()}`);

  card.innerHTML = `
    <div class="pick-top">
      <span class="pick-rank">${rank}</span>
      <span class="pick-name">${escapeHtml(pick.name || "Unknown")}</span>
    </div>
    ${pick.verdict ? `<div class="pick-verdict">${escapeHtml(pick.verdict)}</div>` : ""}
    <div class="pick-details">${[pick.specs, pick.price].filter(Boolean).map(escapeHtml).join("   |   ")}</div>
    <div class="pick-source">${sourceHtml}</div>
    <button class="btn-outline pick-add-btn">ADD TO WISHLIST</button>
  `;
  card.querySelector(".pick-add-btn").addEventListener("click", () => addToWishlist(pick.name));
  return card;
}

function setBusy(busy) {
  document.getElementById("recommendBtn").disabled = busy;
  document.getElementById("recommendBtn").textContent = busy ? "WORKING..." : "GET RECOMMENDATIONS";
  document.getElementById("loadMoreBtn").disabled = busy;
}

function setStatus(text) {
  document.getElementById("statusBar").textContent = text.toUpperCase();
}

// ---------------------------------------------------------------------------
// Wishlist (stored in the browser via localStorage — no backend needed)
// ---------------------------------------------------------------------------
function addToWishlist(name) {
  if (!name) return;
  wishlist.push(name);
  localStorage.setItem("wishlist", JSON.stringify(wishlist));
  renderWishlist();
  setStatus(`Added "${name}" to wishlist.`);
}

function removeFromWishlist(index) {
  const removed = wishlist.splice(index, 1)[0];
  localStorage.setItem("wishlist", JSON.stringify(wishlist));
  renderWishlist();
  setStatus(`Removed "${removed}" from wishlist.`);
}

function renderWishlist() {
  const container = document.getElementById("wishlistItems");
  container.innerHTML = "";
  if (wishlist.length === 0) {
    container.innerHTML = `<p class="placeholder">Your wishlist is empty.</p>`;
    return;
  }
  wishlist.forEach((item, i) => {
    const row = document.createElement("div");
    row.className = "wishlist-row";
    row.innerHTML = `<span>${i + 1}. ${escapeHtml(item)}</span>`;
    const removeBtn = document.createElement("button");
    removeBtn.className = "wishlist-remove";
    removeBtn.textContent = "X";
    removeBtn.addEventListener("click", () => removeFromWishlist(i));
    row.appendChild(removeBtn);
    container.appendChild(row);
  });
}

function exportWishlist() {
  if (wishlist.length === 0) { setStatus("Wishlist is empty — nothing to export."); return; }
  const text = wishlist.map((item, i) => `${i + 1}. ${item}`).join("\n");
  const blob = new Blob([text], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = "wishlist_export.txt";
  a.click();
  URL.revokeObjectURL(url);
  setStatus("Wishlist exported.");
}

// ---------------------------------------------------------------------------
// Copy to clipboard
// ---------------------------------------------------------------------------
function copyResults() {
  const picks = lastPicks[currentKind];
  if (!picks || picks.length === 0) { setStatus("Nothing to copy yet."); return; }
  const text = picks.map((p) => {
    let block = `#${p.rank} ${p.name}\n`;
    if (p.verdict) block += `  ${p.verdict}\n`;
    const bits = [p.specs, p.price].filter(Boolean).join(" | ");
    if (bits) block += `  ${bits}\n`;
    if (p.source) block += `  Source: ${p.source}${p.source_url ? ` (${p.source_url})` : ""}\n`;
    return block;
  }).join("\n");
  navigator.clipboard.writeText(text.trim());
  setStatus("Copied recommendations to clipboard.");
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------
function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}
function escapeAttr(str) { return escapeHtml(str); }

// ---------------------------------------------------------------------------
// Wire everything up
// ---------------------------------------------------------------------------
document.addEventListener("DOMContentLoaded", () => {
  initTheme();
  renderForm(currentKind);
  renderWishlist();

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      currentKind = btn.dataset.kind;
      renderForm(currentKind);
      if (lastPicks[currentKind].length) {
        renderCards(lastPicks[currentKind]);
      } else {
        showMessage('Fill out your spec on the left, then hit "Get Recommendations."');
      }
    });
  });

  document.getElementById("recommendBtn").addEventListener("click", () => getRecommendations(false));
  document.getElementById("loadMoreBtn").addEventListener("click", () => getRecommendations(true));
  document.getElementById("resetBtn").addEventListener("click", () => renderForm(currentKind));
  document.getElementById("copyBtn").addEventListener("click", copyResults);

  document.getElementById("quickAddBtn").addEventListener("click", () => {
    const input = document.getElementById("quickAddInput");
    if (input.value.trim()) { addToWishlist(input.value.trim()); input.value = ""; }
  });
  document.getElementById("wishlistAddBtn").addEventListener("click", () => {
    const input = document.getElementById("wishlistInput");
    if (input.value.trim()) { addToWishlist(input.value.trim()); input.value = ""; }
  });
  document.getElementById("exportBtn").addEventListener("click", exportWishlist);
});
