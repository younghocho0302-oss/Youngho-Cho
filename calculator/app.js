// 화면과 버튼·키보드 입력을 처리합니다. 계산 자체는 calc.js의 evaluate()가 합니다.

const expressionEl = document.getElementById("expression");
const resultEl = document.getElementById("result");

const OP_SYMBOL = { "+": "+", "-": "−", "*": "×", "/": "÷" };

let tokens = [];       // 확정된 숫자와 연산자
let current = "0";     // 지금 입력 중인 숫자
let justEvaluated = false;

function render(error) {
  const text = tokens.map(t => (typeof t === "number" ? format(t) : OP_SYMBOL[t])).join(" ");
  expressionEl.textContent = text;
  resultEl.classList.toggle("error", Boolean(error));
  resultEl.textContent = error || format(current);

  document.querySelectorAll(".key.op").forEach(btn => btn.classList.remove("active"));
  const last = tokens[tokens.length - 1];
  if (typeof last === "string" && current === "") {
    document.querySelector(`.key.op[data-op="${last}"]`)?.classList.add("active");
  }
}

function format(value) {
  if (value === "" || value === "-") return value || "0";
  const str = String(value);
  const [int, dec] = str.split(".");
  const sign = int.startsWith("-") ? "-" : "";
  const digits = Number(int.replace("-", "")).toLocaleString("en-US");
  return sign + digits + (dec !== undefined ? "." + dec : "");
}

function inputNumber(d) {
  if (justEvaluated) { tokens = []; current = "0"; justEvaluated = false; }
  if (current.replace(/[-.]/g, "").length >= 15) return;
  current = current === "0" ? d : current === "-0" ? "-" + d : current + d;
  render();
}

function inputDot() {
  if (justEvaluated) { tokens = []; current = "0"; justEvaluated = false; }
  if (current === "") current = "0";
  if (!current.includes(".")) current += ".";
  render();
}

function inputOperator(op) {
  justEvaluated = false;
  if (current === "") {
    // 연산자를 연달아 누르면 마지막 것으로 교체
    if (tokens.length) tokens[tokens.length - 1] = op;
  } else {
    tokens.push(parseFloat(current), op);
    current = "";
  }
  render();
}

function equals() {
  if (current === "" && tokens.length) tokens.pop(); // 끝에 남은 연산자 무시
  else if (current !== "") tokens.push(parseFloat(current));
  if (!tokens.length) return;
  try {
    const value = evaluate(tokens);
    const exprText = tokens.map(t => (typeof t === "number" ? format(t) : OP_SYMBOL[t])).join(" ");
    tokens = [];
    current = String(value);
    justEvaluated = true;
    expressionEl.textContent = exprText + " =";
    addHistory(exprText, current);
    resultEl.classList.remove("error");
    resultEl.textContent = format(current);
    document.querySelectorAll(".key.op").forEach(btn => btn.classList.remove("active"));
  } catch (e) {
    tokens = [];
    current = "0";
    justEvaluated = true;
    render(e.message);
  }
}

function clearAll() {
  tokens = [];
  current = "0";
  justEvaluated = false;
  render();
}

function backspace() {
  if (justEvaluated) return clearAll();
  if (current === "") {
    if (tokens.length) { tokens.pop(); current = String(tokens.pop()); }
  } else {
    current = current.slice(0, -1);
    if (current === "" || current === "-") current = "0";
  }
  render();
}

function percent() {
  if (current === "") return;
  current = String(round(parseFloat(current) / 100));
  render();
}

function negate() {
  if (current === "") current = "0";
  current = current.startsWith("-") ? current.slice(1) : "-" + current;
  justEvaluated = false;
  render();
}

const ACTIONS = { clear: clearAll, backspace, percent, negate, dot: inputDot, equals };

document.querySelector(".keys").addEventListener("click", e => {
  const btn = e.target.closest("button");
  if (!btn) return;
  if (btn.dataset.num) inputNumber(btn.dataset.num);
  else if (btn.dataset.op) inputOperator(btn.dataset.op);
  else ACTIONS[btn.dataset.action]?.();
});

