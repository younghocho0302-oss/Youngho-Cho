// 주택 보유세(재산세 + 종합부동산세) 계산 로직 — 2026년분(현행법)과 2027·2028년분, 단독 납부 vs 각자 납부
// 2026.12.2 국회 통과 종부세 개정과 2026 지방세제 개편안을 언론·세무 자료로 확인해 반영한 참고용 계산입니다.

const EOK = 1e8;
const MAN = 1e4;

// 누진세율표: [과세표준 상한, 세율]
const PROP_STD = [[6000 * MAN, 0.001], [1.5 * EOK, 0.0015], [3 * EOK, 0.0025], [Infinity, 0.004]];   // 재산세 표준세율
const PROP_ONE = [[6000 * MAN, 0.0005], [1.5 * EOK, 0.001], [3 * EOK, 0.002], [Infinity, 0.0035]];   // 1세대 1주택 특례(공시 9억 이하)
const JB_2026_LE2 = [[3 * EOK, 0.005], [6 * EOK, 0.007], [12 * EOK, 0.01], [25 * EOK, 0.013], [50 * EOK, 0.015], [94 * EOK, 0.02], [Infinity, 0.027]];
const JB_2026_GE3 = [[3 * EOK, 0.005], [6 * EOK, 0.007], [12 * EOK, 0.01], [25 * EOK, 0.02], [50 * EOK, 0.03], [94 * EOK, 0.04], [Infinity, 0.05]];
const JB_2027_LE2 = [[3 * EOK, 0.005], [6 * EOK, 0.007], [12 * EOK, 0.013], [25 * EOK, 0.015], [50 * EOK, 0.02], [94 * EOK, 0.027], [Infinity, 0.035]];
const JB_UNIFIED = [[3 * EOK, 0.005], [6 * EOK, 0.007], [12 * EOK, 0.013], [25 * EOK, 0.02], [50 * EOK, 0.03], [94 * EOK, 0.04], [Infinity, 0.05]];

const RULES = {
  // 종부세 연도별 규칙 (2026 = 현행법, 세부담 상한 계산용)
  jb: {
    2025: { le2: JB_2026_LE2, ge3: JB_2026_GE3, fmv: 0.6, fmvHeavy: 0.6, oneLive: 12 * EOK, oneAway: 12 * EOK, other: 9 * EOK, creditCap: Infinity, resCredit: false },
    2026: { le2: JB_2026_LE2, ge3: JB_2026_GE3, fmv: 0.6, fmvHeavy: 0.6, oneLive: 12 * EOK, oneAway: 12 * EOK, other: 9 * EOK, creditCap: Infinity, resCredit: false },
    2027: { le2: JB_2027_LE2, ge3: JB_UNIFIED, fmv: 0.7, fmvHeavy: 0.7, oneLive: 14 * EOK, oneAway: 12 * EOK, other: 9 * EOK, creditCap: 800 * MAN, resCredit: "transition" },
    2028: { le2: JB_UNIFIED, ge3: JB_UNIFIED, fmv: 0.7, fmvHeavy: 0.8, oneLive: 14 * EOK, oneAway: 12 * EOK, other: 9 * EOK, creditCap: 600 * MAN, resCredit: "only" },
  },
  burdenCap: 1.5,      // 종부세 세부담 상한 150%
  propTopRate: 0.004,  // 재산세 표준세율(3억 초과 구간) — 공제할 재산세액 산식의 분자
  urbanRate: 0.0014,   // 재산세 도시지역분
  eduRate: 0.2,        // 지방교육세 (재산세의 20%)
  ruralRate: 0.2,      // 농어촌특별세 (종부세의 20%)
};

function progressive(base, table) {
  let tax = 0, lower = 0;
  for (const [upper, rate] of table) {
    if (base <= lower) break;
    tax += (Math.min(base, upper) - lower) * rate;
    lower = upper;
  }
  return Math.round(tax * 100) / 100;
}

const ymNum = s => { const [y, m] = s.split("-").map(Number); return y * 12 + (m - 1); };
// 과세기준일(6월 1일)까지 만 연수
const yearsTo = (fromYm, year) => (fromYm ? Math.max(0, Math.floor((ymNum(`${year}-06`) - ymNum(fromYm)) / 12)) : 0);

function propFmv(price, one, special) {
  if (!(one && special)) return 0.6;
  if (price <= 3 * EOK) return 0.43;
  if (price <= 6 * EOK) return 0.44;
  return 0.45;
}
// 재산세 세부담 상한 (직전 연도 재산세 대비)
const propCapRate = price => (price <= 3 * EOK ? 1.05 : price <= 6 * EOK ? 1.1 : 1.3);

const ageCredit = age => (age >= 70 ? 40 : age >= 65 ? 30 : age >= 60 ? 20 : 0);
const periodCredit = y => (y >= 15 ? 50 : y >= 10 ? 40 : y >= 5 ? 20 : 0);

