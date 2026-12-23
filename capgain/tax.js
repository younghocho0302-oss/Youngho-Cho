// 주택 양도소득세 계산 로직 (화면과 무관한 순수 함수)
//
// 근거: 현행 소득세법 + 2026년 세제개편안(정부안, 2026.8 발표) 중 주택 양도세 항목.
// 정부안 수치는 언론·세무 자료로 확인한 값이며, 국회 통과 법률과 다를 수 있습니다.
// 금액 단위: 원. 기간은 연·월 단위로 계산합니다(같은 날짜로 가정).

const EOK = 100000000; // 1억

// 연도별 규칙 (정부안)
const RULES = {
  // 1세대 1주택 장기보유특별공제(표2): 연 공제율과 최대치(%)
  lthd1: {
    2027: { hold: 4, holdMax: 40, res: 4, resMax: 40, cap: Infinity },
    2028: { hold: 2, holdMax: 20, res: 6, resMax: 60, cap: 20 * EOK },
    2029: { hold: 0, holdMax: 0, res: 8, resMax: 80, cap: 10 * EOK },
  },
  // 조정대상지역 다주택 중과 가산세율(%p)
  surcharge: {
    2027: { two: 5, three: 10 },
    2028: { two: 10, three: 15 },
    2029: { two: 20, three: 30 },
  },
  // 고령자(만 65세 이상) 수도권 주택 양도 후 비수도권 이주 감면
  elderly: {
    2027: { rate: 0.5, max: 5 * EOK },
    2028: { rate: 0.3, max: 3 * EOK },
    2029: { rate: 0, max: 0 },
  },
};

const HIGH_PRICE = 12 * EOK;         // 1세대 1주택 고가주택 기준
const BASIC_DEDUCTION = 2500000;     // 양도소득 기본공제 (연 250만원)
const BASIC_DEDUCTION_LONG = 25000000; // 정부안: 10년 이상 거주 + 양도가 30억 이하 1세대 1주택

// 기본세율 (과세표준 상한, 세율, 누진공제)
const BRACKETS = [
  [14000000, 0.06, 0],
  [50000000, 0.15, 1260000],
  [88000000, 0.24, 5760000],
  [150000000, 0.35, 15440000],
  [300000000, 0.38, 19940000],
  [500000000, 0.40, 25940000],
  [1000000000, 0.42, 35940000],
  [Infinity, 0.45, 65940000],
];

const ruleYear = y => (y >= 2029 ? 2029 : y <= 2027 ? 2027 : y);

// "2015-03" → 개월 수 비교용 숫자
function ym(s) {
  const [y, m] = s.split("-").map(Number);
  return y * 12 + (m - 1);
}

function fullYears(fromYm, toYm) {
  return Math.max(0, Math.floor((ym(toYm) - ym(fromYm)) / 12));
}

function basicTax(base, surchargePct = 0) {
  if (base <= 0) return 0;
  const [, rate, deduction] = BRACKETS.find(([limit]) => base <= limit);
  return base * rate - deduction + base * (surchargePct / 100);
}

// 장기보유특별공제율(%)
function lthdRate({ year, holdYears, resYears, oneHouse, heavy }) {
  if (heavy) return { rate: 0, table: "중과 대상: 공제 없음" };
  if (holdYears < 3) return { rate: 0, table: "보유 3년 미만: 공제 없음" };
  if (oneHouse && resYears >= 2) {
    const r = RULES.lthd1[ruleYear(year)];
    const hold = Math.min(holdYears * r.hold, r.holdMax);
    const res = Math.min(Math.floor(resYears) * r.res, r.resMax);
    return { rate: hold + res, hold, res, table: "1세대 1주택(표2)" };
  }
  return { rate: Math.min(holdYears * 2, 30), table: "일반(표1)" };
}

/**
 * input:
 *   salePrice, saleMonth(1~12), oneHouse, adjAtAcq(취득 당시 조정대상지역),
 *   houses(2|3, 다주택일 때), adjAtSale(양도 시 조정대상지역),
 *   exclusion(다주택 중과 배제 사유: EXCLUSIONS의 키, 없으면 "none"),
 *   recon(재건축 여부),
 *   acqPrice, acqYm("YYYY-MM"), acqCost(취득세·중개수수료 등), saleCost(양도 시 중개수수료 등),
 *   [재건축] rightsValue(권리가액), contribution(추가분담금), approvalYm(관리처분인가 연월), newCost(신축 취득세 등)
 *   resOld, resNew (재건축: 구축·신축 실거주 년수) | res (일반: 실거주 년수), asOfYm(거주 년수 기준 시점),
 *   keepLiving(양도 시까지 계속 거주), birthYm, metro(수도권 주택), moveOut(비수도권 이주 예정)
 */
