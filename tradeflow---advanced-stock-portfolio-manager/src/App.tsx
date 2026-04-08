import { useState, useEffect } from 'react';
import { 
  LayoutDashboard, 
  TrendingUp, 
  Briefcase, 
  PieChart as PieChartIcon, 
  LogOut, 
  Search, 
  ArrowUpRight, 
  ArrowDownRight,
  Wallet,
  Sparkles,
  ChevronRight,
  History,
  Star,
  StarOff,
  Eye,
  Target,
  Plus,
  Trash2,
  Settings,
  Palette
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  Legend
} from 'recharts';
import { useAuth } from './AuthContext';
import { portfolioService, watchlistService, transactionService, userService, goalService } from './services/firestoreService';
import { geminiService } from './services/geminiService';
import { Stock, Holding, WatchlistItem, Transaction, InvestmentGoal, UserProfile } from './types';
import { cn, formatCurrency, formatNumber } from './lib/utils';

// Mock Stock Data
const MOCK_STOCKS: Stock[] = [
  { symbol: 'AAPL', name: 'Apple Inc.', price: 182.63, change: 1.24, changePercent: 0.68 },
  { symbol: 'MSFT', name: 'Microsoft Corp.', price: 415.10, change: -2.35, changePercent: -0.56 },
  { symbol: 'GOOGL', name: 'Alphabet Inc.', price: 147.60, change: 0.85, changePercent: 0.58 },
  { symbol: 'AMZN', name: 'Amazon.com Inc.', price: 174.42, change: 1.12, changePercent: 0.65 },
  { symbol: 'TSLA', name: 'Tesla Inc.', price: 193.57, change: -4.20, changePercent: -2.12 },
  { symbol: 'NVDA', name: 'NVIDIA Corp.', price: 726.13, change: 15.42, changePercent: 2.17 },
  { symbol: 'META', name: 'Meta Platforms', price: 484.03, change: 3.15, changePercent: 0.65 },
];

const COLORS = ['#000000', '#2563EB', '#7C3AED', '#DB2777', '#EA580C', '#0891B2'];

const PRESET_THEMES = [
  {
    name: 'Classic Noir',
    colors: {
      primary: '#000000',
      secondary: '#2563EB',
      background: '#E4E3E0',
      surface: '#FFFFFF',
      text: '#141414',
    }
  },
  {
    name: 'Midnight Blue',
    colors: {
      primary: '#3B82F6',
      secondary: '#10B981',
      background: '#0F172A',
      surface: '#1E293B',
      text: '#F8FAFC',
    }
  },
  {
    name: 'Forest Green',
    colors: {
      primary: '#059669',
      secondary: '#F59E0B',
      background: '#ECFDF5',
      surface: '#FFFFFF',
      text: '#064E3B',
    }
  },
  {
    name: 'Royal Purple',
    colors: {
      primary: '#7C3AED',
      secondary: '#EC4899',
      background: '#F5F3FF',
      surface: '#FFFFFF',
      text: '#2E1065',
    }
  },
  {
    name: 'Sunset Orange',
    colors: {
      primary: '#EA580C',
      secondary: '#0891B2',
      background: '#FFF7ED',
      surface: '#FFFFFF',
      text: '#431407',
    }
  }
];