// 연도별 공시가격 (2025·2026 입력값 + 전망)
function priceFor(h, year, input) {
  if (year === 2025) return h.p25 || h.p26;
  if (year === 2026) return h.p26;
  let r = 0;
  if (input.growthMode === "trend") r = h.p25 > 0 ? h.p26 / h.p25 - 1 : 0;
  else if (input.growthMode === "custom") r = (input.growthPct || 0) / 100;
  return Math.round(h.p26 * Math.pow(1 + r, year - 2026));
}

// 재산세 (주택별, 소유 형태와 무관)
function propertyYear(input, year, prevTaxes) {
  const one = input.oneHouse;
  return input.houses.map((h, i) => {
    const price = priceFor(h, year, input);
    const special = year <= 2026 || input.special;   // 2026년까지는 특례가 확정돼 있음
    const fmv = propFmv(price, one, special);
    const base = Math.round(price * fmv);
    const useSpecial = one && special && price <= 9 * EOK;
    let tax = Math.floor(progressive(base, useSpecial ? PROP_ONE : PROP_STD));
    const std = progressive(base, PROP_STD);
    let capped = false;
    const prev = prevTaxes && prevTaxes[i];
    if (input.propCap && prev > 0 && tax > prev * propCapRate(price)) {
      tax = Math.floor(prev * propCapRate(price));
      capped = true;
    }
    const urban = h.urban ? Math.floor(base * RULES.urbanRate) : 0;
    const edu = Math.floor(tax * RULES.eduRate);
    return { price, fmv, base, useSpecial, tax, calcTax: tax, std, urban, edu, capped, paid: false, total: tax + urban + edu };
  });
}

/**
 * 한 사람의 종부세.
 * p: { share(0~1, 각 주택 지분), n(주택 수), one(1세대 1주택으로 과세), live, heavy(80% 대상),
 *      birthYm, acqYm, resYm, prevTotal(직전 연도 재산세 본세 + 종부세) }
 */
function jongbu(year, props, p) {
  const R = RULES.jb[year];
  const priceSum = props.reduce((s, x) => s + x.price, 0) * p.share;
  const propTax = props.reduce((s, x) => s + x.tax, 0) * p.share;
  const stdSum = props.reduce((s, x) => s + x.std, 0) * p.share;
  const baseSum = props.reduce((s, x) => s + x.base, 0) * p.share;
  const basic = p.one ? (p.live ? R.oneLive : R.oneAway) : R.other;
  const fmv = p.heavy ? R.fmvHeavy : R.fmv;
  const base = Math.max(0, priceSum - basic) * fmv;
  const table = p.n >= 3 ? R.ge3 : R.le2;
  const gross = Math.floor(progressive(base, table));
  const topRate = base > 0 ? table.find(([lim]) => base <= lim)[1] : 0;   // 과세표준이 속한 구간 세율 (고지서 '6. 세율')

  // 재산세 중복분 공제 (종부세법 시행령 제4조의3 법정 산식)
  //   공제할 재산세액 = 부과된 재산세 × (종부세 과세표준 × 재산세 공정시장가액비율 × 재산세 표준세율 0.4%)
  //                    ÷ 재산세 과세표준을 표준세율로 계산한 재산세
  let propCredit = 0, creditNumer = 0;
  if (base > 0 && stdSum > 0) {
    const propFmvAvg = baseSum / priceSum;               // 적용된 재산세 공정시장가액비율 (주택이 여럿이면 가중평균)
    creditNumer = Math.floor(base * propFmvAvg * RULES.propTopRate);
    propCredit = Math.floor(Math.min(propTax, propTax * creditNumer / stdSum));
  }
  const net = Math.max(0, gross - propCredit);

  // 1세대 1주택 세액공제
  let credit = 0, creditRate = 0, ageRate = 0, longRate = 0, longKind = "";
  const age = yearsTo(p.birthYm, year), hold = yearsTo(p.acqYm, year), res = p.live ? yearsTo(p.resYm, year) : 0;
  if (p.one && net > 0) {
    ageRate = ageCredit(age);
    const holdFull = periodCredit(hold), resRate = periodCredit(res);
    if (R.resCredit === false) { longRate = holdFull; longKind = "보유"; }
    else if (R.resCredit === "transition") {
      const half = holdFull / 2;
      longRate = Math.max(half, resRate); longKind = resRate >= half ? "거주" : "보유(1/2)";
    } else { longRate = resRate; longKind = "거주"; }
    creditRate = Math.min(80, ageRate + longRate);
    credit = Math.min(Math.floor(net * creditRate / 100), R.creditCap);
  }
  let tax = net - credit;
  let capped = false;
  if (p.prevTotal > 0 && tax > 0 && propTax + tax > p.prevTotal * RULES.burdenCap) {
    tax = Math.max(0, Math.floor(p.prevTotal * RULES.burdenCap - propTax));
    capped = true;
  }
  const rural = Math.floor(tax * RULES.ruralRate);
  return { priceSum, topRate, propTax, stdSum: Math.floor(stdSum), creditNumer, basic, fmv, base, gross, propCredit, credit, creditRate, ageRate, longRate, longKind,
    creditRaw: p.one ? Math.floor(net * creditRate / 100) : 0, age, hold, res, tax, capped, rural, total: tax + rural };
}

