import { create } from 'zustand';
import type { WalletState, MembershipPlan, Transaction } from '@/types';
import api from '@/lib/api';

// Shapes of the records returned by /portal/me/memberships and /portal/me/redemptions
// (only the fields used here)
type MembershipRecord = {
  _id: string;
  status?: string;
  walletBalance?: number;
  startDate: string;
  planId?: { name?: string; price?: number } | null;
};

type RedemptionRecord = {
  _id: string;
  deductedAmount: number;
  planName?: string;
  redeemedAt: string;
  serviceId?: { name?: string } | null;
};

// Accepts `[...]` or `{ data: [...] }`; anything else (e.g. unreadable data) becomes []
const toArray = <T>(payload: unknown): T[] => {
  if (Array.isArray(payload)) return payload as T[];
  const inner = (payload as { data?: unknown } | null)?.data;
  return Array.isArray(inner) ? (inner as T[]) : [];
};
  
export const useWalletStore = create<WalletState>((set) => ({
  balance: 0,
  transactions: [],
  activePlanName: 'No Active Plan',
  
  // Fetch wallet data from memberships and redemptions
  fetchWallet: async () => {
    try {
      // 1. Fetch Memberships
      const membershipsRes = await api.get('/portal/me/memberships');
      const memberships = toArray<MembershipRecord>(membershipsRes.data);
      // console.log('Fetched Memberships:', memberships);
      
      // Calculate total balance from active memberships
      const totalBalance = memberships.reduce((acc: number, m) => 
        m.status === 'Active' ? acc + (m.walletBalance || 0) : acc, 0
      );

      // 2. Fetch Redemptions (Transactions)
      const redemptionsRes = await api.get('/portal/me/redemptions');
      const redemptions = toArray<RedemptionRecord>(redemptionsRes.data);
      // console.log('Fetched Redemptions:', redemptions);

      const transactions: Transaction[] = redemptions.map((r) => ({
        id: r._id,
        type: 'DEBIT',
        amount: r.deductedAmount,
        description: `Service: ${r.serviceId?.name || 'Redemption'} (${r.planName})`,
        date: r.redeemedAt,
        status: 'COMPLETED'
      }));

      // 3. Add Credits (from memberships)
      const credits: Transaction[] = memberships.map((m) => ({
        id: `credit_${m._id}`,
        type: 'CREDIT',
        amount: m.planId?.price || 0,
        description: `Membership Activated: ${m.planId?.name}`,
        date: m.startDate,
        status: 'COMPLETED'
      }));

      // Combine and sort by date
      const allTransactions = [...transactions, ...credits].sort((a, b) => 
        new Date(b.date).getTime() - new Date(a.date).getTime()
      );

      // Find most recent active membership
      const activeMembership = memberships
        .filter((m) => m.status === 'Active')
        .sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime())[0];

      set({ 
        balance: totalBalance,
        transactions: allTransactions,
        activePlanName: activeMembership?.planId?.name || 'No Active Plan'
      });
    } catch (error) {
      console.error('Failed to fetch wallet data:', error);
    }
  },
  
  addMoney: (amount: number) => {
    const newTransaction: Transaction = {
      id: `tr_${Date.now()}`,
      type: 'CREDIT',
      amount,
      description: 'Wallet Top-up',
      date: new Date().toISOString(),
      status: 'COMPLETED',
    };
    set((state) => ({
      balance: state.balance + amount,
      transactions: [newTransaction, ...state.transactions],
    }));
  },
  purchasePlan: (plan: MembershipPlan) => {
    const newTransaction: Transaction = {
      id: `tr_${Date.now()}`,
      type: 'DEBIT',
      amount: plan.price,
      description: `Membership Purchase: ${plan.name}`,
      date: new Date().toISOString(),
      status: 'COMPLETED',
    };
    set((state) => ({
      balance: state.balance - plan.price,
      transactions: [newTransaction, ...state.transactions],
    }));
  },
}));
