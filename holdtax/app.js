// 입력을 읽어 tax.js로 2027·2028년 재산세·종부세(단독 납부 vs 각자 납부)를 계산하고 화면에 보여줍니다.

const $ = id => document.getElementById(id);
const won = n => Math.round(n).toLocaleString("ko-KR") + "원";
const digitsOnly = s => s.replace(/[^0-9]/g, "");
const YEARS = [2026, 2027, 2028];

function koreanAmount(n) {
  if (!n) return "";
  const eok = Math.floor(n / 1e8), man = Math.floor((n % 1e8) / 1e4), rest = n % 1e4;
  const parts = [];
  if (eok) parts.push(eok.toLocaleString("ko-KR") + "억");
  if (man) parts.push(man.toLocaleString("ko-KR") + "만");
  if (rest) parts.push(rest.toLocaleString("ko-KR"));
  return parts.join(" ") + "원";
}
function shortWon(n) {
  if (n < 1e4) return won(n);
  const man = Math.round(n / 1e4);
  const eok = Math.floor(man / 1e4), rest = man % 1e4;
  return (eok ? eok.toLocaleString("ko-KR") + "억 " : "") + (rest ? rest.toLocaleString("ko-KR") + "만" : "") + "원";
}

// 금액 입력: 천 단위 쉼표 + 커서 위치 유지
function moneyInput(el) {
  el.addEventListener("input", () => {
    const before = digitsOnly(el.value.slice(0, el.selectionStart)).length;
    const digits = digitsOnly(el.value).replace(/^0+(?=\d)/, "").slice(0, 13);
    el.value = digits ? Number(digits).toLocaleString("en-US") : "";
    let pos = 0, seen = 0;
    while (pos < el.value.length && seen < before) { if (/\d/.test(el.value[pos])) seen++; pos++; }
    el.setSelectionRange(pos, pos);
  });
}
const moneyOf = el => Number(digitsOnly(el.value));
const radio = name => document.querySelector(`input[name="${name}"]:checked`).value;
const fmt = n => (n ? Number(n).toLocaleString("en-US") : "");

// 주택별 입력 칸 (주택 수에 맞춰 늘리고 줄임, 이미 쓴 값은 유지)
const DEFAULTS = [
  { p25: 1800000000, p26: 2000000000, paid25: 2780000, paid26: 2970000 },
  { p25: 750000000, p26: 800000000, paid25: 0, paid26: 0 },
  { p25: 480000000, p26: 500000000, paid25: 0, paid26: 0 },
];
function moneyField(cls, label, value) {
  return `<label class="field"><span class="yr">${label}</span>
    <div class="input-wrap"><input class="money ${cls}" inputmode="numeric" value="${fmt(value)}" placeholder="${cls.startsWith("paid") ? "선택" : ""}"><span class="unit">원</span></div>
    <span class="hint"></span></label>`;
}
function syncHouses() {
  const n = Number($("count").value);
  const box = $("houses");
  while (box.children.length < n) {
    const i = box.children.length, d = DEFAULTS[i] || {};
    const el = document.createElement("div");
    el.className = "house";
    el.innerHTML = `<span class="idx">${i + 1}</span><div class="body">
      <div class="row2">${moneyField("p25", "2025년 공시가격", d.p25)}${moneyField("p26", "2026년 공시가격", d.p26)}</div>
      <div class="row2">${moneyField("paid25", "2025년 재산세 납부", d.paid25)}${moneyField("paid26", "2026년 재산세 납부", d.paid26)}</div>
      <div class="lookup">
        <a class="lookup-btn" href="https://www.realtyprice.kr/" target="_blank" rel="noopener">공시가격 조회 ↗</a>
      </div>
      <label class="check"><input type="checkbox" class="urban" checked> 도시지역 <small>(도시지역분 0.14%)</small></label>
    </div><span></span>`;
    el.querySelectorAll("input.money").forEach(moneyInput);
    box.append(el);
  }
  while (box.children.length > n) box.lastElementChild.remove();
}

function toggleSections(n) {
  const one = n === 1 && radio("one") === "yes";
  const state = {
    single: n === 1, one, live: one && radio("live") === "yes",
    custom: radio("growth") === "custom", joint: radio("joint") === "yes", noCredit: !one,
  };
  document.querySelectorAll("[data-show]").forEach(el => (el.hidden = !state[el.dataset.show]));
}

