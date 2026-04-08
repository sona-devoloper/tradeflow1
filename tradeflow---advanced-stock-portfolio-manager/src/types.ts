export interface Stock {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
}

export interface Holding {
  symbol: string;
  name: string;
  quantity: number;
  averagePrice: number;
  currentPrice?: number;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  balance: number;
  createdAt: string;
  hasCompletedTour?: boolean;
  theme?: {
    name: string;
    colors: {
      primary: string;
      secondary: string;
      background: string;
      surface: string;
      text: string;
    };
  };
}

export interface InvestmentGoal {
  id?: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  deadline?: string;
  createdAt: string;
}

export interface Transaction {
  id?: string;
  userId: string;
  symbol: string;
  type: 'BUY' | 'SELL';
  quantity: number;
  price: number;
  total: number;
  timestamp: string;
}

export interface WatchlistItem {
  symbol: string;
  name: string;
  addedAt: string;
}
