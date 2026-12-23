// 입력을 읽어 tax.js로 2027·2028·2029년 세금을 계산하고 화면에 보여줍니다.

const $ = id => document.getElementById(id);
const won = n => Math.round(n).toLocaleString("ko-KR") + "원";
const digitsOnly = s => s.replace(/[^0-9]/g, "");
const YEARS = [2027, 2028, 2029];

// 1억 2,345만원 같은 한글 단위
function koreanAmount(n) {
  if (!n) return "";
  const eok = Math.floor(n / 1e8), man = Math.floor((n % 1e8) / 1e4), rest = n % 1e4;
  const parts = [];
  if (eok) parts.push(eok.toLocaleString("ko-KR") + "억");
  if (man) parts.push(man.toLocaleString("ko-KR") + "만");
  if (rest) parts.push(rest.toLocaleString("ko-KR"));
  return parts.join(" ") + "원";
}

// 짧은 금액 표기 (카드용): 9,673만원 / 1억 2,300만원
function shortWon(n) {
  if (n < 1e4) return won(n);
  const man = Math.round(n / 1e4);
  const eok = Math.floor(man / 1e4), rest = man % 1e4;
  return (eok ? eok.toLocaleString("ko-KR") + "억 " : "") + (rest ? rest.toLocaleString("ko-KR") + "만" : "") + "원";
}

// 양도 월 선택지
for (let m = 1; m <= 12; m++) {
  const o = document.createElement("option");
  o.value = m; o.textContent = m + "월";
  if (m === 6) o.selected = true;
  $("saleMonth").append(o);
}

// 금액 입력: 천 단위 쉼표 + 커서 위치 유지
document.querySelectorAll("input.money").forEach(el => {
  el.addEventListener("input", () => {
    const before = digitsOnly(el.value.slice(0, el.selectionStart)).length;
    const digits = digitsOnly(el.value).replace(/^0+(?=\d)/, "").slice(0, 13);
    el.value = digits ? Number(digits).toLocaleString("en-US") : "";
    let pos = 0, seen = 0;
    while (pos < el.value.length && seen < before) { if (/\d/.test(el.value[pos])) seen++; pos++; }
    el.setSelectionRange(pos, pos);
  });
});

const money = id => Number(digitsOnly($(id).value));
const num = id => Number($(id).value.replace(/,/g, "").trim());
const radio = name => document.querySelector(`input[name="${name}"]:checked`).value === "yes";

// 조건에 따라 입력 항목 보이기/숨기기
function toggleSections() {
  const oneHouse = radio("oneHouse");
  const temp2 = !oneHouse && $("exclusion").value === "temp2" && $("houses").value === "2";
  const state = { oneHouse, effOne: oneHouse || temp2, recon: radio("recon"), elderly: $("elderly").checked };
  document.querySelectorAll("[data-show]").forEach(el => {
    const [key, val] = el.dataset.show.split(":");
    el.hidden = val === undefined ? !state[key] : state[key] !== (val === "yes");
  });
  const label = document.querySelector("[data-recon-label]");
  label.textContent = state.recon ? label.dataset.reconLabel : label.dataset.plainLabel;
}

function nowYm() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function readInput() {
  const recon = radio("recon");
  const input = {
    salePrice: money("salePrice"),
    saleMonth: Number($("saleMonth").value),
    oneHouse: radio("oneHouse"),
    adjAtAcq: $("adjAtAcq").checked,
    houses: Number($("houses").value),
    adjAtSale: $("adjAtSale").checked,
    exclusion: $("exclusion").value,
    recon,
    acqPrice: money("acqPrice"),
    acqYm: $("acqYm").value,
    acqCost: money("acqCost"),
    saleCost: money("saleCost"),
    rightsValue: money("rightsValue"),
    contribution: money("contribution"),
    approvalYm: $("approvalYm").value,
    newCost: recon ? money("newCost") : 0,
    resOld: num("resOld"), resNew: num("resNew"), res: num("res"),
    asOfYm: nowYm(),
    keepLiving: $("keepLiving").checked,
    elderly: $("elderly").checked,
    birthYm: $("birthYm").value,
    metro: $("metro").checked,
    moveOut: $("moveOut").checked,
  };

  const errors = [];
  const bad = new Set();
  const need = (cond, id, msg) => { if (!cond) { errors.push(msg); bad.add(id); } };
  need(input.salePrice > 0, "salePrice", "양도 예정가액을 입력하세요.");
  need(input.acqPrice > 0, "acqPrice", recon ? "원구입가를 입력하세요." : "취득가액을 입력하세요.");
  need(/^\d{4}-\d{2}$/.test(input.acqYm) && input.acqYm <= "2027-12", "acqYm", "주택 구입 연월을 확인하세요.");
  if (recon) {
    need(input.rightsValue > 0, "rightsValue", "권리가액을 입력하세요.");
    need(/^\d{4}-\d{2}$/.test(input.approvalYm) && input.approvalYm > input.acqYm, "approvalYm",
      "관리처분인가 연월은 구입 연월보다 뒤여야 해요.");
    for (const id of ["resOld", "resNew"]) need(Number.isFinite(input[id]) && input[id] >= 0 && input[id] <= 80, id, "실거주 년수를 확인하세요.");
  } else {
    need(Number.isFinite(input.res) && input.res >= 0 && input.res <= 80, "res", "실거주 년수를 확인하세요.");
  }
  if (!input.oneHouse && input.exclusion === "temp2")
    need(input.houses === 2, "exclusion", "일시적 2주택 특례는 2주택일 때만 선택할 수 있어요.");
  if (input.elderly) need(/^\d{4}-\d{2}$/.test(input.birthYm), "birthYm", "생년월을 입력하세요.");

  document.querySelectorAll(".input-wrap").forEach(w => w.classList.remove("invalid"));
  bad.forEach(id => $(id).closest(".input-wrap").classList.add("invalid"));
  document.querySelectorAll(".hint[data-for]").forEach(h => (h.textContent = koreanAmount(money(h.dataset.for))));
  return { input, errors: [...new Set(errors)] };
}

