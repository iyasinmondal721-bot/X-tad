import React, { useState, useEffect } from "react";
import { LayoutDashboard, BookOpen, Calculator, History, Settings, Trash2, Menu, X, TrendingUp, TrendingDown, Wallet, Plus, Download, ChevronDown, ChevronUp, AlertCircle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Toaster, toast } from "sonner";
import { formatCurrency, cn } from "./lib/utils";
import { Trade, Withdrawal, Settings as AppSettings, TraderScoreBreakdown } from "./types";
import { calculateTraderScore } from "./lib/scoring";
import { format, parseISO, isWithinInterval, startOfDay, endOfDay } from "date-fns";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

// --- Components ---

const SidebarItem = ({ icon: Icon, label, active, onClick }: { icon: any, label: string, active: boolean, onClick: () => void }) => (
  <button
    onClick={onClick}
    className={cn(
      "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200",
      active ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "text-zinc-400 hover:text-zinc-100 hover:bg-white/5"
    )}
  >
    <Icon size={20} />
    <span className="font-medium">{label}</span>
  </button>
);

const Modal = ({ isOpen, onClose, title, children }: { isOpen: boolean, onClose: () => void, title: string, children: React.ReactNode }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="glass w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-6 border-b border-white/10">
          <h3 className="text-xl font-display font-semibold">{title}</h3>
          <button onClick={onClose} className="text-zinc-400 hover:text-white transition-colors">
            <X size={24} />
          </button>
        </div>
        <div className="p-6 max-h-[80vh] overflow-y-auto no-scrollbar">
          {children}
        </div>
      </motion.div>
    </div>
  );
};

const StatCard = ({ label, value, icon: Icon, trend, color }: { label: string, value: string, icon: any, trend?: string, color?: string }) => (
  <div className="glass p-6 rounded-2xl flex flex-col gap-4">
    <div className="flex items-center justify-between">
      <div className={cn("p-2 rounded-lg", color || "bg-zinc-800")}>
        <Icon size={20} className="text-white" />
      </div>
      {trend && <span className={cn("text-xs font-medium", trend.startsWith("+") ? "text-emerald-400" : "text-red-400")}>{trend}</span>}
    </div>
    <div>
      <p className="text-zinc-400 text-sm font-medium">{label}</p>
      <h4 className="text-2xl font-display font-bold mt-1">{value}</h4>
    </div>
  </div>
);

const HistoryRow: React.FC<{ trade: Trade }> = ({ trade }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  return (
    <>
      <tr 
        onClick={() => setIsExpanded(!isExpanded)}
        className="hover:bg-white/5 transition-colors group cursor-pointer"
      >
        <td className="px-6 py-4 text-sm font-medium">{format(parseISO(trade.date), "MMM dd, yyyy")}</td>
        <td className="px-6 py-4">
          <span className="px-2 py-1 rounded-md bg-indigo-500/10 text-indigo-400 text-[10px] font-bold uppercase">Trade</span>
        </td>
        <td className="px-6 py-4 text-sm font-bold">{trade.asset}</td>
        <td className={cn("px-6 py-4 text-sm font-bold", trade.profit_loss >= 0 ? "text-emerald-400" : "text-red-400")}>
          {trade.profit_loss >= 0 ? "+" : ""}{formatCurrency(trade.profit_loss)}
        </td>
        <td className="px-6 py-4">
          <span className={cn(
            "px-2 py-1 rounded-md text-[10px] font-bold uppercase",
            trade.rules_followed ? "bg-emerald-500/10 text-emerald-400" : "bg-red-500/10 text-red-400"
          )}>
            {trade.rules_followed ? "OK" : "Broken"}
          </span>
        </td>
        <td className="px-6 py-4 text-right">
          {isExpanded ? <ChevronUp size={16} className="text-white" /> : <ChevronDown size={16} className="text-zinc-500 group-hover:text-white transition-colors" />}
        </td>
      </tr>
      <AnimatePresence>
        {isExpanded && (
          <motion.tr 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="bg-white/[0.02]"
          >
            <td colSpan={6} className="px-6 py-0 overflow-hidden">
              <div className="py-6 space-y-6 text-sm border-t border-white/5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-2">
                    <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">What went well</p>
                    <div className="p-4 rounded-xl bg-emerald-500/5 border border-emerald-500/10 text-zinc-300 leading-relaxed">
                      {trade.notes_well || "No notes provided."}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Mistakes made</p>
                    <div className="p-4 rounded-xl bg-red-500/5 border border-red-500/10 text-zinc-300 leading-relaxed">
                      {trade.notes_mistakes || "No notes provided."}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-6 pt-2">
                  <div className="flex flex-col">
                    <span className="text-[10px] text-zinc-500 uppercase font-bold">Entry Price</span>
                    <span className="text-zinc-100 font-mono">{trade.entry_price}</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[10px] text-zinc-500 uppercase font-bold">Exit Price</span>
                    <span className="text-zinc-100 font-mono">{trade.exit_price}</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[10px] text-zinc-500 uppercase font-bold">Execution Date</span>
                    <span className="text-zinc-100 font-mono">{format(parseISO(trade.date), "PPP")}</span>
                  </div>
                </div>
              </div>
            </td>
          </motion.tr>
        )}
      </AnimatePresence>
    </>
  );
};

