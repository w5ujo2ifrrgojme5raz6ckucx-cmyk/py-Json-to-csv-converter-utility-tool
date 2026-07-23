/* ============================================================
   Swap — JSON ⇄ CSV converter
   Pure frontend. All parsing/conversion runs in the browser.
   ============================================================ */

// ---------- State ----------
let currentMode = "json2csv"; // or "csv2json"
let lastResult = null;        // { type: 'csv'|'json', text, rows, headers }

// ---------- DOM refs ----------
const modeBtns = document.querySelectorAll(".mode-btn");
const inputArea = document.getElementById("inputArea");
const inputLabel = document.getElementById("inputLabel");
const outputLabel = document.getElementById("outputLabel");
const jsonOptions = document.getElementById("jsonOptions");
const csvOptions = document.getElementById("csvOptions");
const flattenToggle = document.getElementById("flattenToggle");
const typeInferToggle = document.getElementById("typeInferToggle");
const headerToggle = document.getElementById("headerToggle");
const unflattenToggle = document.getElementById("unflattenToggle");
const parseJsonStringsToggle = document.getElementById("parseJsonStringsToggle");
const convertBtn = document.getElementById("convertBtn");
const timerDisplay = document.getElementById("timerDisplay");
const errorMsg = document.getElementById("errorMsg");
const fileInput = document.getElementById("fileInput");
const clearBtn = document.getElementById("clearBtn");
const downloadBtn = document.getElementById("downloadBtn");
const copyBtn = document.getElementById("copyBtn");
const rowCount = document.getElementById("rowCount");
const viewerPlaceholder = document.getElementById("viewerPlaceholder");
const viewer = document.getElementById("viewer");
const viewerScroll = document.getElementById("viewerScroll");
const viewerSpacer = document.getElementById("viewerSpacer");
const viewerRows = document.getElementById("viewerRows");

// ============================================================
// Mode switching
// ============================================================
modeBtns.forEach(btn => {
  btn.addEventListener("click", () => {
    modeBtns.forEach(b => { b.classList.remove("active"); b.setAttribute("aria-selected", "false"); });
    btn.classList.add("active");
    btn.setAttribute("aria-selected", "true");
    currentMode = btn.dataset.mode;
    updateModeUI();
    resetOutput();
  });
});

function updateModeUI() {
  if (currentMode === "json2csv") {
    inputLabel.textContent = "JSON input";
    outputLabel.textContent = "CSV output";
    inputArea.placeholder = 'Paste JSON here, e.g. [{"name":"Ada","age":30}]';
    jsonOptions.classList.remove("hidden");
    csvOptions.classList.add("hidden");
  } else {
    inputLabel.textContent = "CSV input";
    outputLabel.textContent = "JSON output";
    inputArea.placeholder = "Paste CSV here, e.g.\nname,age\nAda,30";
    jsonOptions.classList.add("hidden");
    csvOptions.classList.remove("hidden");
  }
}

// ============================================================
// File upload
// ============================================================
fileInput.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (evt) => {
    inputArea.value = evt.target.result;
  };
  reader.onerror = () => showError("Could not read file.");
  reader.readAsText(file);
});

clearBtn.addEventListener("click", () => {
  inputArea.value = "";
  resetOutput();
  fileInput.value = "";
});

// ============================================================
// Convert button
// ============================================================
convertBtn.addEventListener("click", () => {
  clearError();
  const raw = inputArea.value;
  if (!raw.trim()) {
    showError("Please paste or upload some input first.");
    return;
  }

  const t0 = performance.now();

  try {
    if (currentMode === "json2csv") {
      const csvText = convertJsonToCsv(raw);
      const t1 = performance.now();
      showTimer(t1 - t0);
      renderCsvOutput(csvText);
    } else {
      const { jsonText, count } = convertCsvToJson(raw);
      const t1 = performance.now();
      showTimer(t1 - t0);
      renderJsonOutput(jsonText, count);
    }
  } catch (err) {
    showError(err.message || "Conversion failed.");
    resetOutput();
  }
});

function showTimer(ms) {
  timerDisplay.textContent = `Done in ${ms < 1 ? "<1" : ms.toFixed(1)} ms`;
}

function showError(msg) {
  errorMsg.textContent = msg;
}

function clearError() {
  errorMsg.textContent = "";
}