/**
 * input:
 *   houses: [{ p25, p26 (공시가격), paid25, paid26 (재산세 본세 납부액, 선택), urban }],
 *   growthMode: "trend" | "flat" | "custom", growthPct,
 *   oneHouse (1세대 1주택, 1채일 때), live, adj (조정대상지역 주택 포함),
 *   birthYm, acqYm, resYm, special (재산세 1주택 특례 지속 가정), propCap (재산세 세부담 상한 적용),
 *   joint (부부 공동명의), share (본인 지분 %, 공동명의일 때)
 * 반환: years = [2026, 2027, 2028] 각각 { single, split(공동명의일 때) }. 2026년은 현행법
 */
function calcAll(input, years = [2026, 2027, 2028]) {
  const n = input.houses.length;
  const one = input.oneHouse && n === 1;
  input = { ...input, oneHouse: one };
  const heavyMulti = !one && (n >= 3 || (n === 2 && input.adj));

  // 재산세: 2025·2026년은 납부액을 넣었으면 그 값, 아니면 계산값. 이후 연도는 직전 연도 대비 상한 적용
  const usePaid = (list, key) => list.forEach((x, i) => {
    const paid = input.houses[i][key];
    if (paid > 0) {
      x.tax = paid; x.paid = true; x.capped = false;
      x.edu = Math.floor(paid * RULES.eduRate);
      x.total = x.tax + x.urban + x.edu;
    }
  });
  const props25 = propertyYear(input, 2025, null);
  usePaid(props25, "paid25");
  const props26 = propertyYear(input, 2026, input.houses.map((h, i) => (h.paid25 > 0 ? props25[i].tax : 0)));
  usePaid(props26, "paid26");
  const propsBy = { 2025: props25, 2026: props26 };
  let prevTaxes = props26.map(x => x.tax);
  for (const y of years.filter(y => y > 2026)) {
    propsBy[y] = propertyYear(input, y, prevTaxes);
    prevTaxes = propsBy[y].map(x => x.tax);
  }

  // 납세자 구성
  const owner = { birthYm: input.birthYm, acqYm: input.acqYm, resYm: input.resYm, live: input.live };
  const s = input.joint ? Math.min(99, Math.max(1, input.share)) / 100 : 1;
  const scenarios = {
    // 단독 납부: 한 사람 명의(또는 1주택 공동명의 특례 신청)로 전부 과세
    single: [{ ...owner, share: 1, n, one, heavy: heavyMulti }],
  };
  if (input.joint) {
    // 각자 납부: 지분대로 나눠 각자 9억 공제, 세액공제 없음. 조정대상지역 1주택 공동명의는 2028년 80% 대상이라는 해석을 따름
    const heavySplit = n >= 3 || (n <= 2 && input.adj);
    scenarios.split = [
      { ...owner, share: s, n, one: false, heavy: heavySplit, who: "본인" },
      { ...owner, share: 1 - s, n, one: false, heavy: heavySplit, who: "배우자" },
    ];
  }

  const out = { props: propsBy, years: [] };
  const prev = {};
  for (const key of Object.keys(scenarios)) {
    // 2025년 종부세(현행법) — 2026년 세부담 상한 기준
    prev[key] = scenarios[key].map(p => {
      const j = jongbu(2025, props25, { ...p, prevTotal: 0 });
      return j.propTax + j.tax;
    });
  }
  for (const y of years) {
    const row = { year: y };
    for (const key of Object.keys(scenarios)) {
      const people = scenarios[key].map((p, i) => ({ who: p.who, ...jongbu(y, propsBy[y], { ...p, prevTotal: prev[key][i] }) }));
      prev[key] = people.map(j => j.propTax + j.tax);
      const propTotal = propsBy[y].reduce((a, x) => a + x.total, 0);
      const jbTotal = people.reduce((a, j) => a + j.total, 0);
      row[key] = { people, propTotal, jb: people.reduce((a, j) => a + j.tax, 0), rural: people.reduce((a, j) => a + j.rural, 0),
        jbTotal, total: propTotal + jbTotal };
    }
    out.years.push(row);
  }
  out.oneHouse = one;
  return out;
}

if (typeof module !== "undefined") {
  module.exports = { calcAll, jongbu, propertyYear, progressive, priceFor, RULES };
}