export default function App() {
  const { user, profile, loading, signIn, logout } = useAuth();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [goals, setGoals] = useState<InvestmentGoal[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStock, setSelectedStock] = useState<Stock | null>(null);
  const [tradeQuantity, setTradeQuantity] = useState(1);
  const [aiInsights, setAiInsights] = useState<string | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [tourStep, setTourStep] = useState<number | null>(null);
  const [isDepositModalOpen, setIsDepositModalOpen] = useState(false);
  const [depositAmount, setDepositAmount] = useState(1000);
  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);
  const [newGoal, setNewGoal] = useState({ title: '', targetAmount: 5000, deadline: '' });
  const [customTheme, setCustomTheme] = useState<UserProfile['theme'] | null>(null);

  useEffect(() => {
    const theme = profile?.theme || PRESET_THEMES[0];
    const root = document.documentElement;
    root.style.setProperty('--theme-primary', theme.colors.primary);
    root.style.setProperty('--theme-secondary', theme.colors.secondary);
    root.style.setProperty('--theme-background', theme.colors.background);
    root.style.setProperty('--theme-surface', theme.colors.surface);
    root.style.setProperty('--theme-text', theme.colors.text);
  }, [profile?.theme]);

  useEffect(() => {
    if (user) {
      const unsubscribePortfolio = portfolioService.subscribeToPortfolio(user.uid, (data) => {
        setHoldings(data);
      });
      const unsubscribeWatchlist = watchlistService.subscribeToWatchlist(user.uid, (data) => {
        setWatchlist(data);
      });
      const unsubscribeTransactions = transactionService.subscribeToTransactions(user.uid, (data) => {
        setTransactions(data);
      });
      const unsubscribeGoals = goalService.subscribeToGoals(user.uid, (data) => {
        setGoals(data);
      });
      return () => {
        unsubscribePortfolio();
        unsubscribeWatchlist();
        unsubscribeTransactions();
        unsubscribeGoals();
      };
    }
  }, [user]);

  useEffect(() => {
    if (user && profile && profile.hasCompletedTour === undefined && !loading) {
      setTourStep(0);
    }
  }, [user, profile, loading]);

  const handleTrade = async (type: 'BUY' | 'SELL') => {
    if (!user || !selectedStock) return;
    try {
      await portfolioService.executeTrade(user.uid, selectedStock, tradeQuantity, type);
      setSelectedStock(null);
      setTradeQuantity(1);
    } catch (error) {
      console.error("Trade failed:", error);
    }
  };

  const handleDeposit = async () => {
    if (!user) return;
    try {
      await userService.depositFunds(user.uid, depositAmount);
      setIsDepositModalOpen(false);
    } catch (error) {
      console.error("Deposit failed:", error);
    }
  };

  const handleAddGoal = async () => {
    if (!user) return;
    try {
      await goalService.addGoal(user.uid, {
        title: newGoal.title,
        targetAmount: newGoal.targetAmount,
        currentAmount: 0,
        deadline: newGoal.deadline || undefined
      });
      setIsGoalModalOpen(false);
      setNewGoal({ title: '', targetAmount: 5000, deadline: '' });
    } catch (error) {
      console.error("Add goal failed:", error);
    }
  };

  const handleUpdateTheme = async (theme: UserProfile['theme']) => {
    if (!user) return;
    try {
      await userService.updateTheme(user.uid, theme);
    } catch (error) {
      console.error("Update theme failed:", error);
    }
  };

  const handleDeleteGoal = async (goalId: string) => {
    if (!user) return;
    try {
      await goalService.deleteGoal(user.uid, goalId);
    } catch (error) {
      console.error("Delete goal failed:", error);
    }
  };

  const toggleWatchlist = async (stock: Stock) => {
    if (!user) return;
    const isWatched = watchlist.some(item => item.symbol === stock.symbol);
    if (isWatched) {
      await watchlistService.removeFromWatchlist(user.uid, stock.symbol);
    } else {
      await watchlistService.addToWatchlist(user.uid, stock);
    }
  };

  const generateAiInsights = async () => {
    if (!holdings.length) return;
    setIsAiLoading(true);
    const insights = await geminiService.getMarketAnalysis(holdings, MOCK_STOCKS);
    setAiInsights(insights);
    setIsAiLoading(false);
  };

  const completeTour = async () => {
    if (user) {
      await userService.completeTour(user.uid);
      setTourStep(null);
    }
  };

  const tourSteps = [
    {
      title: "Welcome to TradeFlow",
      content: "Your professional gateway to stock market simulation. Let's take a quick tour of your new command center.",
      target: "dashboard",
      action: () => setActiveTab('dashboard')
    },
    {
      title: "Market Explorer",
      content: "Browse real-time market data, search for specific companies, and monitor price fluctuations.",
      target: "stocks",
      action: () => setActiveTab('stocks')
    },
    {
      title: "Execute Trades",
      content: "Ready to invest? Click 'Trade' on any stock to open the transaction terminal. You can buy or sell shares instantly.",
      target: "stocks",
      action: () => setActiveTab('stocks')
    },
    {
      title: "Portfolio Management",
      content: "Track your active holdings, average buy price, and real-time profit/loss performance here.",
      target: "portfolio",
      action: () => setActiveTab('portfolio')
    },
    {
      title: "Watchlist & History",
      content: "Save stocks for later with the Watchlist, and review every past order in your Transaction History.",
      target: "history",
      action: () => setActiveTab('history')
    },
    {
      title: "AI Insights",
      content: "Use our built-in AI to analyze your portfolio and get personalized market advice.",
      target: "dashboard",
      action: () => setActiveTab('dashboard')
    }
  ];

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#E4E3E0]">
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          className="w-8 h-8 border-2 border-black border-t-transparent rounded-full"
        />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#E4E3E0] flex flex-col items-center justify-center p-4">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full bg-white border border-black p-12 text-center"
        >
          <div className="flex justify-center mb-8">
            <div className="w-16 h-16 bg-black flex items-center justify-center">
              <TrendingUp className="text-white w-8 h-8" />
            </div>
          </div>
          <h1 className="text-4xl font-serif italic mb-4">TradeFlow</h1>
          <p className="text-gray-500 font-mono text-sm mb-8 uppercase tracking-widest">
            Professional Portfolio Management
          </p>
          <button
            onClick={signIn}
            className="w-full bg-black text-white py-4 font-mono text-sm uppercase tracking-widest hover:bg-gray-800 transition-colors flex items-center justify-center gap-3"
          >
            Connect with Google
            <ChevronRight size={16} />
          </button>
        </motion.div>
      </div>
    );
  }

  const totalPortfolioValue = holdings.reduce((acc, h) => {
    const stock = MOCK_STOCKS.find(s => s.symbol === h.symbol);
    return acc + (h.quantity * (stock?.price || h.averagePrice));
  }, 0);

  const totalInvestment = holdings.reduce((acc, h) => acc + (h.quantity * h.averagePrice), 0);
  const totalProfitLoss = totalPortfolioValue - totalInvestment;
  const profitPercent = totalInvestment > 0 ? (totalProfitLoss / totalInvestment) * 100 : 0;

  const filteredStocks = MOCK_STOCKS.filter(s => 
    s.symbol.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-[#E4E3E0] text-[#141414] font-sans flex">
      {/* Sidebar */}
      <aside className="w-64 border-r border-black flex flex-col bg-white">
        <div className="p-8 border-bottom border-black">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-8 h-8 bg-black flex items-center justify-center">
              <TrendingUp className="text-white w-5 h-5" />
            </div>
            <span className="text-xl font-serif italic">TradeFlow</span>
          </div>
          <p className="text-[10px] font-mono opacity-50 uppercase tracking-tighter">v1.0.4 Stable</p>
        </div>

        <nav className="flex-1 p-4 space-y-2">
          {[
            { id: 'dashboard', icon: LayoutDashboard, label: 'Dashboard' },
            { id: 'stocks', icon: TrendingUp, label: 'Market' },
            { id: 'portfolio', icon: Briefcase, label: 'Portfolio' },
            { id: 'watchlist', icon: Eye, label: 'Watchlist' },
            { id: 'history', icon: History, label: 'History' },
            { id: 'goals', icon: Target, label: 'Goals' },
            { id: 'analytics', icon: PieChartIcon, label: 'Analytics' },
            { id: 'settings', icon: Settings, label: 'Settings' },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={cn(
                "w-full flex items-center gap-3 px-4 py-3 font-mono text-xs uppercase tracking-widest transition-all",
                activeTab === item.id ? "bg-black text-white" : "hover:bg-gray-100"
              )}
            >
              <item.icon size={16} />
              {item.label}
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-black">
          <div className="flex items-center gap-3 px-4 py-3 mb-4">
            <div className="w-8 h-8 rounded-full bg-gray-200 overflow-hidden">
              <img src={user.photoURL || `https://picsum.photos/seed/${user.uid}/100/100`} alt="Profile" referrerPolicy="no-referrer" />
            </div>
            <div className="flex-1 overflow-hidden">
              <p className="text-xs font-bold truncate">{profile?.displayName}</p>
              <p className="text-[10px] font-mono text-gray-500 truncate">{user.email}</p>
            </div>
          </div>
          <button
            onClick={logout}
            className="w-full flex items-center gap-3 px-4 py-3 font-mono text-xs uppercase tracking-widest text-red-600 hover:bg-red-50 transition-all"
          >
            <LogOut size={16} />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="h-20 border-b border-black bg-white flex items-center justify-between px-8">
          <div className="flex items-center gap-8">
            <div className="flex flex-col">
              <span className="text-[10px] font-mono opacity-50 uppercase tracking-widest">Available Balance</span>
              <div className="flex items-center gap-3">
                <span className="text-xl font-mono font-bold">{formatCurrency(profile?.balance || 0)}</span>
                <button 
                  onClick={() => setIsDepositModalOpen(true)}
                  className="p-1 border border-black hover:bg-black hover:text-white transition-all"
                  title="Deposit Funds"
                >
                  <Plus size={12} />
                </button>
              </div>
            </div>
            <div className="w-px h-8 bg-black opacity-10" />
            <div className="flex flex-col">
              <span className="text-[10px] font-mono opacity-50 uppercase tracking-widest">Portfolio Value</span>
              <span className="text-xl font-mono font-bold">{formatCurrency(totalPortfolioValue)}</span>
            </div>
          </div>

          <div className="relative w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input
              type="text"
              placeholder="SEARCH STOCKS..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#f5f5f5] border border-black/10 py-2 pl-10 pr-4 font-mono text-[10px] uppercase tracking-widest focus:outline-none focus:border-black transition-all"
            />
          </div>
        </header>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-8">
          <AnimatePresence mode="wait">
            {activeTab === 'dashboard' && (
              <motion.div
                key="dashboard"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-8"
              >
                {/* Stats Grid */}
                <div className="grid grid-cols-4 gap-6">
                  <div className="bg-white border border-black p-6">
                    <p className="text-[10px] font-mono opacity-50 uppercase tracking-widest mb-2">Total Profit/Loss</p>
                    <div className="flex items-end gap-2">
                      <span className={cn("text-2xl font-mono font-bold", totalProfitLoss >= 0 ? "text-green-600" : "text-red-600")}>
                        {totalProfitLoss >= 0 ? '+' : ''}{formatCurrency(totalProfitLoss)}
                      </span>
                      <span className={cn("text-xs font-mono mb-1", totalProfitLoss >= 0 ? "text-green-600" : "text-red-600")}>
                        ({profitPercent.toFixed(2)}%)
                      </span>
                    </div>
                  </div>
                  <div className="bg-white border border-black p-6">
                    <p className="text-[10px] font-mono opacity-50 uppercase tracking-widest mb-2">Active Holdings</p>
                    <span className="text-2xl font-mono font-bold">{holdings.length}</span>
                  </div>
                  <div className="bg-white border border-black p-6 col-span-2 flex items-center justify-between">
                    <div>
                      <p className="text-[10px] font-mono opacity-50 uppercase tracking-widest mb-2">AI Market Insight</p>
                      <p className="text-xs italic font-serif line-clamp-2">
                        {aiInsights || "Generate AI-powered portfolio analysis for personalized trading insights."}
                      </p>
                    </div>
                    <button 
                      onClick={generateAiInsights}
                      disabled={isAiLoading}
                      className="ml-4 p-3 bg-black text-white hover:bg-gray-800 transition-all disabled:opacity-50"
                    >
                      {isAiLoading ? (
                        <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1 }}><Sparkles size={16} /></motion.div>
                      ) : (
                        <Sparkles size={16} />
                      )}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-8">
                  {/* Market Overview */}
                  <div className="col-span-2 space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="font-serif italic text-xl">Market Overview</h2>
                      <button onClick={() => setActiveTab('stocks')} className="text-[10px] font-mono uppercase tracking-widest hover:underline">View All</button>
                    </div>
                    <div className="bg-white border border-black overflow-hidden">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-black bg-gray-50">
                            <th className="p-4 text-[10px] font-mono uppercase tracking-widest opacity-50">Symbol</th>
                            <th className="p-4 text-[10px] font-mono uppercase tracking-widest opacity-50">Price</th>
                            <th className="p-4 text-[10px] font-mono uppercase tracking-widest opacity-50">Change</th>
                            <th className="p-4 text-[10px] font-mono uppercase tracking-widest opacity-50 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {MOCK_STOCKS.slice(0, 5).map((stock) => (
                            <tr key={stock.symbol} className="border-b border-black/5 hover:bg-gray-50 transition-colors">
                              <td className="p-4">
                                <div className="flex flex-col">
                                  <span className="font-mono font-bold">{stock.symbol}</span>
                                  <span className="text-[10px] opacity-50">{stock.name}</span>
                                </div>
                              </td>
                              <td className="p-4 font-mono">{formatCurrency(stock.price)}</td>
                              <td className="p-4">
                                <div className={cn("flex items-center gap-1 font-mono text-xs", stock.change >= 0 ? "text-green-600" : "text-red-600")}>
                                  {stock.change >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
                                  {stock.changePercent.toFixed(2)}%
                                </div>
                              </td>
                              <td className="p-4 text-right">
                                <div className="flex items-center justify-end gap-2">
                                  <button 
                                    onClick={() => toggleWatchlist(stock)}
                                    className={cn(
                                      "p-2 border border-black transition-all",
                                      watchlist.some(item => item.symbol === stock.symbol) 
                                        ? "bg-black text-white" 
                                        : "hover:bg-gray-100"
                                    )}
                                  >
                                    <Star size={12} fill={watchlist.some(item => item.symbol === stock.symbol) ? "currentColor" : "none"} />
                                  </button>
                                  <button 
                                    onClick={() => setSelectedStock(stock)}
                                    className="px-3 py-1 border border-black font-mono text-[10px] uppercase hover:bg-black hover:text-white transition-all"
                                  >
                                    Trade
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Portfolio Distribution */}
                  <div className="space-y-4">
                    <h2 className="font-serif italic text-xl">Distribution</h2>
                    <div className="bg-white border border-black p-6 aspect-square flex items-center justify-center">
                      {holdings.length > 0 ? (
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={holdings.map(h => ({ name: h.symbol, value: h.quantity * (MOCK_STOCKS.find(s => s.symbol === h.symbol)?.price || h.averagePrice) }))}
                              innerRadius={60}
                              outerRadius={80}
                              paddingAngle={5}
                              dataKey="value"
                            >
                              {holdings.map((_, index) => (
                                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                              ))}
                            </Pie>
                            <Tooltip />
                          </PieChart>
                        </ResponsiveContainer>
                      ) : (
                        <div className="text-center">
                          <p className="text-[10px] font-mono opacity-50 uppercase">No holdings yet</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'stocks' && (
              <motion.div
                key="stocks"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-6"
              >
                <h2 className="font-serif italic text-3xl">Market Explorer</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredStocks.map((stock) => (
                    <div key={stock.symbol} className="bg-white border border-black p-6 hover:shadow-lg transition-all group">
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <h3 className="text-2xl font-mono font-bold">{stock.symbol}</h3>
                          <p className="text-xs text-gray-500 uppercase tracking-widest">{stock.name}</p>
                        </div>
                        <div className="flex flex-col items-end gap-2">
                          <div className={cn("px-2 py-1 font-mono text-[10px] border", stock.change >= 0 ? "border-green-600 text-green-600" : "border-red-600 text-red-600")}>
                            {stock.change >= 0 ? '+' : ''}{stock.changePercent.toFixed(2)}%
                          </div>
                          <button 
                            onClick={() => toggleWatchlist(stock)}
                            className={cn(
                              "p-2 border border-black transition-all",
                              watchlist.some(item => item.symbol === stock.symbol) 
                                ? "bg-black text-white" 
                                : "hover:bg-gray-100"
                            )}
                          >
                            <Star size={14} fill={watchlist.some(item => item.symbol === stock.symbol) ? "currentColor" : "none"} />
                          </button>
                        </div>
                      </div>
                      <div className="flex items-end justify-between">
                        <div className="flex flex-col">
                          <span className="text-3xl font-mono">{formatCurrency(stock.price)}</span>
                          {(() => {
                            const holding = holdings.find(h => h.symbol === stock.symbol);
                            if (holding) {
                              const pl = (stock.price - holding.averagePrice) * holding.quantity;
                              return (
                                <span className={cn("text-[10px] font-mono mt-1", pl >= 0 ? "text-green-600" : "text-red-600")}>
                                  Owned: {holding.quantity} • P/L: {pl >= 0 ? '+' : ''}{formatCurrency(pl)}
                                </span>
                              );
                            }
                            return null;
                          })()}
                        </div>
                        <button 
                          onClick={() => setSelectedStock(stock)}
                          className="bg-black text-white px-6 py-2 font-mono text-xs uppercase tracking-widest hover:bg-gray-800 transition-all"
                        >
                          Trade
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}

            {activeTab === 'portfolio' && (
              <motion.div
                key="portfolio"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-6"
              >
                <h2 className="font-serif italic text-3xl">Your Portfolio</h2>
                {holdings.length > 0 ? (
                  <div className="bg-white border border-black overflow-hidden">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-black bg-gray-50">
                          <th className="p-4 text-[10px] font-mono uppercase tracking-widest opacity-50">Asset</th>
                          <th className="p-4 text-[10px] font-mono uppercase tracking-widest opacity-50">Qty</th>
                          <th className="p-4 text-[10px] font-mono uppercase tracking-widest opacity-50">Avg Price</th>
                          <th className="p-4 text-[10px] font-mono uppercase tracking-widest opacity-50">Current</th>
                          <th className="p-4 text-[10px] font-mono uppercase tracking-widest opacity-50">P/L</th>
                          <th className="p-4 text-[10px] font-mono uppercase tracking-widest opacity-50 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {holdings.map((holding) => {
                          const stock = MOCK_STOCKS.find(s => s.symbol === holding.symbol);
                          const currentPrice = stock?.price || holding.averagePrice;
                          const pl = (currentPrice - holding.averagePrice) * holding.quantity;
                          const plPercent = ((currentPrice - holding.averagePrice) / holding.averagePrice) * 100;

                          return (
                            <tr key={holding.symbol} className="border-b border-black/5 hover:bg-gray-50 transition-colors">
                              <td className="p-4">
                                <div className="flex flex-col">
                                  <span className="font-mono font-bold">{holding.symbol}</span>
                                  <span className="text-[10px] opacity-50">{holding.name}</span>
                                </div>
                              </td>
                              <td className="p-4 font-mono">{holding.quantity}</td>
                              <td className="p-4 font-mono">{formatCurrency(holding.averagePrice)}</td>
                              <td className="p-4 font-mono">{formatCurrency(currentPrice)}</td>
                              <td className="p-4">
                                <div className={cn("flex flex-col font-mono text-xs", pl >= 0 ? "text-green-600" : "text-red-600")}>
                                  <span>{pl >= 0 ? '+' : ''}{formatCurrency(pl)}</span>
                                  <span className="text-[10px]">({plPercent.toFixed(2)}%)</span>
                                </div>
                              </td>
                              <td className="p-4 text-right">
                                <div className="flex justify-end gap-2">
                                  <button 
                                    onClick={() => {
                                      setSelectedStock(stock || null);
                                      setTradeQuantity(1);
                                    }}
                                    className="px-3 py-1 border border-black font-mono text-[10px] uppercase hover:bg-black hover:text-white transition-all"
                                  >
                                    Trade
                                  </button>
                                  <button 
                                    onClick={() => {
                                      if (stock) {
                                        setSelectedStock(stock);
                                        setTradeQuantity(holding.quantity);
                                      }
                                    }}
                                    className="px-3 py-1 bg-black text-white font-mono text-[10px] uppercase hover:bg-gray-800 transition-all"
                                  >
                                    Sell All
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="bg-white border border-black p-20 text-center">
                    <Briefcase className="w-12 h-12 mx-auto mb-4 opacity-20" />
                    <p className="font-serif italic text-xl mb-2">Empty Portfolio</p>
                    <p className="text-xs font-mono text-gray-400 uppercase tracking-widest mb-6">Start trading to build your wealth</p>
                    <button 
                      onClick={() => setActiveTab('stocks')}
                      className="bg-black text-white px-8 py-3 font-mono text-xs uppercase tracking-widest hover:bg-gray-800 transition-all"
                    >
                      Browse Stocks
                    </button>
                  </div>
                )}
              </motion.div>
            )}
            {activeTab === 'watchlist' && (
              <motion.div
                key="watchlist"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-6"
              >
                <h2 className="font-serif italic text-3xl">Watchlist</h2>
                {watchlist.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {watchlist.map((item) => {
                      const stock = MOCK_STOCKS.find(s => s.symbol === item.symbol);
                      if (!stock) return null;
                      return (
                        <div key={item.symbol} className="bg-white border border-black p-6 hover:shadow-lg transition-all group">
                          <div className="flex justify-between items-start mb-4">
                            <div>
                              <h3 className="text-2xl font-mono font-bold">{stock.symbol}</h3>
                              <p className="text-xs text-gray-500 uppercase tracking-widest">{stock.name}</p>
                            </div>
                            <button 
                              onClick={() => toggleWatchlist(stock)}
                              className="p-2 border border-black bg-black text-white transition-all"
                            >
                              <StarOff size={14} />
                            </button>
                          </div>
                          <div className="flex items-end justify-between">
                            <div className="flex flex-col">
                              <span className="text-2xl font-mono">{formatCurrency(stock.price)}</span>
                              <span className={cn("text-[10px] font-mono", stock.change >= 0 ? "text-green-600" : "text-red-600")}>
                                {stock.change >= 0 ? '+' : ''}{stock.changePercent.toFixed(2)}%
                              </span>
                            </div>
                            <button 
                              onClick={() => setSelectedStock(stock)}
                              className="bg-black text-white px-6 py-2 font-mono text-xs uppercase tracking-widest hover:bg-gray-800 transition-all"
                            >
                              Trade
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="bg-white border border-black p-20 text-center">
                    <Star className="w-12 h-12 mx-auto mb-4 opacity-20" />
                    <p className="font-serif italic text-xl mb-2">Your Watchlist is Empty</p>
                    <p className="text-xs font-mono text-gray-400 uppercase tracking-widest mb-6">Save stocks to monitor their performance</p>
                    <button 
                      onClick={() => setActiveTab('stocks')}
                      className="bg-black text-white px-8 py-3 font-mono text-xs uppercase tracking-widest hover:bg-gray-800 transition-all"
                    >
                      Browse Market
                    </button>
                  </div>
                )}
              </motion.div>
            )}

            {activeTab === 'history' && (
              <motion.div
                key="history"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-6"
              >
                <h2 className="font-serif italic text-3xl">Transaction History</h2>
                {transactions.length > 0 ? (
                  <div className="bg-white border border-black overflow-hidden">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-black bg-gray-50">
                          <th className="p-4 text-[10px] font-mono uppercase tracking-widest opacity-50">Date</th>
                          <th className="p-4 text-[10px] font-mono uppercase tracking-widest opacity-50">Symbol</th>
                          <th className="p-4 text-[10px] font-mono uppercase tracking-widest opacity-50">Type</th>
                          <th className="p-4 text-[10px] font-mono uppercase tracking-widest opacity-50">Qty</th>
                          <th className="p-4 text-[10px] font-mono uppercase tracking-widest opacity-50">Price</th>
                          <th className="p-4 text-[10px] font-mono uppercase tracking-widest opacity-50 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {transactions.map((tx) => (
                          <tr key={tx.id} className="border-b border-black/5 hover:bg-gray-50 transition-colors">
                            <td className="p-4 font-mono text-[10px]">
                              {new Date(tx.timestamp).toLocaleDateString()} {new Date(tx.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </td>
                            <td className="p-4 font-mono font-bold">{tx.symbol}</td>
                            <td className="p-4">
                              <span className={cn(
                                "px-2 py-0.5 font-mono text-[10px] border",
                                tx.type === 'BUY' ? "border-green-600 text-green-600 bg-green-50" : "border-red-600 text-red-600 bg-red-50"
                              )}>
                                {tx.type}
                              </span>
                            </td>
                            <td className="p-4 font-mono">{tx.quantity}</td>
                            <td className="p-4 font-mono">{formatCurrency(tx.price)}</td>
                            <td className="p-4 font-mono font-bold text-right">{formatCurrency(tx.total)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="bg-white border border-black p-20 text-center">
                    <History className="w-12 h-12 mx-auto mb-4 opacity-20" />
                    <p className="font-serif italic text-xl mb-2">No Transactions Yet</p>
                    <p className="text-xs font-mono text-gray-400 uppercase tracking-widest mb-6">Your trade history will appear here</p>
                    <button 
                      onClick={() => setActiveTab('stocks')}
                      className="bg-black text-white px-8 py-3 font-mono text-xs uppercase tracking-widest hover:bg-gray-800 transition-all"
                    >
                      Start Trading
                    </button>
                  </div>
                )}
              </motion.div>
            )}

            {activeTab === 'analytics' && (
              <motion.div
                key="analytics"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-8"
              >
                <h2 className="font-serif italic text-3xl">Portfolio Analytics</h2>
                
                {holdings.length > 0 ? (
                  <>
                    {/* Analytics Summary Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      <div className="bg-white border border-black p-6">
                        <p className="text-[10px] font-mono opacity-50 uppercase tracking-widest mb-2">Diversification</p>
                        <div className="flex items-end gap-2">
                          <span className="text-2xl font-mono font-bold">
                            {holdings.length > 5 ? 'High' : holdings.length > 2 ? 'Medium' : 'Low'}
                          </span>
                          <span className="text-[10px] font-mono mb-1 opacity-50">({holdings.length} ASSETS)</span>
                        </div>
                      </div>
                      <div className="bg-white border border-black p-6">
                        <p className="text-[10px] font-mono opacity-50 uppercase tracking-widest mb-2">Top Performer</p>
                        {(() => {
                          const performers = holdings.map(h => {
                            const stock = MOCK_STOCKS.find(s => s.symbol === h.symbol);
                            const pl = ((stock?.price || h.averagePrice) - h.averagePrice) * h.quantity;
                            return { symbol: h.symbol, pl };
                          }).sort((a, b) => b.pl - a.pl);
                          const top = performers[0];
                          return (
                            <div className="flex items-end gap-2">
                              <span className="text-2xl font-mono font-bold text-green-600">{top.symbol}</span>
                              <span className="text-[10px] font-mono mb-1 text-green-600">+{formatCurrency(top.pl)}</span>
                            </div>
                          );
                        })()}
                      </div>
                      <div className="bg-white border border-black p-6">
                        <p className="text-[10px] font-mono opacity-50 uppercase tracking-widest mb-2">Portfolio Beta</p>
                        <div className="flex items-end gap-2">
                          <span className="text-2xl font-mono font-bold">1.08</span>
                          <span className="text-[10px] font-mono mb-1 opacity-50">MODERATE RISK</span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                      {/* Asset Allocation */}
                      <div className="bg-white border border-black p-8">
                        <h3 className="font-serif italic text-xl mb-6">Asset Allocation</h3>
                        <div className="h-[300px]">
                          <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                              <Pie
                                data={holdings.map(h => ({ 
                                  name: h.symbol, 
                                  value: h.quantity * (MOCK_STOCKS.find(s => s.symbol === h.symbol)?.price || h.averagePrice) 
                                }))}
                                innerRadius={80}
                                outerRadius={110}
                                paddingAngle={5}
                                dataKey="value"
                              >
                                {holdings.map((_, index) => (
                                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                ))}
                              </Pie>
                              <Tooltip 
                                contentStyle={{ backgroundColor: '#fff', border: '1px solid #000', borderRadius: '0', fontFamily: 'monospace', fontSize: '10px' }}
                                formatter={(value: number) => formatCurrency(value)}
                              />
                              <Legend verticalAlign="bottom" height={36} iconType="square" wrapperStyle={{ fontFamily: 'monospace', fontSize: '10px', textTransform: 'uppercase' }} />
                            </PieChart>
                          </ResponsiveContainer>
                        </div>
                      </div>

                      {/* Profit/Loss by Asset */}
                      <div className="bg-white border border-black p-8">
                        <h3 className="font-serif italic text-xl mb-6">Profit/Loss by Asset</h3>
                        <div className="h-[300px]">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart
                              data={holdings.map(h => {
                                const stock = MOCK_STOCKS.find(s => s.symbol === h.symbol);
                                const pl = ((stock?.price || h.averagePrice) - h.averagePrice) * h.quantity;
                                return { name: h.symbol, pl };
                              })}
                              margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
                            >
                              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eee" />
                              <XAxis dataKey="name" axisLine={{ stroke: '#000' }} tickLine={false} tick={{ fontFamily: 'monospace', fontSize: '10px' }} />
                              <YAxis axisLine={{ stroke: '#000' }} tickLine={false} tick={{ fontFamily: 'monospace', fontSize: '10px' }} tickFormatter={(value) => `$${value}`} />
                              <Tooltip 
                                cursor={{ fill: '#f5f5f5' }}
                                contentStyle={{ backgroundColor: '#fff', border: '1px solid #000', borderRadius: '0', fontFamily: 'monospace', fontSize: '10px' }}
                                formatter={(value: number) => formatCurrency(value)}
                              />
                              <Bar dataKey="pl" fill="#000">
                                {holdings.map((h, index) => {
                                  const stock = MOCK_STOCKS.find(s => s.symbol === h.symbol);
                                  const pl = ((stock?.price || h.averagePrice) - h.averagePrice) * h.quantity;
                                  return <Cell key={`cell-${index}`} fill={pl >= 0 ? '#16a34a' : '#dc2626'} />;
                                })}
                              </Bar>
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    </div>

                    {/* Performance History (Simulated) */}
                    <div className="bg-white border border-black p-8">
                      <h3 className="font-serif italic text-xl mb-6">Portfolio Performance (30D)</h3>
                      <div className="h-[300px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart
                            data={[
                              { date: '03/10', value: totalPortfolioValue * 0.92 },
                              { date: '03/15', value: totalPortfolioValue * 0.95 },
                              { date: '03/20', value: totalPortfolioValue * 0.93 },
                              { date: '03/25', value: totalPortfolioValue * 0.98 },
                              { date: '03/30', value: totalPortfolioValue * 0.96 },
                              { date: '04/05', value: totalPortfolioValue * 0.99 },
                              { date: 'Today', value: totalPortfolioValue },
                            ]}
                            margin={{ top: 10, right: 30, left: 0, bottom: 0 }}
                          >
                            <defs>
                              <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#2563EB" stopOpacity={0.2}/>
                                <stop offset="95%" stopColor="#2563EB" stopOpacity={0}/>
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eee" />
                            <XAxis dataKey="date" axisLine={{ stroke: '#000' }} tickLine={false} tick={{ fontFamily: 'monospace', fontSize: '10px' }} />
                            <YAxis axisLine={{ stroke: '#000' }} tickLine={false} tick={{ fontFamily: 'monospace', fontSize: '10px' }} tickFormatter={(value) => `$${Math.round(value/1000)}k`} />
                            <Tooltip 
                              contentStyle={{ backgroundColor: '#fff', border: '1px solid #000', borderRadius: '0', fontFamily: 'monospace', fontSize: '10px' }}
                              formatter={(value: number) => formatCurrency(value)}
                            />
                            <Area type="monotone" dataKey="value" stroke="#2563EB" fillOpacity={1} fill="url(#colorValue)" strokeWidth={3} />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="bg-white border border-black p-20 text-center">
                    <PieChartIcon className="w-12 h-12 mx-auto mb-4 opacity-20" />
                    <p className="font-serif italic text-xl mb-2">No Data to Analyze</p>
                    <p className="text-xs font-mono text-gray-400 uppercase tracking-widest mb-6">Build your portfolio to see advanced analytics</p>
                    <button 
                      onClick={() => setActiveTab('stocks')}
                      className="bg-black text-white px-8 py-3 font-mono text-xs uppercase tracking-widest hover:bg-gray-800 transition-all"
                    >
                      Explore Market
                    </button>
                  </div>
                )}
              </motion.div>
            )}

            {activeTab === 'goals' && (
              <motion.div
                key="goals"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-8"
              >
                <div className="flex justify-between items-center">
                  <h2 className="font-serif italic text-3xl">Investment Goals</h2>
                  <button 
                    onClick={() => setIsGoalModalOpen(true)}
                    className="bg-black text-white px-6 py-2 font-mono text-xs uppercase tracking-widest hover:bg-gray-800 transition-all flex items-center gap-2"
                  >
                    <Plus size={16} />
                    Set New Goal
                  </button>
                </div>

                {goals.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    {goals.map((goal) => {
                      const progress = Math.min(100, (totalPortfolioValue / goal.targetAmount) * 100);
                      return (
                        <div key={goal.id} className="bg-white border border-black p-8 relative group">
                          <button 
                            onClick={() => goal.id && handleDeleteGoal(goal.id)}
                            className="absolute top-4 right-4 opacity-0 group-hover:opacity-50 hover:!opacity-100 transition-all"
                          >
                            <Trash2 size={16} />
                          </button>
                          <div className="mb-6">
                            <h3 className="text-2xl font-serif italic mb-1">{goal.title}</h3>
                            <p className="text-[10px] font-mono opacity-50 uppercase tracking-widest">
                              Target: {formatCurrency(goal.targetAmount)}
                              {goal.deadline && ` • Deadline: ${new Date(goal.deadline).toLocaleDateString()}`}
                            </p>
                          </div>

                          <div className="space-y-4">
                            <div className="flex justify-between items-end">
                              <span className="text-3xl font-mono font-bold">{progress.toFixed(1)}%</span>
                              <span className="text-xs font-mono opacity-50">
                                {formatCurrency(totalPortfolioValue)} / {formatCurrency(goal.targetAmount)}
                              </span>
                            </div>
                            <div className="h-4 bg-gray-100 border border-black/10 overflow-hidden">
                              <motion.div 
                                initial={{ width: 0 }}
                                animate={{ width: `${progress}%` }}
                                transition={{ duration: 1, ease: "easeOut" }}
                                className="h-full bg-black"
                              />
                            </div>
                            <p className="text-[10px] font-mono uppercase tracking-widest text-center opacity-50">
                              {progress >= 100 ? "Goal Achieved!" : `${formatCurrency(goal.targetAmount - totalPortfolioValue)} remaining`}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="bg-white border border-black p-20 text-center">
                    <Target className="w-12 h-12 mx-auto mb-4 opacity-20" />
                    <p className="font-serif italic text-xl mb-2">No Goals Set</p>
                    <p className="text-xs font-mono text-gray-400 uppercase tracking-widest mb-6">Define your financial targets to stay motivated</p>
                    <button 
                      onClick={() => setIsGoalModalOpen(true)}
                      className="bg-black text-white px-8 py-3 font-mono text-xs uppercase tracking-widest hover:bg-gray-800 transition-all"
                    >
                      Create First Goal
                    </button>
                  </div>
                )}
              </motion.div>
            )}

            {activeTab === 'settings' && (
              <motion.div
                key="settings"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-8"
              >
                <h2 className="font-serif italic text-3xl">Application Settings</h2>
                
                <div className="bg-white border border-black p-8">
                  <div className="flex items-center gap-3 mb-6">
                    <Palette className="w-6 h-6" />
                    <h3 className="text-xl font-serif italic">Theme Customization</h3>
                  </div>

                  <div className="space-y-8">
                    <div>
                      <p className="text-[10px] font-mono opacity-50 uppercase tracking-widest mb-4">Predefined Palettes</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {PRESET_THEMES.map((theme) => (
                          <button
                            key={theme.name}
                            onClick={() => handleUpdateTheme(theme)}
                            className={cn(
                              "p-4 border border-black text-left transition-all hover:shadow-md",
                              profile?.theme?.name === theme.name ? "ring-2 ring-black ring-offset-2" : ""
                            )}
                            style={{ backgroundColor: theme.colors.surface, color: theme.colors.text }}
                          >
                            <div className="flex justify-between items-center mb-3">
                              <span className="font-mono text-xs font-bold uppercase">{theme.name}</span>
                              <div className="flex gap-1">
                                <div className="w-3 h-3 border border-black/10" style={{ backgroundColor: theme.colors.primary }} />
                                <div className="w-3 h-3 border border-black/10" style={{ backgroundColor: theme.colors.secondary }} />
                                <div className="w-3 h-3 border border-black/10" style={{ backgroundColor: theme.colors.background }} />
                              </div>
                            </div>
                            <div className="h-2 w-full bg-gray-100 rounded-full overflow-hidden">
                              <div className="h-full w-2/3" style={{ backgroundColor: theme.colors.primary }} />
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="pt-8 border-t border-black/10">
                      <p className="text-[10px] font-mono opacity-50 uppercase tracking-widest mb-4">Custom Theme Builder</p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <div className="space-y-4">
                          {[
                            { key: 'primary', label: 'Primary Color' },
                            { key: 'secondary', label: 'Secondary Color' },
                            { key: 'background', label: 'Background Color' },
                            { key: 'surface', label: 'Surface Color' },
                            { key: 'text', label: 'Text Color' },
                          ].map((item) => (
                            <div key={item.key} className="flex items-center justify-between gap-4">
                              <label className="text-xs font-mono uppercase tracking-widest">{item.label}</label>
                              <div className="flex items-center gap-2">
                                <input 
                                  type="color" 
                                  value={(customTheme || profile?.theme || PRESET_THEMES[0]).colors[item.key as keyof UserProfile['theme']['colors']]}
                                  onChange={(e) => {
                                    const current = customTheme || profile?.theme || PRESET_THEMES[0];
                                    setCustomTheme({
                                      name: 'Custom',
                                      colors: {
                                        ...current.colors,
                                        [item.key]: e.target.value
                                      }
                                    });
                                  }}
                                  className="w-8 h-8 border border-black cursor-pointer"
                                />
                                <input 
                                  type="text"
                                  value={(customTheme || profile?.theme || PRESET_THEMES[0]).colors[item.key as keyof UserProfile['theme']['colors']]}
                                  onChange={(e) => {
                                    const current = customTheme || profile?.theme || PRESET_THEMES[0];
                                    setCustomTheme({
                                      name: 'Custom',
                                      colors: {
                                        ...current.colors,
                                        [item.key]: e.target.value
                                      }
                                    });
                                  }}
                                  className="w-24 bg-gray-50 border border-black/10 px-2 py-1 font-mono text-[10px] uppercase"
                                />
                              </div>
                            </div>
                          ))}
                          <button
                            onClick={() => customTheme && handleUpdateTheme(customTheme)}
                            disabled={!customTheme}
                            className="w-full mt-4 bg-black text-white py-3 font-mono text-xs uppercase tracking-widest hover:bg-gray-800 transition-all disabled:opacity-50"
                          >
                            Apply Custom Theme
                          </button>
                        </div>

                        <div className="bg-gray-50 border border-black/10 p-6 flex flex-col justify-center items-center text-center">
                          <div 
                            className="w-full max-w-[200px] aspect-video border border-black p-4 shadow-xl transition-all"
                            style={{ 
                              backgroundColor: (customTheme || profile?.theme || PRESET_THEMES[0]).colors.background,
                              color: (customTheme || profile?.theme || PRESET_THEMES[0]).colors.text
                            }}
                          >
                            <div 
                              className="w-8 h-8 mb-2" 
                              style={{ backgroundColor: (customTheme || profile?.theme || PRESET_THEMES[0]).colors.primary }} 
                            />
                            <div className="h-2 w-full bg-black/10 mb-1" />
                            <div className="h-2 w-2/3 bg-black/10" />
                          </div>
                          <p className="mt-4 text-[10px] font-mono uppercase tracking-widest opacity-50">Live Preview</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* Trade Modal */}
      <AnimatePresence>
        {selectedStock && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedStock(null)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-md bg-white border border-black p-8 shadow-2xl"
            >
              <div className="flex justify-between items-start mb-8">
                <div>
                  <h3 className="text-3xl font-mono font-bold">{selectedStock.symbol}</h3>
                  <p className="text-xs text-gray-500 uppercase tracking-widest">{selectedStock.name}</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-mono opacity-50 uppercase tracking-widest">Current Price</p>
                  <p className="text-2xl font-mono">{formatCurrency(selectedStock.price)}</p>
                </div>
              </div>

              <div className="space-y-6 mb-8">
                <div>
                  <div className="flex justify-between items-end mb-2">
                    <label className="block text-[10px] font-mono opacity-50 uppercase tracking-widest">Quantity</label>
                    {(() => {
                      const holding = holdings.find(h => h.symbol === selectedStock.symbol);
                      if (holding) {
                        return (
                          <button 
                            onClick={() => setTradeQuantity(holding.quantity)}
                            className="text-[10px] font-mono uppercase tracking-widest hover:underline"
                          >
                            Max: {holding.quantity}
                          </button>
                        );
                      }
                      return null;
                    })()}
                  </div>
                  <input
                    type="number"
                    min="1"
                    value={tradeQuantity}
                    onChange={(e) => setTradeQuantity(Math.max(1, parseInt(e.target.value) || 0))}
                    className="w-full bg-[#f5f5f5] border border-black/10 p-4 font-mono text-xl focus:outline-none focus:border-black transition-all"
                  />
                </div>
                
                <div className="space-y-2">
                  <div className="flex justify-between items-center p-4 bg-gray-50 border border-black/5">
                    <span className="text-[10px] font-mono opacity-50 uppercase tracking-widest">Estimated Total</span>
                    <span className="text-xl font-mono font-bold">{formatCurrency(selectedStock.price * tradeQuantity)}</span>
                  </div>

                  {(() => {
                    const holding = holdings.find(h => h.symbol === selectedStock.symbol);
                    if (holding) {
                      const pl = (selectedStock.price - holding.averagePrice) * tradeQuantity;
                      return (
                        <div className="flex justify-between items-center px-4 py-2 border border-black/5">
                          <span className="text-[10px] font-mono opacity-50 uppercase tracking-widest">Realized P/L Preview</span>
                          <span className={cn("font-mono text-xs", pl >= 0 ? "text-green-600" : "text-red-600")}>
                            {pl >= 0 ? '+' : ''}{formatCurrency(pl)}
                          </span>
                        </div>
                      );
                    }
                    return null;
                  })()}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <button
                  onClick={() => handleTrade('BUY')}
                  className="bg-black text-white py-4 font-mono text-sm uppercase tracking-widest hover:bg-gray-800 transition-all"
                >
                  Buy Shares
                </button>
                <button
                  onClick={() => handleTrade('SELL')}
                  disabled={(() => {
                    const holding = holdings.find(h => h.symbol === selectedStock.symbol);
                    return !holding || holding.quantity < tradeQuantity;
                  })()}
                  className="border border-black py-4 font-mono text-sm uppercase tracking-widest hover:bg-gray-100 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  Sell Shares
                </button>
              </div>
              <button
                onClick={() => setSelectedStock(null)}
                className="w-full mt-4 text-[10px] font-mono opacity-50 uppercase tracking-widest hover:opacity-100 transition-all"
              >
                Cancel Transaction
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Onboarding Tour */}
      <AnimatePresence>
        {tourStep !== null && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40 backdrop-blur-[2px]">
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-white border-2 border-black p-8 max-w-md w-full shadow-[20px_20px_0px_0px_rgba(0,0,0,1)]"
            >
              <div className="flex justify-between items-center mb-6">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-black rounded-full animate-pulse" />
                  <span className="font-mono text-[10px] uppercase tracking-[0.2em] font-bold">Step {tourStep + 1} of {tourSteps.length}</span>
                </div>
                <button 
                  onClick={completeTour}
                  className="text-[10px] font-mono uppercase tracking-widest hover:underline opacity-50"
                >
                  Skip Tour
                </button>
              </div>

              <h3 className="text-3xl font-serif italic mb-4">{tourSteps[tourStep].title}</h3>
              <p className="text-sm text-gray-600 mb-8 leading-relaxed font-sans">
                {tourSteps[tourStep].content}
              </p>

              <div className="flex justify-between items-center">
                <div className="flex gap-1">
                  {tourSteps.map((_, i) => (
                    <div 
                      key={i} 
                      className={cn(
                        "h-1 transition-all duration-300",
                        i === tourStep ? "w-8 bg-black" : "w-2 bg-black/10"
                      )} 
                    />
                  ))}
                </div>
                <button
                  onClick={() => {
                    if (tourStep < tourSteps.length - 1) {
                      const nextStep = tourStep + 1;
                      setTourStep(nextStep);
                      tourSteps[nextStep].action();
                    } else {
                      completeTour();
                    }
                  }}
                  className="bg-black text-white px-8 py-3 font-mono text-xs uppercase tracking-widest hover:bg-gray-800 transition-all flex items-center gap-2"
                >
                  {tourStep === tourSteps.length - 1 ? "Get Started" : "Next Step"}
                  <ChevronRight size={14} />
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Deposit Modal */}
      <AnimatePresence>
        {isDepositModalOpen && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsDepositModalOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-md bg-white border border-black p-8 shadow-2xl"
            >
              <div className="mb-8">
                <h3 className="text-3xl font-serif italic mb-2">Deposit Funds</h3>
                <p className="text-[10px] font-mono opacity-50 uppercase tracking-widest">Add capital to your trading account</p>
              </div>

              <div className="space-y-6 mb-8">
                <div>
                  <label className="block text-[10px] font-mono opacity-50 uppercase tracking-widest mb-2">Amount (USD)</label>
                  <input
                    type="number"
                    min="100"
                    step="100"
                    value={depositAmount}
                    onChange={(e) => setDepositAmount(Math.max(0, parseInt(e.target.value) || 0))}
                    className="w-full bg-[#f5f5f5] border border-black/10 p-4 font-mono text-2xl focus:outline-none focus:border-black transition-all"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[1000, 5000, 10000].map(amt => (
                    <button 
                      key={amt}
                      onClick={() => setDepositAmount(amt)}
                      className={cn(
                        "py-2 border border-black font-mono text-[10px] uppercase transition-all",
                        depositAmount === amt ? "bg-black text-white" : "hover:bg-gray-100"
                      )}
                    >
                      ${amt.toLocaleString()}
                    </button>
                  ))}
                </div>
              </div>

              <button
                onClick={handleDeposit}
                className="w-full bg-black text-white py-4 font-mono text-sm uppercase tracking-widest hover:bg-gray-800 transition-all mb-4"
              >
                Confirm Deposit
              </button>
              <button
                onClick={() => setIsDepositModalOpen(false)}
                className="w-full text-[10px] font-mono opacity-50 uppercase tracking-widest hover:opacity-100 transition-all"
              >
                Cancel
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Goal Modal */}
      <AnimatePresence>
        {isGoalModalOpen && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsGoalModalOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-md bg-white border border-black p-8 shadow-2xl"
            >
              <div className="mb-8">
                <h3 className="text-3xl font-serif italic mb-2">Set Investment Goal</h3>
                <p className="text-[10px] font-mono opacity-50 uppercase tracking-widest">Define your financial target</p>
              </div>

              <div className="space-y-6 mb-8">
                <div>
                  <label className="block text-[10px] font-mono opacity-50 uppercase tracking-widest mb-2">Goal Title</label>
                  <input
                    type="text"
                    placeholder="e.g., Retirement Fund"
                    value={newGoal.title}
                    onChange={(e) => setNewGoal({ ...newGoal, title: e.target.value })}
                    className="w-full bg-[#f5f5f5] border border-black/10 p-4 font-mono text-sm focus:outline-none focus:border-black transition-all"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono opacity-50 uppercase tracking-widest mb-2">Target Amount (USD)</label>
                  <input
                    type="number"
                    min="1000"
                    step="1000"
                    value={newGoal.targetAmount}
                    onChange={(e) => setNewGoal({ ...newGoal, targetAmount: Math.max(0, parseInt(e.target.value) || 0) })}
                    className="w-full bg-[#f5f5f5] border border-black/10 p-4 font-mono text-xl focus:outline-none focus:border-black transition-all"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono opacity-50 uppercase tracking-widest mb-2">Deadline (Optional)</label>
                  <input
                    type="date"
                    value={newGoal.deadline}
                    onChange={(e) => setNewGoal({ ...newGoal, deadline: e.target.value })}
                    className="w-full bg-[#f5f5f5] border border-black/10 p-4 font-mono text-sm focus:outline-none focus:border-black transition-all"
                  />
                </div>
              </div>

              <button
                onClick={handleAddGoal}
                disabled={!newGoal.title || newGoal.targetAmount <= 0}
                className="w-full bg-black text-white py-4 font-mono text-sm uppercase tracking-widest hover:bg-gray-800 transition-all mb-4 disabled:opacity-50"
              >
                Create Goal
              </button>
              <button
                onClick={() => setIsGoalModalOpen(false)}
                className="w-full text-[10px] font-mono opacity-50 uppercase tracking-widest hover:opacity-100 transition-all"
              >
                Cancel
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