// ============================================================
// JSON → CSV
// ============================================================
function convertJsonToCsv(raw) {
  let data;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    throw new Error("Invalid JSON: " + e.message);
  }

  if (!Array.isArray(data)) {
    // allow a single object too — wrap it
    if (typeof data === "object" && data !== null) {
      data = [data];
    } else {
      throw new Error("JSON must be an array of objects (or a single object).");
    }
  }

  if (data.length === 0) {
    throw new Error("JSON array is empty — nothing to convert.");
  }

  const doFlatten = flattenToggle.checked;
  const rows = data.map(item => doFlatten ? flattenObject(item) : shallowStringifyNested(item));

  // Collect the union of all headers, preserving first-seen order
  const headerSet = [];
  const seen = new Set();
  for (const row of rows) {
    for (const key of Object.keys(row)) {
      if (!seen.has(key)) {
        seen.add(key);
        headerSet.push(key);
      }
    }
  }

  const csvText = Papa.unparse({ fields: headerSet, data: rows }, { header: true });

  lastResult = { type: "csv", text: csvText, headers: headerSet, rows };
  return csvText;
}

// Flatten nested objects/arrays using dot notation
function flattenObject(obj, prefix = "", out = {}) {
  if (obj === null || obj === undefined) {
    out[prefix || ""] = "";
    return out;
  }
  if (Array.isArray(obj)) {
    if (obj.length === 0) {
      out[prefix] = "";
    } else {
      obj.forEach((val, idx) => {
        const key = prefix ? `${prefix}.${idx}` : String(idx);
        if (val !== null && typeof val === "object") {
          flattenObject(val, key, out);
        } else {
          out[key] = val;
        }
      });
    }
    return out;
  }
  if (typeof obj === "object") {
    const keys = Object.keys(obj);
    if (keys.length === 0) {
      out[prefix] = "";
    } else {
      keys.forEach(k => {
        const key = prefix ? `${prefix}.${k}` : k;
        const val = obj[k];
        if (val !== null && typeof val === "object") {
          flattenObject(val, key, out);
        } else {
          out[key] = val;
        }
      });
    }
    return out;
  }
  // primitive at top level
  out[prefix || "value"] = obj;
  return out;
}

// Fallback when flatten is off: stringify nested values as JSON text
function shallowStringifyNested(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    out[k] = (v !== null && typeof v === "object") ? JSON.stringify(v) : v;
  }
  return out;
}

// ============================================================
// CSV → JSON
// ============================================================
function convertCsvToJson(raw) {
  const hasHeader = headerToggle.checked;
  const inferTypes = typeInferToggle.checked;

  const parsed = Papa.parse(raw.trim(), {
    header: hasHeader,
    dynamicTyping: inferTypes,
    skipEmptyLines: true,
  });

  if (parsed.errors && parsed.errors.length > 0) {
    // Papa reports row-level errors; surface only the first as a warning-ish message
    const first = parsed.errors[0];
    if (parsed.data.length === 0) {
      throw new Error(`CSV parse error: ${first.message} (row ${first.row})`);
    }
  }

  let data = parsed.data;

  const doUnflatten = unflattenToggle.checked;
  const doParseJsonStrings = parseJsonStringsToggle.checked;

  if (doUnflatten) {
    data = data.map(row => unflattenObject(row));
  }

  if (doParseJsonStrings) {
    data = data.map(row => tryParseJsonStrings(row));
  }

  const jsonText = JSON.stringify(data, null, 2);
  lastResult = { type: "json", text: jsonText, rows: data };
  return { jsonText, count: data.length };
}

function cleanupArrays(obj) {
  if (Array.isArray(obj)) {
    while (obj.length > 0 && (obj[obj.length - 1] === null || obj[obj.length - 1] === "")) {
      obj.pop();
    }
    for (let i = 0; i < obj.length; i++) {
      cleanupArrays(obj[i]);
    }
  } else if (obj !== null && typeof obj === 'object') {
    for (const key in obj) {
      cleanupArrays(obj[key]);
    }
  }
}

function unflattenObject(flatObj) {
  if (flatObj === null || typeof flatObj !== "object") return flatObj;
  const result = {};
  for (const key in flatObj) {
    const parts = key.split('.');
    let current = result;
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      const isLast = (i === parts.length - 1);
      if (isLast) {
        if (typeof current[part] === 'object' && current[part] !== null) {
          if (flatObj[key] === "" || flatObj[key] === null) {
            continue;
          }
        }
        current[part] = flatObj[key];
      } else {
        const nextPart = parts[i + 1];
        const isNextArray = !isNaN(Number(nextPart));
        if (!current[part] || typeof current[part] !== 'object') {
          current[part] = isNextArray ? [] : {};
        }
        current = current[part];
      }
    }
  }
  cleanupArrays(result);
  return result;
}

function tryParseJsonStrings(obj) {
  if (typeof obj === "string") {
    const trimmed = obj.trim();
    if ((trimmed.startsWith("{") && trimmed.endsWith("}")) || (trimmed.startsWith("[") && trimmed.endsWith("]"))) {
      try {
        return JSON.parse(trimmed);
      } catch (e) {
        return obj;
      }
    }
    return obj;
  }
  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i++) {
      obj[i] = tryParseJsonStrings(obj[i]);
    }
    return obj;
  }
  if (obj !== null && typeof obj === "object") {
    for (const key in obj) {
      obj[key] = tryParseJsonStrings(obj[key]);
    }
    return obj;
  }
  return obj;
}

