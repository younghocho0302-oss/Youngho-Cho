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
    const shown = tokens;
    tokens = [];
    current = String(value);
    justEvaluated = true;
    expressionEl.textContent = shown.map(t => (typeof t === "number" ? format(t) : OP_SYMBOL[t])).join(" ") + " =";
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
  const k = e.key;
  if (/^[0-9]$/.test(k)) inputNumber(k);
  else if (["+", "-", "*", "/"].includes(k)) inputOperator(k);
  else if (k === "." || k === ",") inputDot();
  else if (k === "Enter" || k === "=") { e.preventDefault(); equals(); }
  else if (k === "Backspace") backspace();
  else if (k === "Escape" || k.toLowerCase() === "c") clearAll();
  else if (k === "%") percent();
  else return;
  e.preventDefault();
});

render();
