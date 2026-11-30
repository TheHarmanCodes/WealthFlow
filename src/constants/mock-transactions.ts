import {
  ShoppingBag,
  Utensils,
  Car,
  Wifi,
  Film,
  TrendingUp,
  Landmark,
  Coffee,
  Dumbbell,
  Plane,
  Monitor,
  Heart,
  type LucideIcon,
} from "lucide-react-native";

export type TransactionType = "income" | "expense";
export type TransactionStatus = "completed" | "pending";
export type CategoryTheme =
  | "blue"
  | "green"
  | "red"
  | "purple"
  | "orange"
  | "teal";

export interface MockTransaction {
  id: string;
  merchant: string;
  Icon: LucideIcon;
  amount: number; // positive for income, negative for expense
  category: string;
  categoryTheme: CategoryTheme;
  date: string; // ISO string
  displayDate: string;
  type: TransactionType;
  status: TransactionStatus;
  paymentMethod: string;
  notes?: string;
}

export const MOCK_TRANSACTIONS: MockTransaction[] = [
  {
    id: "1",
    merchant: "Monthly Salary",
    Icon: Landmark,
    amount: 5400,
    category: "Income",
    categoryTheme: "green",
    date: "2026-11-30T10:30:00Z",
    displayDate: "Today, 10:30 AM",
    type: "income",
    status: "completed",
    paymentMethod: "Direct Deposit",
    notes: "November payroll",
  },
  {
    id: "2",
    merchant: "Whole Foods Market",
    Icon: ShoppingBag,
    amount: -142.5,
    category: "Groceries",
    categoryTheme: "orange",
    date: "2026-11-29T16:45:00Z",
    displayDate: "Yesterday, 4:45 PM",
    type: "expense",
    status: "completed",
    paymentMethod: "Apple Card",
  },
  {
    id: "3",
    merchant: "Blue Bottle Coffee",
    Icon: Coffee,
    amount: -6.75,
    category: "Dining",
    categoryTheme: "orange",
    date: "2026-11-29T09:12:00Z",
    displayDate: "Yesterday, 9:12 AM",
    type: "expense",
    status: "completed",
    paymentMethod: "Apple Pay",
  },
  {
    id: "4",
    merchant: "Uber Ride",
    Icon: Car,
    amount: -24.8,
    category: "Transport",
    categoryTheme: "blue",
    date: "2026-11-27T18:30:00Z",
    displayDate: "Nov 27, 6:30 PM",
    type: "expense",
    status: "completed",
    paymentMethod: "Visa •• 4211",
  },
  {
    id: "5",
    merchant: "Stock Dividend",
    Icon: TrendingUp,
    amount: 85.2,
    category: "Investment",
    categoryTheme: "green",
    date: "2026-11-26T12:00:00Z",
    displayDate: "Nov 26, 12:00 PM",
    type: "income",
    status: "completed",
    paymentMethod: "Brokerage Account",
    notes: "AAPL quarterly dividend",
  },
  {
    id: "6",
    merchant: "Netflix",
    Icon: Film,
    amount: -19.99,
    category: "Entertainment",
    categoryTheme: "red",
    date: "2026-11-25T07:00:00Z",
    displayDate: "Nov 25",
    type: "expense",
    status: "completed",
    paymentMethod: "Apple Card",
  },
  {
    id: "7",
    merchant: "High-Speed Internet",
    Icon: Wifi,
    amount: -79,
    category: "Utilities",
    categoryTheme: "purple",
    date: "2026-11-24T10:00:00Z",
    displayDate: "Nov 24",
    type: "expense",
    status: "completed",
    paymentMethod: "Bank Transfer",
  },
  {
    id: "8",
    merchant: "Gym Membership",
    Icon: Dumbbell,
    amount: -65,
    category: "Health",
    categoryTheme: "teal",
    date: "2026-11-23T08:00:00Z",
    displayDate: "Nov 23",
    type: "expense",
    status: "completed",
    paymentMethod: "Visa •• 4211",
  },
  {
    id: "9",
    merchant: "Freelance Design",
    Icon: Monitor,
    amount: 850,
    category: "Income",
    categoryTheme: "green",
    date: "2026-11-20T15:00:00Z",
    displayDate: "Nov 20",
    type: "income",
    status: "completed",
    paymentMethod: "Bank Transfer",
    notes: "UI redesign project milestone",
  },
  {
    id: "10",
    merchant: "Dinner – Nobu",
    Icon: Utensils,
    amount: -186,
    category: "Dining",
    categoryTheme: "orange",
    date: "2026-11-18T20:30:00Z",
    displayDate: "Nov 18",
    type: "expense",
    status: "completed",
    paymentMethod: "Apple Card",
  },
  {
    id: "11",
    merchant: "United Airlines",
    Icon: Plane,
    amount: -420,
    category: "Travel",
    categoryTheme: "blue",
    date: "2026-11-15T06:00:00Z",
    displayDate: "Nov 15",
    type: "expense",
    status: "completed",
    paymentMethod: "Visa •• 4211",
    notes: "NYC round trip",
  },
  {
    id: "12",
    merchant: "Health Insurance",
    Icon: Heart,
    amount: -210,
    category: "Insurance",
    categoryTheme: "red",
    date: "2026-11-10T09:00:00Z",
    displayDate: "Nov 10",
    type: "expense",
    status: "completed",
    paymentMethod: "Bank Transfer",
  },
];

// ── Derived summary helpers ───────────────────────────────────────────────────

export const TOTAL_INCOME = MOCK_TRANSACTIONS.filter(
  (t) => t.type === "income",
).reduce((sum, t) => sum + t.amount, 0);

export const TOTAL_EXPENSES = MOCK_TRANSACTIONS.filter(
  (t) => t.type === "expense",
).reduce((sum, t) => sum + Math.abs(t.amount), 0);

export const NET_CASHFLOW = TOTAL_INCOME - TOTAL_EXPENSES;

export const TOTAL_BALANCE = 48924.5; // mock account balance

// Prior month comparison (mock)
export const PRIOR_INCOME = 5100;
export const PRIOR_EXPENSES = 1230;

export function formatCurrency(
  amount: number,
  compact = false,
): { dollars: string; cents: string; sign: string } {
  const abs = Math.abs(amount);
  const sign = amount >= 0 ? "" : "-";
  if (compact && abs >= 1000) {
    const k = abs / 1000;
    return {
      sign,
      dollars: `$${k % 1 === 0 ? k.toFixed(0) : k.toFixed(1)}K`,
      cents: "",
    };
  }
  const str = abs.toFixed(2);
  const [d, c] = str.split(".");
  return {
    sign,
    dollars: `$${Number(d).toLocaleString("en-US")}`,
    cents: `.${c}`,
  };
}

export function pctChange(current: number, prior: number): number {
  if (prior === 0) return 0;
  return Math.round(((current - prior) / prior) * 100 * 10) / 10;
}