// ============================================================
// Output rendering — virtualized viewers
// ============================================================
const ROW_HEIGHT = 28;
const BUFFER = 10;

function resetOutput() {
  lastResult = null;
  viewer.hidden = true;
  viewerPlaceholder.style.display = "flex";
  downloadBtn.disabled = true;
  copyBtn.disabled = true;
  rowCount.textContent = "";
  timerDisplay.textContent = "";
  viewerRows.innerHTML = "";
}

function showViewer() {
  viewerPlaceholder.style.display = "none";
  viewer.hidden = false;
  downloadBtn.disabled = false;
  copyBtn.disabled = false;
}

// ---- CSV output: virtualized table ----
function renderCsvOutput(csvText) {
  showViewer();
  const headers = lastResult.headers;
  const rows = lastResult.rows;
  rowCount.textContent = `${rows.length.toLocaleString()} rows × ${headers.length} cols`;

  const colWidth = 180;
  const totalWidth = 48 + headers.length * colWidth;
  viewerSpacer.style.height = `${(rows.length + 1) * ROW_HEIGHT}px`;
  viewerSpacer.style.width = `${totalWidth}px`;

  function draw() {
    const scrollTop = viewerScroll.scrollTop;
    const viewportHeight = viewerScroll.clientHeight;
    const startIdx = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - BUFFER);
    const endIdx = Math.min(rows.length, Math.ceil((scrollTop + viewportHeight) / ROW_HEIGHT) + BUFFER);

    let html = `<div class="vrow header" style="position:sticky; top:0;">
      <div class="lineno">#</div>
      ${headers.map(h => `<div class="cell">${escapeHtml(h)}</div>`).join("")}
    </div>`;

    let rowsHtml = "";
    for (let i = startIdx; i < endIdx; i++) {
      const row = rows[i];
      rowsHtml += `<div class="vrow" style="position:absolute; top:${(i + 1) * ROW_HEIGHT}px; width:100%;">
        <div class="lineno">${i + 1}</div>
        ${headers.map(h => `<div class="cell">${escapeHtml(formatCell(row[h]))}</div>`).join("")}
      </div>`;
    }

    viewerRows.innerHTML = `<div style="position:sticky; top:0; z-index:2;">${html}</div>` + rowsHtml;
  }

  viewerScroll.onscroll = draw;
  draw();

  downloadBtn.onclick = () => downloadFile(csvText, "converted.csv", "text/csv;charset=utf-8;");
  copyBtn.onclick = () => copyToClipboard(csvText, "CSV");
}

// ---- JSON output: virtualized line viewer ----
function renderJsonOutput(jsonText, count) {
  showViewer();
  rowCount.textContent = `${count.toLocaleString()} records`;

  const lines = jsonText.split("\n");
  viewerSpacer.style.height = `${lines.length * ROW_HEIGHT}px`;
  viewerSpacer.style.width = `100%`;

  function draw() {
    const scrollTop = viewerScroll.scrollTop;
    const viewportHeight = viewerScroll.clientHeight;
    const startIdx = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - BUFFER);
    const endIdx = Math.min(lines.length, Math.ceil((scrollTop + viewportHeight) / ROW_HEIGHT) + BUFFER);

    let html = "";
    for (let i = startIdx; i < endIdx; i++) {
      html += `<div class="vrow" style="position:absolute; top:${i * ROW_HEIGHT}px; width:100%;">
        <div class="lineno">${i + 1}</div>
        <div class="cell json-line">${escapeHtml(lines[i])}</div>
      </div>`;
    }
    viewerRows.innerHTML = html;
  }

  viewerScroll.onscroll = draw;
  draw();

  downloadBtn.onclick = () => downloadFile(jsonText, "converted.json", "application/json;charset=utf-8;");
  copyBtn.onclick = () => copyToClipboard(jsonText, "JSON");
}

function formatCell(val) {
  if (val === null || val === undefined) return "";
  return String(val);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ============================================================
// Download / Copy
// ============================================================
function downloadFile(text, filename, mimeType) {
  const blob = new Blob([text], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

async function copyToClipboard(text, label) {
  try {
    await navigator.clipboard.writeText(text);
    flashButton(copyBtn, "Copied!");
  } catch (e) {
    // Fallback for very large strings or restricted contexts
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      flashButton(copyBtn, "Copied!");
    } catch (e2) {
      showError(`Could not copy ${label} to clipboard.`);
    }
  }
}

function flashButton(btn, tempText) {
  const original = btn.textContent;
  btn.textContent = tempText;
  setTimeout(() => { btn.textContent = original; }, 1200);
}

// ============================================================
// Init
// ============================================================
updateModeUI();
resetOutput();
