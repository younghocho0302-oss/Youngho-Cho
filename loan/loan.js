// 대출 상환 계산 로직 (화면과 무관한 순수 함수)
// 금액은 원 단위 정수로 반올림하고, 마지막 회차에서 남은 잔액을 정확히 0으로 맞춥니다.

/**
 * 원리금 균등 상환: 매달 같은 금액(원금 + 이자)을 냅니다.
 * 월 납입금 M = P × r × (1 + r)^n / ((1 + r)^n − 1),  r = 연이율 / 12
 */
function amortizing(principal, annualRatePct, months) {
  const r = annualRatePct / 100 / 12;
  const payment = r === 0
    ? Math.round(principal / months)
    : Math.round((principal * r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1));

  const rows = [];
  let balance = principal;
  for (let i = 1; i <= months; i++) {
    const interest = Math.round(balance * r);
    let principalPart = payment - interest;
    if (i === months) principalPart = balance; // 마지막 회차: 반올림 차이 정리
    balance -= principalPart;
    rows.push({ no: i, payment: principalPart + interest, principal: principalPart, interest, balance });
  }
  return summarize(rows, payment);
}

/**
 * 만기 일시 상환: 매달 이자만 내고, 원금은 마지막 회차에 한꺼번에 갚습니다.
 */
function interestOnly(principal, annualRatePct, months) {
  const r = annualRatePct / 100 / 12;
  const interest = Math.round(principal * r);
  const rows = [];
  for (let i = 1; i <= months; i++) {
    const principalPart = i === months ? principal : 0;
    rows.push({
      no: i,
      payment: interest + principalPart,
      principal: principalPart,
      interest,
      balance: i === months ? 0 : principal,
    });
  }
  return summarize(rows, interest);
}

function summarize(rows, monthlyPayment) {
  const totalInterest = rows.reduce((s, row) => s + row.interest, 0);
  const totalPayment = rows.reduce((s, row) => s + row.payment, 0);
  return { monthlyPayment, totalInterest, totalPayment, rows };
}

if (typeof module !== "undefined") {
  module.exports = { amortizing, interestOnly };
}
