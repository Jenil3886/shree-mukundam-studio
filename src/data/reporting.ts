export type Project = {
  estimate?: number | null;
  estimatedGross?: number | null;
  id: string;
  name: string;
  kind: string;
  client: string;
  date: string;
  value: number | null;
  original: number | null;
  cancelled: boolean;
  billed: number;
  invoice?: string;
  invoiceDate: string;
  paid: number;
  due: number;
  credit: number;
  receivable: number;
  extra: number;
  discount: number;
  vendor: number;
  incurred: number;
  committed: number;
  projected: number | null;
  profit: number | null;
  teamDue: number;
  cash: number;
  reasons: string[];
};
export type Report = {
  projects: Project[];
  cash: {
    date: string;
    project: string;
    type: string;
    label: string;
    amount: number;
  }[];
  expenses: {
    date: string;
    project: string;
    category: string;
    vendor: string;
    total: number;
    due: number;
    review: boolean;
  }[];
  costs: {
    project: string;
    id: string;
    name: string;
    role: string;
    group: string;
    earned: number;
    committed: number;
    pending: number;
    paid: number;
    due: number;
    reimbursed: number;
    review: boolean;
  }[];
};
export type FinancialTotals = {
  revenue: number;
  vendor: number;
  team: number;
  overhead: number;
  collections: number;
  cash: number;
  profit: number;
  expenses: number;
};
export type FinancialOverview = {
  series: (FinancialTotals & { period: string })[];
  totals: FinancialTotals;
  balances: { due: number; team: number; vendor: number };
  review: number;
};
export type FinancialReport = {
  report: Report;
  kind: string;
  start: string;
  end: string;
  summary: FinancialOverview & {
    balances: {
      receivable: number;
      credit: number;
      pending: number;
      teamAdvance: number;
      clientAdvance: number;
    };
    revenue: { name: string; billed: number; value: number }[];
    teamCategories: { name: string; total: number }[];
    vendorCategories: { name: string; total: number }[];
    portfolio: Project[];
    closed: Project[];
    cash: Report['cash'];
    earned: Report['costs'];
    direct: Report['expenses'];
    overhead: Report['expenses'];
    unmatched: Report['costs'];
    expenses: Report['expenses'];
  };
};
