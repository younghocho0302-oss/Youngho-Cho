// 계산 로직: eval 없이 사칙연산 우선순위(×÷ 먼저, +− 나중)를 지켜 계산합니다.
// tokens 예: [12, "+", 3, "*", 2]  →  18

function evaluate(tokens) {
  if (tokens.length === 0) return 0;

  // 1단계: × ÷ 먼저 처리
  const stack = [tokens[0]];
  for (let i = 1; i < tokens.length; i += 2) {
    const op = tokens[i];
    const num = tokens[i + 1];
    if (op === "*") {
      stack.push(stack.pop() * num);
    } else if (op === "/") {
      if (num === 0) throw new Error("0으로 나눌 수 없습니다");
      stack.push(stack.pop() / num);
    } else {
      stack.push(op, num);
    }
  }

  // 2단계: + − 처리
  let result = stack[0];
  for (let i = 1; i < stack.length; i += 2) {
    result = stack[i] === "+" ? result + stack[i + 1] : result - stack[i + 1];
  }
  return round(result);
}

// 0.1 + 0.2 = 0.30000000000000004 같은 부동소수점 오차를 정리
function round(n) {
  return parseFloat(n.toPrecision(12));
}

if (typeof module !== "undefined") {
  module.exports = { evaluate, round };
}
