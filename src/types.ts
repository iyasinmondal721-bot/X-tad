export interface Trade {
  id: number;
  date: string;
  asset: string;
  entry_price: number;
  exit_price: number;
  profit_loss: number;
  rules_followed: number;
  notes_well: string;
  notes_mistakes: string;
  created_at: string;
}

export interface Withdrawal {
  id: number;
  amount: number;
  date: string;
  notes: string;
  created_at: string;
}

export interface Settings {
  initial_balance: string;
}

export interface TraderScoreBreakdown {
  total: number;
  winRatio: number;
  discipline: number;
  overTrading: number;
  profitFactor: number;
  violations: string[];
  isLocked: boolean;
}
