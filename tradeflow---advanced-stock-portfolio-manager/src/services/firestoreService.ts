import { 
  collection, 
  doc, 
  getDoc, 
  setDoc, 
  updateDoc, 
  addDoc, 
  onSnapshot,
  query,
  where,
  orderBy,
  serverTimestamp,
  runTransaction,
  deleteDoc
} from 'firebase/firestore';
import { db, auth } from '../firebase';
import { Stock, Holding, UserProfile, Transaction, WatchlistItem, InvestmentGoal } from '../types';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export const userService = {
  async getUserProfile(uid: string): Promise<UserProfile | null> {
    try {
      const docRef = doc(db, 'users', uid);
      const docSnap = await getDoc(docRef);
      return docSnap.exists() ? (docSnap.data() as UserProfile) : null;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `users/${uid}`);
      return null;
    }
  },

  async createUserProfile(profile: UserProfile): Promise<void> {
    try {
      await setDoc(doc(db, 'users', profile.uid), {
        ...profile,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${profile.uid}`);
    }
  },

  subscribeToProfile(uid: string, callback: (profile: UserProfile | null) => void) {
    const docRef = doc(db, 'users', uid);
    return onSnapshot(docRef, (docSnap) => {
      callback(docSnap.exists() ? (docSnap.data() as UserProfile) : null);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `users/${uid}`);
    });
  },

  async completeTour(uid: string): Promise<void> {
    try {
      const docRef = doc(db, 'users', uid);
      await updateDoc(docRef, {
        hasCompletedTour: true
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
    }
  },

  async depositFunds(uid: string, amount: number): Promise<void> {
    try {
      const docRef = doc(db, 'users', uid);
      await runTransaction(db, async (transaction) => {
        const userSnap = await transaction.get(docRef);
        if (!userSnap.exists()) throw new Error("User not found");
        const currentBalance = userSnap.data().balance || 0;
        transaction.update(docRef, { balance: currentBalance + amount });
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
    }
  },

  async updateTheme(uid: string, theme: UserProfile['theme']): Promise<void> {
    try {
      const docRef = doc(db, 'users', uid);
      await updateDoc(docRef, { theme });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
    }
  }
};

export const portfolioService = {
  subscribeToPortfolio(uid: string, callback: (holdings: Holding[]) => void) {
    const colRef = collection(db, 'users', uid, 'portfolio');
    return onSnapshot(colRef, (snapshot) => {
      const holdings = snapshot.docs.map(doc => doc.data() as Holding);
      callback(holdings);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, `users/${uid}/portfolio`);
    });
  },

  async executeTrade(userId: string, stock: Stock, quantity: number, type: 'BUY' | 'SELL'): Promise<void> {
    const userRef = doc(db, 'users', userId);
    const holdingRef = doc(db, 'users', userId, 'portfolio', stock.symbol);
    const transactionRef = collection(db, 'transactions');

    try {
      await runTransaction(db, async (transaction) => {
        const userSnap = await transaction.get(userRef);
        if (!userSnap.exists()) throw new Error("User profile not found");
        
        const userData = userSnap.data() as UserProfile;
        const totalCost = stock.price * quantity;

        if (type === 'BUY') {
          if (userData.balance < totalCost) throw new Error("Insufficient balance");
          
          const holdingSnap = await transaction.get(holdingRef);
          let newHolding: Holding;

          if (holdingSnap.exists()) {
            const currentHolding = holdingSnap.data() as Holding;
            const newQuantity = currentHolding.quantity + quantity;
            const newAvgPrice = ((currentHolding.averagePrice * currentHolding.quantity) + totalCost) / newQuantity;
            newHolding = { ...currentHolding, quantity: newQuantity, averagePrice: newAvgPrice };
          } else {
            newHolding = { symbol: stock.symbol, name: stock.name, quantity, averagePrice: stock.price };
          }

          transaction.update(userRef, { balance: userData.balance - totalCost });
          transaction.set(holdingRef, { ...newHolding, lastUpdated: serverTimestamp() });
        } else {
          const holdingSnap = await transaction.get(holdingRef);
          if (!holdingSnap.exists()) throw new Error("Stock not in portfolio");
          
          const currentHolding = holdingSnap.data() as Holding;
          if (currentHolding.quantity < quantity) throw new Error("Insufficient shares");

          const newQuantity = currentHolding.quantity - quantity;
          transaction.update(userRef, { balance: userData.balance + totalCost });
          
          if (newQuantity === 0) {
            transaction.delete(holdingRef);
          } else {
            transaction.update(holdingRef, { quantity: newQuantity, lastUpdated: serverTimestamp() });
          }
        }

        const tradeRecord: Transaction = {
          userId,
          symbol: stock.symbol,
          type,
          quantity,
          price: stock.price,
          total: totalCost,
          timestamp: new Date().toISOString(),
        };
        
        const newTradeRef = doc(transactionRef);
        transaction.set(newTradeRef, tradeRecord);
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `trade/${stock.symbol}`);
    }
  }
};

export const watchlistService = {
  subscribeToWatchlist(uid: string, callback: (items: WatchlistItem[]) => void) {
    const colRef = collection(db, 'users', uid, 'watchlist');
    return onSnapshot(colRef, (snapshot) => {
      const items = snapshot.docs.map(doc => doc.data() as WatchlistItem);
      callback(items);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, `users/${uid}/watchlist`);
    });
  },

  async addToWatchlist(uid: string, stock: Stock): Promise<void> {
    try {
      const docRef = doc(db, 'users', uid, 'watchlist', stock.symbol);
      await setDoc(docRef, {
        symbol: stock.symbol,
        name: stock.name,
        addedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}/watchlist/${stock.symbol}`);
    }
  },

  async removeFromWatchlist(uid: string, symbol: string): Promise<void> {
    try {
      const docRef = doc(db, 'users', uid, 'watchlist', symbol);
      await deleteDoc(docRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${uid}/watchlist/${symbol}`);
    }
  }
};

export const transactionService = {
  subscribeToTransactions(uid: string, callback: (transactions: Transaction[]) => void) {
    const colRef = collection(db, 'transactions');
    const q = query(
      colRef, 
      where('userId', '==', uid),
      orderBy('timestamp', 'desc')
    );
    
    return onSnapshot(q, (snapshot) => {
      const transactions = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as Transaction));
      callback(transactions);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'transactions');
    });
  }
};

export const goalService = {
  subscribeToGoals(uid: string, callback: (goals: InvestmentGoal[]) => void) {
    const colRef = collection(db, 'users', uid, 'goals');
    return onSnapshot(colRef, (snapshot) => {
      const goals = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as InvestmentGoal));
      callback(goals);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, `users/${uid}/goals`);
    });
  },

  async addGoal(uid: string, goal: Omit<InvestmentGoal, 'id' | 'createdAt'>): Promise<void> {
    try {
      const colRef = collection(db, 'users', uid, 'goals');
      await addDoc(colRef, {
        ...goal,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${uid}/goals`);
    }
  },

  async updateGoalProgress(uid: string, goalId: string, currentAmount: number): Promise<void> {
    try {
      const docRef = doc(db, 'users', uid, 'goals', goalId);
      await updateDoc(docRef, { currentAmount });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/goals/${goalId}`);
    }
  },

  async deleteGoal(uid: string, goalId: string): Promise<void> {
    try {
      const docRef = doc(db, 'users', uid, 'goals', goalId);
      await deleteDoc(docRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${uid}/goals/${goalId}`);
    }
  }
};