// 다주택 중과 배제 사유 (소득세법 시행령 제167조의3·제167조의10·제167조의11 요약)
const EXCLUSIONS = {
  none: "해당 없음",
  temp2: "일시적 2주택",
  local: "지방 저가주택",
  rental: "장기임대주택",
  inherit: "상속주택",
  contract: "지정 공고 전 계약",
  other: "그 밖의 배제 사유",
};

function calcYear(input, year) {
  const excl = EXCLUSIONS[input.exclusion] ? input.exclusion : "none";
  // 일시적 2주택 특례: 1세대 1주택으로 보고 비과세·장특(표2)을 적용
  const temp2 = !input.oneHouse && excl === "temp2" && input.houses === 2;
  const oneHouse = input.oneHouse || temp2;
  const saleYm = `${year}-${String(input.saleMonth).padStart(2, "0")}`;
  const notes = [];

  // 거주기간: 기준 시점 이후 양도일까지 계속 거주하면 그만큼 더함
  const extra = input.keepLiving ? Math.max(0, (ym(saleYm) - ym(input.asOfYm)) / 12) : 0;
  const resNewNow = input.recon ? input.resNew + extra : 0;
  const resTotal = input.recon ? input.resOld + resNewNow : input.res + extra;

  const holdTotal = fullYears(input.acqYm, saleYm);
  const holdMonths = ym(saleYm) - ym(input.acqYm);

  // 1) 양도차익
  let parts;
  if (input.recon) {
    const before = input.rightsValue - input.acqPrice - input.acqCost;
    const after = input.salePrice - input.rightsValue - input.contribution - input.saleCost - input.newCost;
    const ratio = input.rightsValue / (input.rightsValue + input.contribution);
    parts = [
      { name: "기존건물분", gain: before + after * ratio, holdYears: holdTotal, resYears: resTotal,
        detail: { before, after, ratio } },
      { name: "청산금 납부분", gain: after * (1 - ratio), holdYears: fullYears(input.approvalYm, saleYm),
        resYears: resNewNow },
    ];
  } else {
    parts = [{ name: "양도차익", gain: input.salePrice - input.acqPrice - input.acqCost - input.saleCost,
      holdYears: holdTotal, resYears: resTotal }];
  }
  const totalGain = parts.reduce((s, p) => s + p.gain, 0);

  // 2) 1세대 1주택 비과세 / 고가주택
  if (temp2) notes.push("일시적 2주택 특례: 1세대 1주택으로 보고 계산했어요 (신규 주택 취득 후 3년 안에 종전 주택 양도).");
  const exemptOk = oneHouse && holdTotal >= 2 && (!input.adjAtAcq || resTotal >= 2);
  if (oneHouse && !exemptOk) {
    notes.push(holdTotal < 2 ? "보유 2년 미만이라 1세대 1주택 비과세를 받을 수 없어요."
      : "취득 당시 조정대상지역 주택은 거주 2년 이상이어야 비과세를 받을 수 있어요.");
  }
  let factor = 1;
  if (exemptOk) {
    if (input.salePrice <= HIGH_PRICE) {
      notes.push("양도가액 12억원 이하 1세대 1주택이라 비과세예요.");
      return result({ year, saleYm, parts, totalGain, exempt: true, notes, holdTotal, resTotal });
    }
    factor = (input.salePrice - HIGH_PRICE) / input.salePrice;
    notes.push(`고가주택: 양도가액 중 12억원 초과분 비율(${(factor * 100).toFixed(1)}%)만 과세해요.`);
  }

  // 3) 장기보유특별공제
  const multi = !oneHouse && input.houses >= 2;
  const excluded = multi && input.adjAtSale && excl !== "none" && excl !== "temp2";
  const heavy = multi && input.adjAtSale && !excluded;
  if (excluded) notes.push(`중과 배제(${EXCLUSIONS[excl]}): 기본세율과 일반 장기보유특별공제(표1)를 적용했어요.`);
  let deduction = 0;
  for (const p of parts) {
    p.taxable = p.gain * factor;
    p.lthd = lthdRate({ year, holdYears: p.holdYears, resYears: p.resYears, oneHouse: exemptOk, heavy });
    p.deduction = Math.max(0, p.taxable) * (p.lthd.rate / 100);
    deduction += p.deduction;
  }
  const lthdCap = exemptOk ? RULES.lthd1[ruleYear(year)].cap : Infinity;
  if (deduction > lthdCap) {
    notes.push(`장기보유특별공제가 한도(${lthdCap / EOK}억원)를 넘어 한도까지만 공제해요.`);
    deduction = lthdCap;
  }
  const taxableGain = parts.reduce((s, p) => s + p.taxable, 0);
  const income = Math.max(0, taxableGain - deduction);

  // 4) 기본공제
  const longResident = exemptOk && resTotal >= 10 && input.salePrice <= 30 * EOK;
  const basic = Math.min(income, longResident ? BASIC_DEDUCTION_LONG : BASIC_DEDUCTION);
  if (longResident) notes.push("10년 이상 거주 1세대 1주택(양도가 30억원 이하): 기본공제 2,500만원 (정부안)");
  const base = Math.max(0, income - basic);

  // 5) 세율
  const surchargePct = heavy ? RULES.surcharge[ruleYear(year)][input.houses >= 3 ? "three" : "two"] : 0;
  const progressive = basicTax(base, surchargePct);
  let shortRate = 0;
  if (holdMonths < 12) shortRate = 0.7;
  else if (holdMonths < 24) shortRate = 0.6;
  const shortTax = base * shortRate;
  const tax = Math.floor(Math.max(progressive, shortTax));
  let rateLabel = "기본세율 6~45%";
  if (shortTax > progressive) rateLabel = `단기보유 ${shortRate * 100}%`;
  else if (heavy) rateLabel = `기본세율 + 중과 ${surchargePct}%p`;
  if (heavy) notes.push(`조정대상지역 ${input.houses >= 3 ? "3주택 이상" : "2주택"} 중과: +${surchargePct}%p, 장기보유특별공제 없음`);

  // 6) 고령자 감면 (정부안)
  let reduction = 0;
  if (input.elderly) {
    const age = Math.floor((ym(saleYm) - ym(input.birthYm)) / 12);
    const r = RULES.elderly[ruleYear(year)];
    const why = [];
    if (r.rate === 0) why.push("2029년부터는 감면 기간이 끝나요");
    if (age < 65) why.push(`양도 시 만 ${age}세 (만 65세 이상 필요)`);
    if (!oneHouse) why.push("1주택자만 해당");
    if (!input.metro) why.push("수도권 주택만 해당");
    if (!input.moveOut) why.push("양도 후 6개월 안에 비수도권 이주 필요");
    if (resTotal < 5) why.push("5년 이상 거주 필요");
    if (!input.keepLiving) why.push("양도 직전 2년 계속 거주 필요");
    if (why.length === 0) {
      reduction = Math.floor(Math.min(tax * r.rate, r.max));
      notes.push(`고령자 감면 ${r.rate * 100}% (한도 ${r.max / EOK}억원) 적용`);
    } else {
      notes.push("고령자 감면 미적용: " + why.join(", "));
    }
  }

  const finalTax = tax - reduction;
  const localTax = Math.floor(finalTax * 0.1);
  return result({ year, saleYm, parts, totalGain, factor, taxableGain, deduction, income, basic, base,
    rateLabel, tax, reduction, finalTax, localTax, notes, holdTotal, resTotal });
}

function result(r) {
  const out = { exempt: false, factor: 0, taxableGain: 0, deduction: 0, income: 0, basic: 0, base: 0,
    rateLabel: "-", tax: 0, reduction: 0, finalTax: 0, localTax: 0, ...r };
  out.total = out.finalTax + out.localTax;
  return out;
}

function calcAll(input, years = [2027, 2028, 2029]) {
  return years.map(y => calcYear(input, y));
}

if (typeof module !== "undefined") {
  module.exports = { calcYear, calcAll, basicTax, lthdRate, RULES, EXCLUSIONS };
}