const PipCalculator = () => {
  const [assetType, setAssetType] = useState("forex");
  const [lotSize, setLotSize] = useState<string | number>(0.1);
  const [entryPrice, setEntryPrice] = useState<string | number>("");
  const [stopLoss, setStopLoss] = useState<string | number>("");
  const [target, setTarget] = useState<string | number>("");

  const calculateResult = () => {
    const numEntry = parseFloat(entryPrice.toString()) || 0;
    const numStop = parseFloat(stopLoss.toString()) || 0;
    const numTarget = parseFloat(target.toString()) || 0;
    const numLot = parseFloat(lotSize.toString()) || 0;

    if (!numEntry) return { profit: 0, loss: 0, rr: 0, pips: 0, targetPips: 0 };

    let multiplier = 10000; // Default Forex (4 decimals)
    let pipVal = 10; // Default $10 per lot

    if (assetType === "jpy") {
      multiplier = 100;
      pipVal = 7;
    } else if (assetType === "gold") {
      multiplier = 10; // 0.10 = 1 pip/point
      pipVal = 10; // $10 per point for 1 lot
    } else if (assetType === "crypto") {
      multiplier = 1;
      pipVal = 1; // $1 per $1 move for 1 unit
    }

    const pipsLoss = numEntry > 0 && numStop > 0 ? Math.abs(numEntry - numStop) * multiplier : 0;
    const pipsProfit = numEntry > 0 && numTarget > 0 ? Math.abs(numTarget - numEntry) * multiplier : 0;

    let profitVal = 0;
    let lossVal = 0;

    if (assetType === "forex") {
      profitVal = Math.abs(numTarget - numEntry) * numLot * 100000;
      lossVal = Math.abs(numEntry - numStop) * numLot * 100000;
    } else if (assetType === "jpy") {
      profitVal = Math.abs(numTarget - numEntry) * numLot * 1000; 
      lossVal = Math.abs(numEntry - numStop) * numLot * 1000;
    } else if (assetType === "gold") {
      profitVal = Math.abs(numTarget - numEntry) * numLot * 100;
      lossVal = Math.abs(numEntry - numStop) * numLot * 100;
    } else if (assetType === "crypto") {
      profitVal = Math.abs(numTarget - numEntry) * numLot;
      lossVal = Math.abs(numEntry - numStop) * numLot;
    }

    const rr = lossVal > 0 ? profitVal / lossVal : 0;

    return { 
      profit: profitVal, 
      loss: lossVal, 
      rr, 
      pips: pipsLoss,
      targetPips: pipsProfit
    };
  };

  const { profit, loss, rr, pips, targetPips } = calculateResult();

  return (
    <div className="glass p-8 rounded-3xl max-w-2xl mx-auto">
      <div className="flex items-center gap-3 mb-8">
        <div className="p-2 bg-emerald-500/20 rounded-lg">
          <Calculator className="text-emerald-400" size={24} />
        </div>
        <h2 className="text-2xl font-display font-bold">Advanced Trading Calculator</h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-6">
          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-400">Asset Class</label>
            <select 
              value={assetType}
              onChange={(e) => setAssetType(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-emerald-500/50 transition-all"
            >
              <option value="forex">Forex (EURUSD, GBPUSD)</option>
              <option value="jpy">Forex JPY (USDJPY, EURJPY)</option>
              <option value="gold">Gold (XAUUSD)</option>
              <option value="crypto">Crypto / Stocks (BTC, AAPL)</option>
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-400">Lot Size / Quantity</label>
            <input 
              type="number" 
              step="0.01" 
              value={lotSize}
              onChange={(e) => setLotSize(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-emerald-500/50 transition-all" 
              placeholder="0.10" 
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-400">Entry Price</label>
            <input 
              type="number" 
              step="any"
              value={entryPrice}
              onChange={(e) => setEntryPrice(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-emerald-500/50 transition-all" 
              placeholder="1.0850" 
            />
          </div>
        </div>

        <div className="space-y-6">
          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-400">Stop Loss Price</label>
            <input 
              type="number" 
              step="any"
              value={stopLoss}
              onChange={(e) => setStopLoss(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-red-500/50 transition-all text-red-400" 
              placeholder="1.0800" 
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-400">Target (Take Profit) Price</label>
            <input 
              type="number" 
              step="any"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-emerald-500/50 transition-all text-emerald-400" 
              placeholder="1.1000" 
            />
          </div>

          <div className="p-4 rounded-2xl bg-white/5 border border-white/10 flex flex-col items-center justify-center min-h-[100px]">
            <p className="text-xs text-zinc-500 uppercase font-bold tracking-wider mb-1">Risk/Reward Ratio</p>
            <h4 className={cn(
              "text-3xl font-display font-black",
              rr >= 2 ? "text-emerald-400" : rr >= 1 ? "text-amber-400" : "text-red-400"
            )}>
              1 : {rr.toFixed(2)}
            </h4>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-8">
        <div className="p-6 rounded-2xl bg-red-500/10 border border-red-500/20 text-center">
          <p className="text-xs text-red-400 font-bold uppercase mb-1">Potential Loss</p>
          <h4 className="text-2xl font-display font-bold text-red-400">{formatCurrency(loss)}</h4>
          <p className="text-[10px] text-red-400/60 mt-1">{pips.toFixed(1)} Pips/Points</p>
        </div>
        <div className="p-6 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-center">
          <p className="text-xs text-emerald-400 font-bold uppercase mb-1">Potential Profit</p>
          <h4 className="text-2xl font-display font-bold text-emerald-400">{formatCurrency(profit)}</h4>
          <p className="text-[10px] text-emerald-400/60 mt-1">{targetPips.toFixed(1)} Pips/Points</p>
        </div>
      </div>
    </div>
  );
};

// --- Main App ---

export default function App() {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [settings, setSettings] = useState<AppSettings>({ initial_balance: "0" });
  
  // Modals
  const [isTradeModalOpen, setIsTradeModalOpen] = useState(false);
  const [isWithdrawalModalOpen, setIsWithdrawalModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [isScoreModalOpen, setIsScoreModalOpen] = useState(false);

  // History Filters
  const [startDate, setStartDate] = useState(format(new Date(), "yyyy-MM-01"));
  const [endDate, setEndDate] = useState(format(new Date(), "yyyy-MM-dd"));

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    const [tradesRes, withdrawalsRes, settingsRes] = await Promise.all([
      fetch("/api/trades"),
      fetch("/api/withdrawals"),
      fetch("/api/settings")
    ]);
    setTrades(await tradesRes.json());
    setWithdrawals(await withdrawalsRes.json());
    setSettings(await settingsRes.json());
  };

  const initialBalance = parseFloat(settings.initial_balance) || 0;
  const totalProfit = trades.reduce((sum, t) => sum + t.profit_loss, 0);
  const totalWithdrawals = withdrawals.reduce((sum, w) => sum + w.amount, 0);
  const currentBalance = initialBalance + totalProfit - totalWithdrawals;
  const winRate = trades.length > 0 ? (trades.filter(t => t.profit_loss > 0).length / trades.length) * 100 : 0;

  const traderScore = calculateTraderScore(trades, initialBalance, currentBalance);

  const handleReset = async () => {
    await fetch("/api/reset", { method: "POST" });
    setIsResetModalOpen(false);
    toast.success("All data has been reset successfully");
    fetchData();
  };

  const handleSaveSettings = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const initial_balance = formData.get("initial_balance");
    await fetch("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ initial_balance })
    });
    setIsSettingsModalOpen(false);
    toast.success(`Initial balance updated to ${formatCurrency(parseFloat(initial_balance as string))}`);
    fetchData();
  };

  const handleAddTrade = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    const data = {
      date: formData.get("date"),
      asset: formData.get("asset"),
      entry_price: parseFloat(formData.get("entry_price") as string),
      exit_price: parseFloat(formData.get("exit_price") as string),
      profit_loss: parseFloat(formData.get("profit_loss") as string),
      rules_followed: formData.get("rules_followed") === "on",
      notes_well: formData.get("notes_well"),
      notes_mistakes: formData.get("notes_mistakes"),
    };
    await fetch("/api/trades", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });
    setIsTradeModalOpen(false);
    toast.success(`Trade for ${data.asset} saved successfully`);
    form.reset();
    fetchData();
  };

  const handleAddWithdrawal = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    const data = {
      amount: parseFloat(formData.get("amount") as string),
      date: formData.get("date"),
      notes: formData.get("notes"),
    };
    await fetch("/api/withdrawals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });
    setIsWithdrawalModalOpen(false);
    toast.success(`Withdrawal of ${formatCurrency(data.amount)} recorded`);
    form.reset();
    fetchData();
  };

  const downloadCSV = () => {
    const filteredTrades = trades.filter(t => isWithinInterval(parseISO(t.date), { start: startOfDay(parseISO(startDate)), end: endOfDay(parseISO(endDate)) }));
    const filteredWithdrawals = withdrawals.filter(w => isWithinInterval(parseISO(w.date), { start: startOfDay(parseISO(startDate)), end: endOfDay(parseISO(endDate)) }));
    
    let csv = "Type,Date,Asset,Entry,Exit,Profit/Loss,Amount,Rules Followed,Notes\n";
    filteredTrades.forEach(t => {
      csv += `Trade,${t.date},${t.asset},${t.entry_price},${t.exit_price},${t.profit_loss},,${t.rules_followed ? 'Yes' : 'No'},"${t.notes_well} | ${t.notes_mistakes}"\n`;
    });
    filteredWithdrawals.forEach(w => {
      csv += `Withdrawal,${w.date},,,,,-${w.amount},,"${w.notes}"\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('hidden', '');
    a.setAttribute('href', url);
    a.setAttribute('download', `trademaster_history_${startDate}_to_${endDate}.csv`);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // Chart Data
  const chartData = [...trades].reverse().reduce((acc: any[], trade, idx) => {
    const prevBalance = idx === 0 ? initialBalance : acc[idx - 1].balance;
    acc.push({
      date: format(parseISO(trade.date), "MMM dd"),
      balance: prevBalance + trade.profit_loss
    });
    return acc;
  }, []);

  return (
    <div className="flex min-h-screen bg-zinc-950 text-zinc-100">
      <Toaster position="top-right" theme="dark" richColors />
      {/* Mobile Backdrop */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsSidebarOpen(false)}
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <aside className={cn(
        "fixed inset-y-0 left-0 z-50 w-64 glass border-r border-white/10 transition-transform duration-300 lg:translate-x-0",
        isSidebarOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="flex flex-col h-full p-6">
          <div className="flex items-center gap-3 mb-10">
            <div className="w-10 h-10 bg-emerald-500 rounded-xl flex items-center justify-center shadow-lg shadow-emerald-500/20">
              <TrendingUp className="text-white" size={24} />
            </div>
            <h1 className="text-2xl font-display font-bold tracking-tight">TradeMaster</h1>
          </div>

          <nav className="flex-1 space-y-2">
            <SidebarItem icon={LayoutDashboard} label="Dashboard" active={activeTab === "dashboard"} onClick={() => { setActiveTab("dashboard"); setIsSidebarOpen(false); }} />
            <SidebarItem icon={BookOpen} label="Trading Journal" active={activeTab === "journal"} onClick={() => { setActiveTab("journal"); setIsSidebarOpen(false); }} />
            <SidebarItem icon={Calculator} label="Pip Calculator" active={activeTab === "calculator"} onClick={() => { setActiveTab("calculator"); setIsSidebarOpen(false); }} />
            <SidebarItem icon={History} label="History & Activity" active={activeTab === "history"} onClick={() => { setActiveTab("history"); setIsSidebarOpen(false); }} />
          </nav>

          <div className="pt-6 border-t border-white/10 space-y-2">
            <SidebarItem icon={Settings} label="Set Initial Balance" active={false} onClick={() => { setIsSettingsModalOpen(true); setIsSidebarOpen(false); }} />
            <button
              onClick={() => { setIsResetModalOpen(true); setIsSidebarOpen(false); }}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-all duration-200"
            >
              <Trash2 size={20} />
              <span className="font-medium">Reset All Data</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className={cn(
        "flex-1 transition-all duration-300",
        isSidebarOpen ? "lg:ml-64" : "ml-0"
      )}>
        {/* Header */}
        <header className="sticky top-0 z-40 glass border-b border-white/10 px-6 py-4 flex items-center justify-between">
          <button 
            onClick={(e) => {
              e.stopPropagation();
              setIsSidebarOpen(!isSidebarOpen);
            }} 
            className="p-2 hover:bg-white/5 rounded-lg lg:hidden relative z-50"
          >
            <Menu size={24} />
          </button>
          
          <div className="flex items-center gap-4 ml-auto">
            <button 
              onClick={() => setIsScoreModalOpen(true)}
              className={cn(
                "flex items-center gap-2 px-4 py-2 rounded-full font-bold text-sm transition-all",
                traderScore.total >= 70 ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30" :
                traderScore.total >= 40 ? "bg-amber-500/20 text-amber-400 border border-amber-500/30" :
                "bg-red-500/20 text-red-400 border border-red-500/30"
              )}
            >
              Trader Score: {traderScore.total}
            </button>
            <button 
              onClick={() => setIsWithdrawalModalOpen(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-red-500/10 text-red-400 border border-red-500/20 font-bold text-sm hover:bg-red-500/20 transition-all relative z-50"
            >
              <Wallet size={18} />
              <span>Withdrawal</span>
            </button>
          </div>
        </header>

        <div className="p-6 lg:p-10 max-w-7xl mx-auto">
          <AnimatePresence mode="wait">
            {activeTab === "dashboard" && (
              <motion.div
                key="dashboard"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="space-y-8"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  <StatCard label="Current Balance" value={formatCurrency(currentBalance)} icon={Wallet} color="bg-emerald-500" />
                  <StatCard label="Initial Balance" value={formatCurrency(initialBalance)} icon={Settings} />
                  <StatCard label="Total Profit" value={formatCurrency(totalProfit)} icon={TrendingUp} trend={totalProfit >= 0 ? "+12%" : "-5%"} color={totalProfit >= 0 ? "bg-emerald-500" : "bg-red-500"} />
                  <StatCard label="Win Rate" value={`${winRate.toFixed(1)}%`} icon={TrendingUp} color="bg-indigo-500" />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  <div className="lg:col-span-2 glass p-8 rounded-3xl">
                    <div className="flex items-center justify-between mb-8">
                      <h3 className="text-xl font-display font-bold">Performance Overview</h3>
                      <div className="flex items-center gap-2 text-sm text-zinc-400">
                        <div className="w-3 h-3 rounded-full bg-emerald-500"></div>
                        <span>Equity Curve</span>
                      </div>
                    </div>
                    <div className="h-[300px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={chartData}>
                          <defs>
                            <linearGradient id="colorBalance" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                              <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
                          <XAxis dataKey="date" stroke="#ffffff40" fontSize={12} tickLine={false} axisLine={false} />
                          <YAxis stroke="#ffffff40" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(val) => `$${val}`} />
                          <Tooltip 
                            contentStyle={{ backgroundColor: '#18181b', border: '1px solid #ffffff10', borderRadius: '12px' }}
                            itemStyle={{ color: '#10b981' }}
                          />
                          <Area type="monotone" dataKey="balance" stroke="#10b981" strokeWidth={3} fillOpacity={1} fill="url(#colorBalance)" />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="glass p-8 rounded-3xl flex flex-col">
                    <h3 className="text-xl font-display font-bold mb-6">Recent Activity</h3>
                    <div className="flex-1 space-y-4">
                      {trades.slice(0, 5).map((trade) => (
                        <div key={trade.id} className="flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/5">
                          <div className="flex items-center gap-3">
                            <div className={cn("p-2 rounded-lg", trade.profit_loss >= 0 ? "bg-emerald-500/20 text-emerald-400" : "bg-red-500/20 text-red-400")}>
                              {trade.profit_loss >= 0 ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
                            </div>
                            <div>
                              <p className="font-bold text-sm">{trade.asset}</p>
                              <p className="text-xs text-zinc-500">{format(parseISO(trade.date), "MMM dd, yyyy")}</p>
                            </div>
                          </div>
                          <p className={cn("font-bold", trade.profit_loss >= 0 ? "text-emerald-400" : "text-red-400")}>
                            {trade.profit_loss >= 0 ? "+" : ""}{formatCurrency(trade.profit_loss)}
                          </p>
                        </div>
                      ))}
                      {trades.length === 0 && (
                        <div className="flex flex-col items-center justify-center h-full text-zinc-500 text-sm">
                          <BookOpen size={40} className="mb-2 opacity-20" />
                          <p>No trades recorded yet.</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === "journal" && (
              <motion.div
                key="journal"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                className="max-w-4xl mx-auto"
              >
                <div className="glass p-8 rounded-3xl">
                  <h2 className="text-2xl font-display font-bold mb-8">Add New Trade</h2>
                  <form onSubmit={handleAddTrade} className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-zinc-400">Date</label>
                      <input name="date" type="date" required className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-emerald-500/50 transition-all" defaultValue={format(new Date(), "yyyy-MM-dd")} />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-zinc-400">Asset (e.g. EURUSD, BTC)</label>
                      <input name="asset" type="text" required placeholder="EURUSD" className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-emerald-500/50 transition-all" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-zinc-400">Entry Price</label>
                      <input name="entry_price" type="number" step="any" required className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-emerald-500/50 transition-all" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-zinc-400">Exit Price</label>
                      <input name="exit_price" type="number" step="any" required className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-emerald-500/50 transition-all" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-zinc-400">Profit/Loss ($)</label>
                      <input name="profit_loss" type="number" step="any" required className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-emerald-500/50 transition-all" />
                    </div>
                    <div className="flex items-center gap-3 pt-8">
                      <input name="rules_followed" type="checkbox" id="rules" className="w-5 h-5 rounded bg-white/5 border-white/10 text-emerald-500 focus:ring-emerald-500/20" defaultChecked />
                      <label htmlFor="rules" className="text-sm font-medium text-zinc-300">Trading Rules Followed</label>
                    </div>
                    <div className="md:col-span-2 space-y-2">
                      <label className="text-sm font-medium text-zinc-400">What went well?</label>
                      <textarea name="notes_well" rows={3} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-emerald-500/50 transition-all resize-none"></textarea>
                    </div>
                    <div className="md:col-span-2 space-y-2">
                      <label className="text-sm font-medium text-zinc-400">Mistakes made?</label>
                      <textarea name="notes_mistakes" rows={3} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-emerald-500/50 transition-all resize-none"></textarea>
                    </div>
                    <div className="md:col-span-2 pt-4">
                      <button type="submit" className="w-full bg-emerald-500 hover:bg-emerald-400 text-white py-4 rounded-xl font-bold transition-all shadow-lg shadow-emerald-500/20">
                        Save Trade Entry
                      </button>
                    </div>
                  </form>
                </div>
              </motion.div>
            )}

            {activeTab === "calculator" && (
              <motion.div
                key="calculator"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="max-w-2xl mx-auto"
              >
                <PipCalculator />
              </motion.div>
            )}

            {activeTab === "history" && (
              <motion.div
                key="history"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="space-y-8"
              >
                <div className="flex flex-col md:flex-row items-center justify-between gap-6 glass p-6 rounded-2xl">
                  <div className="flex items-center gap-4">
                    <div className="space-y-1">
                      <p className="text-[10px] uppercase tracking-wider text-zinc-500 font-bold">Start Date</p>
                      <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm focus:outline-none" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-[10px] uppercase tracking-wider text-zinc-500 font-bold">End Date</p>
                      <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm focus:outline-none" />
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <button onClick={() => setIsWithdrawalModalOpen(true)} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 font-semibold text-sm transition-all">
                      <Wallet size={18} />
                      <span>Record Withdrawal</span>
                    </button>
                    <button onClick={downloadCSV} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-semibold text-sm transition-all shadow-lg shadow-emerald-500/20">
                      <Download size={18} />
                      <span>Download CSV</span>
                    </button>
                  </div>
                </div>

                {/* Range Summary Bar */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {[
                    { label: "Range Profit", value: trades.filter(t => isWithinInterval(parseISO(t.date), { start: startOfDay(parseISO(startDate)), end: endOfDay(parseISO(endDate)) })).reduce((sum, t) => sum + (t.profit_loss > 0 ? t.profit_loss : 0), 0), color: "text-emerald-400" },
                    { label: "Range Loss", value: trades.filter(t => isWithinInterval(parseISO(t.date), { start: startOfDay(parseISO(startDate)), end: endOfDay(parseISO(endDate)) })).reduce((sum, t) => sum + (t.profit_loss < 0 ? t.profit_loss : 0), 0), color: "text-red-400" },
                    { label: "Range Withdrawals", value: withdrawals.filter(w => isWithinInterval(parseISO(w.date), { start: startOfDay(parseISO(startDate)), end: endOfDay(parseISO(endDate)) })).reduce((sum, w) => sum + w.amount, 0), color: "text-zinc-400" },
                    { label: "Period Score", value: calculateTraderScore(trades.filter(t => isWithinInterval(parseISO(t.date), { start: startOfDay(parseISO(startDate)), end: endOfDay(parseISO(endDate)) })), initialBalance, currentBalance).total, color: "text-indigo-400", isScore: true },
                  ].map((item, i) => (
                    <div key={i} className="glass p-4 rounded-xl text-center">
                      <p className="text-[10px] uppercase tracking-widest text-zinc-500 font-bold mb-1">{item.label}</p>
                      <p className={cn("text-lg font-display font-bold", item.color)}>
                        {item.isScore ? item.value : formatCurrency(item.value)}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="glass overflow-hidden rounded-3xl">
                  <div className="overflow-x-auto no-scrollbar">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-white/10 bg-white/5">
                          <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-zinc-500">Date</th>
                          <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-zinc-500">Type</th>
                          <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-zinc-500">Asset</th>
                          <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-zinc-500">Profit/Loss</th>
                          <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-zinc-500">Rules</th>
                          <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-zinc-500"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {trades
                          .filter(t => isWithinInterval(parseISO(t.date), { start: startOfDay(parseISO(startDate)), end: endOfDay(parseISO(endDate)) }))
                          .map((trade) => (
                          <HistoryRow key={trade.id} trade={trade} />
                        ))}
                        {withdrawals
                          .filter(w => isWithinInterval(parseISO(w.date), { start: startOfDay(parseISO(startDate)), end: endOfDay(parseISO(endDate)) }))
                          .map((w) => (
                          <tr key={w.id} className="hover:bg-white/5 transition-colors bg-red-500/5">
                            <td className="px-6 py-4 text-sm font-medium">{format(parseISO(w.date), "MMM dd, yyyy")}</td>
                            <td className="px-6 py-4">
                              <span className="px-2 py-1 rounded-md bg-red-500/10 text-red-400 text-[10px] font-bold uppercase">Withdrawal</span>
                            </td>
                            <td className="px-6 py-4 text-sm font-bold text-zinc-500">-</td>
                            <td className="px-6 py-4 text-sm font-bold text-red-400">-{formatCurrency(w.amount)}</td>
                            <td className="px-6 py-4 text-sm text-zinc-500 italic">"{w.notes}"</td>
                            <td className="px-6 py-4 text-right"></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* Modals */}
      <Modal isOpen={isSettingsModalOpen} onClose={() => setIsSettingsModalOpen(false)} title="Account Settings">
        <form onSubmit={handleSaveSettings} className="space-y-6">
          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-400">Initial Trading Balance ($)</label>
            <input name="initial_balance" type="number" step="any" required className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-emerald-500/50 transition-all" defaultValue={settings.initial_balance} />
          </div>
          <button type="submit" className="w-full bg-emerald-500 hover:bg-emerald-400 text-white py-3 rounded-xl font-bold transition-all">
            Update Balance
          </button>
        </form>
      </Modal>

      <Modal isOpen={isResetModalOpen} onClose={() => setIsResetModalOpen(false)} title="Reset All Data">
        <div className="space-y-6">
          <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 flex items-start gap-3">
            <AlertCircle className="text-red-400 shrink-0" size={20} />
            <p className="text-sm text-red-400">This action is permanent. All trading history, withdrawals, and settings will be wiped clean.</p>
          </div>
          <div className="flex gap-4">
            <button onClick={() => setIsResetModalOpen(false)} className="flex-1 bg-zinc-800 hover:bg-zinc-700 text-white py-3 rounded-xl font-bold transition-all">
              Cancel
            </button>
            <button onClick={handleReset} className="flex-1 bg-red-500 hover:bg-red-400 text-white py-3 rounded-xl font-bold transition-all">
              Confirm Reset
            </button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={isWithdrawalModalOpen} onClose={() => setIsWithdrawalModalOpen(false)} title="Record Withdrawal">
        <form onSubmit={handleAddWithdrawal} className="space-y-6">
          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-400">Amount ($)</label>
            <input name="amount" type="number" step="any" required className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none" />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-400">Date</label>
            <input name="date" type="date" required className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none" defaultValue={format(new Date(), "yyyy-MM-dd")} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-400">Notes</label>
            <textarea name="notes" rows={2} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none resize-none"></textarea>
          </div>
          <button type="submit" className="w-full bg-red-500 hover:bg-red-400 text-white py-3 rounded-xl font-bold transition-all">
            Save Withdrawal
          </button>
        </form>
      </Modal>

      <Modal isOpen={isScoreModalOpen} onClose={() => setIsScoreModalOpen(false)} title="Trader Score Breakdown">
        <div className="space-y-8">
          <div className="text-center">
            <h2 className={cn(
              "text-6xl font-display font-black mb-2",
              traderScore.total >= 70 ? "text-emerald-400" : traderScore.total >= 40 ? "text-amber-400" : "text-red-400"
            )}>
              {traderScore.total}
            </h2>
            <p className="text-zinc-400 font-medium uppercase tracking-widest text-xs">Overall Discipline Rating</p>
          </div>

          <div className="space-y-6">
            {[
              { label: "Discipline (Rule Adherence)", value: traderScore.winRatio, max: 30 },
              { label: "Risk Management (Max 3% Risk)", value: traderScore.discipline, max: 30 },
              { label: "Consistency (Daily Limits)", value: traderScore.overTrading, max: 20 },
              { label: "Quality (Profit Factor)", value: traderScore.profitFactor, max: 20 },
            ].map((factor) => (
              <div key={factor.label} className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-zinc-400 font-medium">{factor.label}</span>
                  <span className="text-zinc-100 font-bold">{factor.value} / {factor.max}</span>
                </div>
                <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${(factor.value / factor.max) * 100}%` }}
                    className={cn(
                      "h-full rounded-full",
                      factor.value / factor.max >= 0.7 ? "bg-emerald-500" : factor.value / factor.max >= 0.4 ? "bg-amber-500" : "bg-red-500"
                    )}
                  />
                </div>
              </div>
            ))}
          </div>

          {traderScore.violations.length > 0 && (
            <div className="space-y-3">
              <p className="text-xs font-bold text-red-400 uppercase tracking-wider">Critical Violations</p>
              {traderScore.violations.map((v, i) => (
                <div key={i} className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-400 flex items-start gap-2">
                  <AlertCircle size={14} className="shrink-0 mt-0.5" />
                  <span>{v}</span>
                </div>
              ))}
              {traderScore.isLocked && (
                <p className="text-[10px] text-zinc-500 italic text-center">Score is locked until balance recovers to initial capital.</p>
              )}
            </div>
          )}

          <div className="p-6 rounded-2xl bg-white/5 border border-white/10">
            <p className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-3">Improvement Roadmap (Professional Rules)</p>
            <ul className="space-y-3 text-sm text-zinc-300">
              <li className="flex gap-2">
                <span className="text-emerald-400 font-bold">•</span> 
                <span><strong>Risk Rule:</strong> Never risk more than 1-3% of your total capital on a single trade.</span>
              </li>
              <li className="flex gap-2">
                <span className="text-emerald-400 font-bold">•</span> 
                <span><strong>Daily Limit:</strong> Stop trading for the day after 3 trades OR 2 consecutive losses.</span>
              </li>
              <li className="flex gap-2">
                <span className="text-emerald-400 font-bold">•</span> 
                <span><strong>Discipline:</strong> Always wait for your setup. If it's not in your plan, don't click.</span>
              </li>
              <li className="flex gap-2">
                <span className="text-emerald-400 font-bold">•</span> 
                <span><strong>Emotional Control:</strong> Never "revenge trade" to win back a loss. The market doesn't care about your feelings.</span>
              </li>
              {traderScore.total >= 80 && <li className="flex gap-2 text-emerald-400 font-bold"><span>•</span> You are trading like a professional. Keep this consistency!</li>}
            </ul>
          </div>

          <button onClick={() => setIsScoreModalOpen(false)} className="w-full bg-zinc-800 hover:bg-zinc-700 text-white py-3 rounded-xl font-bold transition-all">
            Got it
          </button>
        </div>
      </Modal>
    </div>
  );
}