function readInput() {
  const boxes = [...$("houses").children];
  const v = (b, c) => moneyOf(b.querySelector("." + c));
  const houses = boxes.map(b => ({ p25: v(b, "p25"), p26: v(b, "p26"), paid25: v(b, "paid25"), paid26: v(b, "paid26"), urban: b.querySelector(".urban").checked }));
  const input = {
    houses,
    growthMode: radio("growth"),
    growthPct: Number($("growthPct").value.replace(/,/g, "").trim()),
    oneHouse: houses.length === 1 && radio("one") === "yes",
    live: radio("live") === "yes",
    adj: $("adj").checked,
    birthYm: $("birthYm").value, acqYm: $("acqYm").value, resYm: $("resYm").value,
    special: $("special").checked, propCap: $("propCap").checked,
    joint: radio("joint") === "yes",
    share: Number($("share").value.replace(/,/g, "").trim()),
  };

  const errors = [];
  document.querySelectorAll(".input-wrap").forEach(w => w.classList.remove("invalid"));
  const bad = (el, msg) => { el.closest(".input-wrap").classList.add("invalid"); errors.push(msg); };
  boxes.forEach((b, i) => {
    b.querySelectorAll("input.money").forEach(el => (el.closest(".field").querySelector(".hint").textContent = koreanAmount(moneyOf(el))));
    if (!(houses[i].p26 > 0)) bad(b.querySelector(".p26"), `${i + 1}번 주택의 2026년 공시가격을 입력하세요.`);
    if (input.growthMode === "trend" && !(houses[i].p25 > 0)) bad(b.querySelector(".p25"), `${i + 1}번 주택의 2025년 공시가격이 있어야 추세를 계산할 수 있어요.`);
  });
  if (input.growthMode === "custom" && !(Number.isFinite(input.growthPct) && input.growthPct >= -30 && input.growthPct <= 50))
    bad($("growthPct"), "변동률은 −30~50% 사이로 입력하세요.");
  if (input.joint && !(input.share >= 1 && input.share <= 99)) bad($("share"), "지분은 1~99% 사이로 입력하세요.");
  const okYm = s => /^\d{4}-\d{2}$/.test(s) && s <= "2027-06";
  if (!okYm(input.birthYm)) bad($("birthYm"), "생년월을 확인하세요.");
  if (!okYm(input.acqYm)) bad($("acqYm"), "취득 연월을 확인하세요.");
  if (input.oneHouse && input.live && !(okYm(input.resYm) && input.resYm >= input.acqYm)) bad($("resYm"), "거주 시작 연월은 취득 연월 이후여야 해요.");
  return { input, errors };
}

const LABEL = { single: "단독 납부", split: "각자 납부" };