document.addEventListener("keydown", e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; // Ctrl+C 같은 단축키는 브라우저에 맡김
  const k = e.key;
  if (/^[0-9]$/.test(k)) inputNumber(k);
  else if (["+", "-", "*", "/"].includes(k)) inputOperator(k);
  else if (k === "." || k === ",") inputDot();
  else if (k === "Enter" || k === "=") { e.preventDefault(); equals(); }
  else if (k === "Backspace") backspace();
  else if (k === "Escape" || k.toLowerCase() === "c") clearAll();
  else if (k.toLowerCase() === "h") toggleHistory();
  else if (k === "%") percent();
  else return;
  e.preventDefault();
});

// ── 계산 기록 (브라우저에 저장되어 새로고침해도 남음) ──────────────
const HISTORY_KEY = "calc-history";
const HISTORY_MAX = 50;
const historyEl = document.getElementById("history");
const historyListEl = document.getElementById("history-list");
const historyEmptyEl = document.getElementById("history-empty");
const historyToggle = document.getElementById("history-toggle");

function loadHistory() {
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY)) || []; }
  catch { return []; }
}

function saveHistory(list) {
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(list)); } catch { /* 저장 불가 환경은 무시 */ }
}

function addHistory(expr, result) {
  const list = loadHistory();
  list.unshift({ expr, result });
  saveHistory(list.slice(0, HISTORY_MAX));
  renderHistory();
}

function renderHistory() {
  const list = loadHistory();
  historyListEl.innerHTML = "";
  list.forEach(item => {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.title = "이 결과를 불러오기";
    const ex = document.createElement("span");
    ex.className = "h-expr";
    ex.textContent = item.expr + " =";
    const re = document.createElement("span");
    re.className = "h-result";
    re.textContent = format(item.result);
    btn.append(ex, re);
    btn.addEventListener("click", () => useHistory(item.result));
    li.append(btn);
    historyListEl.append(li);
  });
  historyEmptyEl.hidden = list.length > 0;
}

// 기록을 누르면 그 결과를 현재 숫자로 불러와 이어서 계산
function useHistory(result) {
  if (justEvaluated) tokens = [];
  current = result;
  justEvaluated = false;
  toggleHistory(false);
  render();
}

function toggleHistory(force) {
  const open = typeof force === "boolean" ? force : historyEl.hidden;
  historyEl.hidden = !open;
  historyToggle.setAttribute("aria-pressed", String(open));
}

historyToggle.addEventListener("click", () => toggleHistory());
document.getElementById("history-clear").addEventListener("click", () => {
  saveHistory([]);
  renderHistory();
});

// ── 라이트/다크 테마 ─────────────────────────────────────────────
const THEME_KEY = "calc-theme";
const themeToggle = document.getElementById("theme-toggle");

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  themeToggle.textContent = theme === "light" ? "🌙" : "☀️";
  themeToggle.setAttribute("aria-label", theme === "light" ? "다크 테마로" : "라이트 테마로");
}

themeToggle.addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
  applyTheme(next);
  try { localStorage.setItem(THEME_KEY, next); } catch { /* 무시 */ }
});

// ── 결과 복사 ────────────────────────────────────────────────────
const toastEl = document.getElementById("toast");
let toastTimer;

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 1200);
}

resultEl.addEventListener("click", async () => {
  if (resultEl.classList.contains("error")) return;
  const text = current === "" ? "0" : current; // 쉼표 없이 순수 숫자로 복사
  try {
    await navigator.clipboard.writeText(text);
    showToast("복사됨: " + text);
  } catch {
    showToast("복사할 수 없어요");
  }
});

// ── 시작 ─────────────────────────────────────────────────────────
let savedTheme = null;
try { savedTheme = localStorage.getItem(THEME_KEY); } catch { /* 무시 */ }
applyTheme(savedTheme || (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark"));
renderHistory();
render();
