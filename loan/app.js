// 입력을 읽어 loan.js로 계산하고 화면에 보여줍니다. 입력을 바꾸면 바로 다시 계산합니다.

const $ = id => document.getElementById(id);
const won = n => Math.round(n).toLocaleString("ko-KR") + "원";

let lastResult = null;

// 1억 2,345만 6,789원 같은 한글 단위 표기
function koreanAmount(n) {
  if (!n) return "";
  const eok = Math.floor(n / 1e8);
  const man = Math.floor((n % 1e8) / 1e4);
  const rest = n % 1e4;
  const parts = [];
  if (eok) parts.push(eok.toLocaleString("ko-KR") + "억");
  if (man) parts.push(man.toLocaleString("ko-KR") + "만");
  if (rest) parts.push(rest.toLocaleString("ko-KR"));
  return parts.join(" ") + "원";
}

const digitsOnly = s => s.replace(/[^0-9]/g, "");

// 원금 입력 중 천 단위 쉼표를 붙이되 커서 위치를 유지
$("principal").addEventListener("input", e => {
  const el = e.target;
  const digitsBeforeCursor = digitsOnly(el.value.slice(0, el.selectionStart)).length;
  const digits = digitsOnly(el.value).replace(/^0+(?=\d)/, "").slice(0, 13);
  el.value = digits ? Number(digits).toLocaleString("en-US") : "";
  let pos = 0, seen = 0;
  while (pos < el.value.length && seen < digitsBeforeCursor) {
    if (/\d/.test(el.value[pos])) seen++;
    pos++;
  }
  el.setSelectionRange(pos, pos);
});

function readInputs() {
  const principal = Number(digitsOnly($("principal").value));
  const rate = Number($("rate").value.replace(/,/g, "").trim());
  const termValue = Number(digitsOnly($("term").value));
  const months = $("term-unit").value === "years" ? termValue * 12 : termValue;
  const method = document.querySelector('input[name="method"]:checked').value;

  const errors = [];
  const bad = { principal: false, rate: false, term: false };
  if (!principal) { errors.push("대출 원금을 입력하세요."); bad.principal = true; }
  if ($("rate").value.trim() === "" || !Number.isFinite(rate) || rate < 0 || rate > 100) {
    errors.push("이자율은 0~100% 사이로 입력하세요."); bad.rate = true;
  }
  if (!months || months > 600) { errors.push("상환 기간은 1개월~50년 사이로 입력하세요."); bad.term = true; }

  $("principal").parentElement.classList.toggle("invalid", bad.principal);
  $("rate").parentElement.classList.toggle("invalid", bad.rate);
  $("term").parentElement.classList.toggle("invalid", bad.term);
  $("principal-hint").textContent = koreanAmount(principal);

  return { principal, rate, months, method, errors };
}

function update() {
  const { principal, rate, months, method, errors } = readInputs();
  $("error").textContent = errors.join(" ");
  if (errors.length) {
    lastResult = null;
    ["monthly", "total-interest", "total-payment"].forEach(id => ($(id).textContent = "-"));
    $("note").textContent = "";
    $("rows").innerHTML = "";
    ["c-a-monthly", "c-i-monthly", "c-a-last", "c-i-last", "c-a-interest", "c-i-interest"].forEach(id => {
      $(id).textContent = "-";
      $(id).classList.remove("better");
    });
    $("compare-note").textContent = "";
    return;
  }

  const a = amortizing(principal, rate, months);
  const io = interestOnly(principal, rate, months);
  const result = method === "amortizing" ? a : io;
  lastResult = { result, method };

  // 요약
  const last = result.rows[result.rows.length - 1];
  $("monthly-label").textContent = method === "amortizing" ? "월 납입금 (원금+이자)" : "월 이자";
  $("monthly").textContent = won(result.monthlyPayment);
  $("total-interest").textContent = won(result.totalInterest);
  $("total-payment").textContent = won(result.totalPayment);
  $("note").textContent = method === "amortizing"
    ? `${months}개월 동안 매달 ${won(result.monthlyPayment)}씩 납부합니다.` +
      (last.payment !== result.monthlyPayment ? ` (마지막 회차는 반올림 차이로 ${won(last.payment)})` : "")
    : `${months - 1 > 0 ? `${months - 1}개월 동안 매달 이자 ${won(io.monthlyPayment)}을 내고, ` : ""}` +
      `마지막 ${months}회차에 원금과 이자 ${won(last.payment)}을 한꺼번에 납부합니다.`;

  // 비교
  const aLast = a.rows[a.rows.length - 1].payment;
  const iLast = io.rows[io.rows.length - 1].payment;
  $("c-a-monthly").textContent = won(a.monthlyPayment);
  $("c-i-monthly").textContent = won(io.monthlyPayment);
  $("c-a-last").textContent = won(aLast);
  $("c-i-last").textContent = won(iLast);
  $("c-a-interest").textContent = won(a.totalInterest);
  $("c-i-interest").textContent = won(io.totalInterest);
  $("c-a-interest").classList.toggle("better", a.totalInterest < io.totalInterest);
  $("c-i-interest").classList.toggle("better", io.totalInterest < a.totalInterest);
  $("c-i-monthly").classList.toggle("better", io.monthlyPayment < a.monthlyPayment);
  $("c-a-monthly").classList.toggle("better", a.monthlyPayment < io.monthlyPayment);
  const diff = io.totalInterest - a.totalInterest;
  $("compare-note").textContent = diff > 0
    ? `원리금 균등 상환이 총 이자를 ${won(diff)} 덜 냅니다. 만기 일시 상환은 매달 부담은 적지만 원금이 줄지 않아 이자가 더 많습니다.`
    : rate === 0 ? "이자율이 0%라서 두 방식의 총 이자가 같습니다." : "";

  // 스케줄
  const html = result.rows.map(row =>
    `<tr${row.no === months ? ' class="final"' : ""}><td>${row.no}</td><td>${won(row.payment)}</td>` +
    `<td>${won(row.principal)}</td><td>${won(row.interest)}</td><td>${won(row.balance)}</td></tr>`
  ).join("");
  $("rows").innerHTML = html;
}

// CSV 다운로드 (엑셀에서 한글이 깨지지 않도록 BOM 추가)
$("csv").addEventListener("click", () => {
  if (!lastResult) return;
  const header = "회차,납입금,원금,이자,잔액";
  const lines = lastResult.result.rows.map(r => [r.no, r.payment, r.principal, r.interest, r.balance].join(","));
  const blob = new Blob(["\uFEFF" + [header, ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = lastResult.method === "amortizing" ? "loan-schedule-amortizing.csv" : "loan-schedule-interest-only.csv";
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

$("form").addEventListener("input", update);
$("form").addEventListener("change", update);
$("form").addEventListener("submit", e => e.preventDefault());

update();
