import { Trade, TraderScoreBreakdown } from "../types";
import { startOfDay, parseISO } from "date-fns";

export function calculateTraderScore(
  trades: Trade[],
  initialBalance: number,
  currentBalance: number
): TraderScoreBreakdown {
  if (trades.length === 0 || initialBalance <= 0) {
    return {
      total: 100,
      winRatio: 25,
      discipline: 25,
      overTrading: 25,
      profitFactor: 25,
      violations: [],
      isLocked: false,
    };
  }

  let disciplineScore = 30; // Max 30
  let riskScore = 30;       // Max 30
  let consistencyScore = 20; // Max 20
  let qualityScore = 20;     // Max 20
  const violations: string[] = [];

  // 1. Discipline (30 pts) - Rule adherence
  const totalTrades = trades.length;
  const brokenRulesCount = trades.filter((t) => t.rules_followed === 0).length;
  const disciplinePenalty = (brokenRulesCount / totalTrades) * 30;
  disciplineScore = Math.max(0, 30 - disciplinePenalty);

  // 2. Risk Management (30 pts) - Drawdown and Single Trade Risk
  // Professional rule: Never risk more than 3% per trade.
  // We'll penalize if any loss > 3% of initial balance.
  const riskyTrades = trades.filter(t => t.profit_loss < 0 && Math.abs(t.profit_loss) > initialBalance * 0.03).length;
  const riskPenalty = (riskyTrades / totalTrades) * 30;
  riskScore = Math.max(0, 30 - riskPenalty);

  // 3. Consistency (20 pts) - Over-trading
  const tradesByDay: Record<string, Trade[]> = {};
  trades.forEach((t) => {
    const day = startOfDay(parseISO(t.date)).toISOString();
    if (!tradesByDay[day]) tradesByDay[day] = [];
    tradesByDay[day].push(t);
  });

  let overTradingDays = 0;
  Object.values(tradesByDay).forEach((dayTrades) => {
    if (dayTrades.length > 3) overTradingDays++;
  });
  const consistencyPenalty = (overTradingDays / Object.keys(tradesByDay).length) * 20;
  consistencyScore = Math.max(0, 20 - consistencyPenalty);

  // 4. Quality (20 pts) - Profit Factor
  const grossProfit = trades.filter(t => t.profit_loss > 0).reduce((sum, t) => sum + t.profit_loss, 0);
  const grossLoss = Math.abs(trades.filter(t => t.profit_loss < 0).reduce((sum, t) => sum + t.profit_loss, 0));
  
  const profitFactor = grossLoss === 0 ? 3 : grossProfit / grossLoss;
  // Score based on Profit Factor: 1.0 = 10pts, 2.0+ = 20pts
  qualityScore = Math.min(20, Math.max(0, (profitFactor / 2) * 20));

  // Critical Violations
  // Single trade loss > 5% of initial capital (Professional threshold)
  const hasBigSingleLoss = trades.some((t) => t.profit_loss < 0 && Math.abs(t.profit_loss) > initialBalance * 0.05);
  if (hasBigSingleLoss) {
    violations.push("Critical Violation: Single trade loss exceeded 5% of capital. This is gambling, not trading.");
  }

  // Daily total loss > 10% of initial capital
  let hasBigDailyLoss = false;
  Object.values(tradesByDay).forEach((dayTrades) => {
    const dailyPL = dayTrades.reduce((sum, t) => sum + t.profit_loss, 0);
    if (dailyPL < 0 && Math.abs(dailyPL) > initialBalance * 0.1) {
      hasBigDailyLoss = true;
    }
  });
  if (hasBigDailyLoss) {
    violations.push("Critical Violation: Daily loss exceeded 10% of capital. Stop loss for the day was ignored.");
  }

  const isLocked = currentBalance < initialBalance && (hasBigSingleLoss || hasBigDailyLoss);
  
  let totalScore = disciplineScore + riskScore + consistencyScore + qualityScore;
  
  if (hasBigSingleLoss || hasBigDailyLoss) {
    totalScore = Math.min(totalScore, 30); // Cap at 30 if critical rules are broken
  }

  return {
    total: Math.round(totalScore),
    winRatio: Math.round(disciplineScore), // Reusing these fields for the UI bars
    discipline: Math.round(riskScore),
    overTrading: Math.round(consistencyScore),
    profitFactor: Math.round(qualityScore),
    violations,
    isLocked,
  };
}