function render() {
  syncHouses();
  const n = $("houses").children.length;
  toggleSections(n);
  const { input, errors } = readInput();
  $("error").textContent = errors.join(" ");
  $("results").hidden = errors.length > 0;
  if (errors.length) return;

  const out = calcAll(input, YEARS);
  const keys = input.joint ? ["single", "split"] : ["single"];
  const singleNote = out.oneHouse ? (input.joint ? "1주택 공동명의 특례 신청" : "1세대 1주택") : "한 사람 명의로 계산";

  // 연도별 카드
  $("yearCards").innerHTML = out.years.map(r => {
    const min = Math.min(...keys.map(k => r[k].total));
    return `<div class="year">
      <div class="y">${r.year}년 보유세${r.year === 2026 ? " <small>(현행법)</small>" : ""}</div>
      <div class="when">${r.year}년 6월 1일 기준${r.year === 2026 ? " · 올해 고지분" : " · 예상"}</div>
      <div class="pair">${keys.map(k => {
        const x = r[k], best = keys.length > 1 && x.total === min && r.single.total !== r.split.total;
        return `<div class="opt${best ? " best" : ""}">
          <div class="t"><span>${LABEL[k]}${k === "single" ? ` <small>(${singleNote})</small>` : ` <small>(지분 ${input.share}:${100 - input.share})</small>`}</span>${best ? "<b>유리</b>" : ""}</div>
          <div class="v">${shortWon(x.total)}</div>
          <div class="s">재산세 ${won(x.propTotal)} · 종부세+농특세 ${won(x.jbTotal)}</div>
        </div>`;
      }).join("")}</div>
      ${keys.length > 1 ? `<div class="diff">차이 ${won(Math.abs(r.single.total - r.split.total))}</div>` : ""}
    </div>`;
  }).join("");

  // 상세 표: 열 = 연도 × 납부 방식
  const cols = [];
  out.years.forEach(r => keys.forEach(k => cols.push({ r, k, x: r[k] })));
  const rows = [];
  const row = (label, fn, cls = "") => rows.push(`<tr class="${cls}"><th>${label}</th>${cols.map(c => `<td>${fn(c)}</td>`).join("")}</tr>`);
  const sep = label => rows.push(`<tr class="sep"><th colspan="${cols.length + 1}">${label}</th></tr>`);
  rows.push(`<thead><tr><th></th>${cols.map(c => `<th>${c.r.year}${keys.length > 1 ? `<br>${LABEL[c.k]}` : "년"}</th>`).join("")}</tr></thead><tbody>`);

  sep("재산세 (주택별, 명의와 무관)");
  input.houses.forEach((h, i) => {
    const tag = input.houses.length > 1 ? `${i + 1}번 ` : "";
    const p = y => out.props[y][i];
    row(`${tag}공시가격`, c => won(p(c.r.year).price));
    row(`· 과세표준 (×${Math.round(p(2027).fmv * 100)}%)`, c => won(p(c.r.year).base), "sub");
    row(`· 재산세${p(2026).useSpecial ? " (특례세율)" : ""}`, c => {
      const x = p(c.r.year);
      return won(x.tax) + (x.capped ? " *" : "") + (x.paid ? `<br><small>납부액 (계산값 ${won(x.calcTax)})</small>` : "");
    }, "sub");
    row(`· 직전 연도 재산세`, c => (c.r.year !== 2026 ? "-" : out.props[2025][i].paid ? won(h.paid25) + " (2025 납부)" : won(out.props[2025][i].tax) + " (2025 계산)"), "sub");
  });
  row("도시지역분", c => won(out.props[c.r.year].reduce((a, x) => a + x.urban, 0)));
  row("지방교육세", c => won(out.props[c.r.year].reduce((a, x) => a + x.edu, 0)));
  row("재산세 합계", c => won(c.x.propTotal), "strong");

  sep("종합부동산세");
  const ppl = c => c.x.people;
  const each = (fn, join = " + ") => c => ppl(c).map(fn).join(join);
  row("과세 대상 공시가격", each(p => won(p.priceSum)));
  row("기본공제", each(p => won(p.basic)));
  row("공정시장가액비율", c => `${Math.round(ppl(c)[0].fmv * 100)}%`);
  row("과세표준", each(p => won(p.base)));
  row("세율 (해당 구간)", each(p => (p.base > 0 ? (p.topRate * 100).toFixed(2) + "%" : "-")));
  row("산출세액 (누진 계산)", each(p => won(p.gross)));
  row("공제할 재산세액 (ⓐ×ⓑ/ⓒ)", each(p => (p.propCredit ? "−" + won(p.propCredit) : "0")));
  row("ⓐ 해당연도 재산세액", each(p => won(Math.floor(p.propTax))), "sub");
  row("ⓑ 과세표준 표준세율 재산세", each(p => won(p.creditNumer)), "sub");
  row("ⓒ 총표준세율 재산세액", each(p => won(p.stdSum)), "sub");
  if (out.oneHouse) row("1세대 1주택 세액공제", c => {
    const p = ppl(c)[0];
    if (c.k !== "single") return "없음";
    return p.credit ? `−${won(p.credit)}<br><small>${p.creditRate}% (나이 ${p.ageRate} + ${p.longKind} ${p.longRate})${p.creditRaw > p.credit ? " · 한도" : ""}</small>` : "-";
  });
  if (cols.some(c => ppl(c).some(p => p.capped))) row("세부담 상한(150%)", each(p => (p.capped ? "적용" : "-"), " / "));
  row("종합부동산세", c => won(c.x.jb), "strong");
  row("농어촌특별세 (20%)", c => won(c.x.rural));
  sep("");
  row("보유세 합계", c => won(c.x.total), "grand");
  rows.push("</tbody>");
  $("detail").innerHTML = rows.join("");

  // 종부세 세율표 (법 제9조) — 과세표준이 속한 구간 표시
  const RJ = RULES.jb;
  const rateCols = [
    { title: "2026년<br><small>현행<br>2주택 이하</small>", table: RJ[2026].le2, years: n <= 2 ? [2026] : [] },
    { title: "2027년<br><small>2주택 이하</small>", table: RJ[2027].le2, years: n <= 2 ? [2027] : [] },
    { title: "2028년~<br><small>2027년<br>3주택 이상</small>", table: RJ[2028].le2, years: n >= 3 ? [2027, 2028] : [2028] },
  ];
  const man = v => {
    const e = Math.floor(v / 1e8), m = Math.round((v % 1e8) / 1e4);
    return (e ? `${e}억` : "") + (m ? `${m.toLocaleString()}만` : "");
  };
  const limits = RJ[2026].le2.map(([lim]) => lim);
  const label = (i) => {
    const lo = i ? limits[i - 1] / 1e8 : 0, hi = limits[i] / 1e8;
    return i === 0 ? `${hi}억 이하` : hi === Infinity ? `${lo}억 초과` : `${lo}억~${hi}억`;
  };
  const baseOf = y => (out.years.find(r => r.year === y) || {}).single?.people[0].base || 0;
  const bandOf = b => (b > 0 ? limits.findIndex(l => b <= l) : -1);
  $("rateTable").innerHTML = `<thead><tr><th>과세표준</th>${rateCols.map(c => `<th>${c.title}</th>`).join("")}</tr></thead><tbody>` +
    limits.map((_, i) => `<tr><th>${label(i)}</th>${rateCols.map(c => {
      const start = i ? progressive(limits[i - 1], c.table) : 0;
      const rate = (c.table[i][1] * 100).toFixed(1) + "%";
      const hits = c.years.filter(y => bandOf(baseOf(y)) === i);
      return `<td class="${hits.length ? "hit" : ""}"><b>${rate}</b>${i ? `<br><small>${man(start)} +</small>` : ""}${hits.map(y => `<br><span class="tag">${y} 내 구간</span>`).join("")}</td>`;
    }).join("")}</tr>`).join("") + "</tbody>";

  // 연도별 적용 내용
  $("notes").innerHTML = out.years.map(r => {
    const s = r.single.people[0];
    const items = [];
    if (out.oneHouse && s.base > 0) items.push(`기준일 나이 만 ${s.age}세 · 보유 ${s.hold}년${input.live ? ` · 거주 ${s.res}년` : ""}`);
    if (r.year === 2026) items.push(`현행법: 종부세 공제 ${out.oneHouse ? "1세대 1주택 12억원" : "9억원"}, 공정시장가액비율 60%, 세율 ${n >= 3 ? "3주택 이상 0.5~5.0%" : "0.5~2.7%"}${out.oneHouse ? ", 세액공제는 고령자 + 보유기간(한도 없음)" : ""}`);
    if (r.year === 2026 && input.houses.some(h => h.paid26 > 0)) items.push("재산세는 입력한 2026년 납부액을 썼어요. 표의 계산값과 다르면 세부담 상한이나 지자체 감면 등이 적용된 거예요.");
    if (r.year === 2026) items.push("종부세 세부담 상한은 2025년 공시가격으로 계산한 2025년 세액을 기준으로 했어요.");
    if (r.year === 2028) items.push("종부세 세율: 주택 수와 무관한 단일 세율(0.5~5.0%)");
    if (r.year === 2027) items.push(`종부세 세율(${n >= 3 ? "3주택 이상" : "2주택 이하"}): 과세표준 3억 0.5% · 6억 0.7% · 12억 1.3% · 25억 ${n >= 3 ? "2.0" : "1.5"}% · 50억 ${n >= 3 ? "3.0" : "2.0"}% · 94억 ${n >= 3 ? "4.0" : "2.7"}% · 초과 ${n >= 3 ? "5.0" : "3.5"}% (구간별 누진)`);
    if (out.props[r.year].some(x => x.capped)) items.push("* 재산세 세부담 상한으로 줄어든 금액이에요.");
    if (input.joint && out.oneHouse) items.push("1주택 공동명의는 해마다 9월에 특례(단독 납부)를 신청할 수 있어요. 세무서가 두 방식 중 적은 세액을 부과할 수 있게 바뀌었다는 보도가 있어요.");
    if (input.joint && !out.oneHouse) items.push("다주택은 단독 납부 특례가 없어요. 단독 납부 값은 전부 한 사람 명의일 때의 비교용이에요.");
    if (r.year === 2028 && input.joint && input.adj && n <= 2) items.push("각자 납부 시 조정대상지역 주택이 있어 공정시장가액비율 80%를 적용했어요.");
    return `<div><h3>${r.year}년</h3><ul>${items.map(x => `<li>${x}</li>`).join("")}</ul></div>`;
  }).join("");
}

$("form").addEventListener("input", render);
$("form").addEventListener("change", render);
$("form").addEventListener("submit", e => e.preventDefault());
render();