function render() {
  toggleSections();
  const { input, errors } = readInput();
  $("error").textContent = errors.join(" ");
  $("results").hidden = errors.length > 0;
  if (errors.length) return;

  const rs = calcAll(input, YEARS);
  const min = Math.min(...rs.map(r => r.total));
  const allSame = rs.every(r => r.total === rs[0].total);

  // 연도별 카드
  $("yearCards").innerHTML = rs.map(r => {
    const best = !allSame && r.total === min;
    const diff = r.total - rs[0].total;
    return `<div class="year${best ? " best" : ""}">
      ${best ? '<span class="badge">가장 적음</span>' : ""}
      <div class="y">${r.year}년 양도</div>
      <div class="when">${r.saleYm.replace("-", "년 ")}월 · 보유 ${r.holdTotal}년 · 거주 ${fmtYears(r.resTotal)}</div>
      <div class="total">${r.exempt ? "비과세" : shortWon(r.total)}</div>
      <div class="split">양도세 ${won(r.finalTax)} + 지방세 ${won(r.localTax)}</div>
      <div class="eff">양도가 대비 ${(r.total / input.salePrice * 100).toFixed(2)}%</div>
      ${r.year !== 2027 ? `<div class="diff" style="color:${diff > 0 ? "#d9363e" : diff < 0 ? "#0f9d74" : "#6b7280"}">2027년보다 ${diff === 0 ? "같음" : (diff > 0 ? "+" : "−") + won(Math.abs(diff))}</div>` : ""}
    </div>`;
  }).join("");

  // 상세 표
  const pct = n => (n * 100).toFixed(1) + "%";
  const rows = [];
  const row = (label, fn, cls = "") => rows.push(`<tr class="${cls}"><th>${label}</th>${rs.map(r => `<td>${fn(r)}</td>`).join("")}</tr>`);
  rows.push(`<thead><tr><th></th>${rs.map(r => `<th>${r.year}년</th>`).join("")}</tr></thead><tbody>`);
  row("양도가액", () => won(input.salePrice));
  row("양도차익", r => won(r.totalGain), "strong");
  if (input.recon) {
    row("· 기존건물분", r => won(r.parts[0].gain), "sub");
    row("· 청산금 납부분", r => won(r.parts[1].gain), "sub");
  }
  row("과세 대상 비율 (12억 초과분)", r => (r.exempt ? "비과세" : r.factor < 1 ? pct(r.factor) : "100%"));
  row("과세 양도차익", r => won(r.taxableGain));
  row("장기보유특별공제", r => (r.exempt ? "-" : "−" + won(r.deduction)), "strong");
  rs[0].parts.forEach((p, i) => {
    row(`· ${input.recon ? p.name : "공제율"}`, r => {
      const q = r.parts[i];
      if (!q.lthd) return "-";
      const parts = q.lthd.hold !== undefined ? ` (보유 ${q.lthd.hold}+거주 ${q.lthd.res})` : "";
      return `${q.lthd.rate}%${parts}`;
    }, "sub");
  });
  row("기본공제", r => (r.exempt ? "-" : "−" + won(r.basic)));
  row("과세표준", r => won(r.base), "strong");
  row("세율", r => r.rateLabel);
  row("산출세액", r => won(r.tax));
  row("고령자 감면", r => (r.reduction ? "−" + won(r.reduction) : "-"));
  row("양도소득세", r => won(r.finalTax), "strong");
  row("지방소득세 (10%)", r => won(r.localTax));
  row("합계", r => won(r.total), "grand");
  rows.push("</tbody>");
  $("detail").innerHTML = rows.join("");

  // 연도별 메모
  $("notes").innerHTML = rs.map(r =>
    `<div><h3>${r.year}년</h3><ul>${(r.notes.length ? r.notes : ["특이사항 없음"]).map(n => `<li>${n}</li>`).join("")}</ul></div>`
  ).join("");
}

function fmtYears(y) {
  const whole = Math.floor(y), months = Math.round((y - whole) * 12);
  return months ? `${whole}년 ${months}개월` : `${whole}년`;
}

$("form").addEventListener("input", render);
$("form").addEventListener("change", render);
$("form").addEventListener("submit", e => e.preventDefault());
render();
