import AsyncStorage from '@react-native-async-storage/async-storage';
import { Transaction, LaborPayment, Worker, Plugin, MaterialEstimate } from '@/types';

// ---------------------------------------------------------------------------
// Write queue: every read-modify-write runs one at a time so quick successive
// saves (e.g. marking several payments paid) can never overwrite each other.
// ---------------------------------------------------------------------------
let writeQueue: Promise<unknown> = Promise.resolve();
function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = writeQueue.then(task, task);
  writeQueue = run.catch(() => undefined);
  return run;
}

// ---------------------------------------------------------------------------
// Date helpers. Dates are stored as plain 'YYYY-MM-DD' strings and are always
// built/parsed in LOCAL time (the old toISOString() approach shifted dates by
// a day in timezones ahead of UTC, such as Bangladesh).
// ---------------------------------------------------------------------------
export function toDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  if (!y || !m || !d) return new Date(key);
  return new Date(y, m - 1, d);
}

export function isValidDateKey(key: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const d = parseDateKey(key);
  return !isNaN(d.getTime()) && toDateKey(d) === key;
}

export function addDays(key: string, days: number): string {
  const d = parseDateKey(key);
  d.setDate(d.getDate() + days);
  return toDateKey(d);
}

const KEYS = {
  TRANSACTIONS: '@buildledger_transactions',
  LABOR_PAYMENTS: '@buildledger_labor_payments',
  WORKERS: '@buildledger_workers',
  PLUGINS: '@buildledger_plugins',
  SETTINGS: '@buildledger_settings',
  MATERIAL_ESTIMATES: '@buildledger_material_estimates',
};

export async function getTransactions(): Promise<Transaction[]> {
  try {
    const data = await AsyncStorage.getItem(KEYS.TRANSACTIONS);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('Error getting transactions:', error);
    return [];
  }
}

async function upsertTransactionRaw(transaction: Transaction): Promise<void> {
  const transactions = await getTransactions();
  const index = transactions.findIndex(t => t.id === transaction.id);
  if (index >= 0) {
    transactions[index] = transaction;
  } else {
    transactions.unshift(transaction);
  }
  await AsyncStorage.setItem(KEYS.TRANSACTIONS, JSON.stringify(transactions));
}

async function removeTransactionRaw(id: string): Promise<void> {
  const transactions = await getTransactions();
  await AsyncStorage.setItem(
    KEYS.TRANSACTIONS,
    JSON.stringify(transactions.filter(t => t.id !== id))
  );
}

export function saveTransaction(transaction: Transaction): Promise<void> {
  return enqueue(async () => {
    try {
      const transactions = await getTransactions();
      const index = transactions.findIndex(t => t.id === transaction.id);
      if (index >= 0) {
        transactions[index] = transaction;
      } else {
        transactions.unshift(transaction);
      }
      await AsyncStorage.setItem(KEYS.TRANSACTIONS, JSON.stringify(transactions));
    } catch (error) {
      console.error('Error saving transaction:', error);
      throw error;
    }
  });
}

export function deleteTransaction(id: string): Promise<void> {
  return enqueue(async () => {
    try {
      const transactions = await getTransactions();
      const filtered = transactions.filter(t => t.id !== id);
      await AsyncStorage.setItem(KEYS.TRANSACTIONS, JSON.stringify(filtered));
    } catch (error) {
      console.error('Error deleting transaction:', error);
      throw error;
    }
  });
}

export async function getLaborPayments(): Promise<LaborPayment[]> {
  try {
    const data = await AsyncStorage.getItem(KEYS.LABOR_PAYMENTS);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('Error getting labor payments:', error);
    return [];
  }
}

export function saveLaborPayment(payment: LaborPayment): Promise<void> {
  return enqueue(async () => {
    try {
      const payments = await getLaborPayments();
      const index = payments.findIndex(p => p.id === payment.id);
      if (index >= 0) {
        payments[index] = payment;
      } else {
        payments.unshift(payment);
      }
      await AsyncStorage.setItem(KEYS.LABOR_PAYMENTS, JSON.stringify(payments));
    
      if (payment.isPaid) {
        const totalHours = payment.regularHours + payment.overtimeHours;
        await upsertTransactionRaw({
          id: `labor_${payment.id}`,
          type: 'expense',
          amount: payment.totalAmount,
          category: 'labor',
          description: `Salary: ${payment.workerName} (${payment.daysWorked}d, ${totalHours}hrs)`,
          date: payment.weekStart,
          createdAt: new Date().toISOString(),
        });
      } else {
        // Marked unpaid again -> remove the expense that was auto-created.
        await removeTransactionRaw(`labor_${payment.id}`);
      }
    } catch (error) {
      console.error('Error saving labor payment:', error);
      throw error;
    }
  });
}

export function deleteLaborPayment(id: string): Promise<void> {
  return enqueue(async () => {
    try {
      const payments = await getLaborPayments();
      const filtered = payments.filter(p => p.id !== id);
      await AsyncStorage.setItem(KEYS.LABOR_PAYMENTS, JSON.stringify(filtered));
      await removeTransactionRaw(`labor_${id}`);
    } catch (error) {
      console.error('Error deleting labor payment:', error);
      throw error;
    }
  });
}

export async function getWorkers(): Promise<Worker[]> {
  try {
    const data = await AsyncStorage.getItem(KEYS.WORKERS);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('Error getting workers:', error);
    return [];
  }
}

export function saveWorker(worker: Worker): Promise<void> {
  return enqueue(async () => {
    try {
      const workers = await getWorkers();
      const index = workers.findIndex(w => w.id === worker.id);
      if (index >= 0) {
        workers[index] = worker;
      } else {
        workers.push(worker);
      }
      await AsyncStorage.setItem(KEYS.WORKERS, JSON.stringify(workers));
    } catch (error) {
      console.error('Error saving worker:', error);
      throw error;
    }
  });
}

export function deleteWorker(id: string): Promise<void> {
  return enqueue(async () => {
    try {
      const workers = await getWorkers();
      const filtered = workers.filter(w => w.id !== id);
      await AsyncStorage.setItem(KEYS.WORKERS, JSON.stringify(filtered));
    } catch (error) {
      console.error('Error deleting worker:', error);
      throw error;
    }
  });
}

export async function getPlugins(): Promise<Plugin[]> {
  try {
    const data = await AsyncStorage.getItem(KEYS.PLUGINS);
    if (data) {
      return JSON.parse(data);
    }
    return getDefaultPlugins();
  } catch (error) {
    console.error('Error getting plugins:', error);
    return getDefaultPlugins();
  }
}

export function savePlugin(plugin: Plugin): Promise<void> {
  return enqueue(async () => {
    try {
      const plugins = await getPlugins();
      const index = plugins.findIndex(p => p.id === plugin.id);
      if (index >= 0) {
        plugins[index] = plugin;
      } else {
        plugins.push(plugin);
      }
      await AsyncStorage.setItem(KEYS.PLUGINS, JSON.stringify(plugins));
    } catch (error) {
      console.error('Error saving plugin:', error);
      throw error;
    }
  });
}

export async function getMaterialEstimates(): Promise<MaterialEstimate[]> {
  try {
    const data = await AsyncStorage.getItem(KEYS.MATERIAL_ESTIMATES);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('Error getting material estimates:', error);
    return [];
  }
}

export function saveMaterialEstimate(estimate: MaterialEstimate): Promise<void> {
  return enqueue(async () => {
    try {
      const estimates = await getMaterialEstimates();
      const index = estimates.findIndex(e => e.id === estimate.id);
      if (index >= 0) {
        estimates[index] = estimate;
      } else {
        estimates.unshift(estimate);
      }
      await AsyncStorage.setItem(KEYS.MATERIAL_ESTIMATES, JSON.stringify(estimates));
    } catch (error) {
      console.error('Error saving material estimate:', error);
      throw error;
    }
  });
}

export function deleteMaterialEstimate(id: string): Promise<void> {
  return enqueue(async () => {
    try {
      const estimates = await getMaterialEstimates();
      const filtered = estimates.filter(e => e.id !== id);
      await AsyncStorage.setItem(KEYS.MATERIAL_ESTIMATES, JSON.stringify(filtered));
    } catch (error) {
      console.error('Error deleting material estimate:', error);
      throw error;
    }
  });
}

export function calculateMaterials(areaSqFt: number, floors: number = 1): {
  cement: number;
  sand: number;
  bricks: number;
  steel: number;
  aggregate: number;
} {
  const totalArea = areaSqFt * floors;
  return {
    cement: Math.ceil(totalArea * 0.4),
    sand: Math.ceil(totalArea * 0.816),
    bricks: Math.ceil(totalArea * 8),
    steel: Math.ceil(totalArea * 4),
    aggregate: Math.ceil(totalArea * 0.608),
  };
}

function getDefaultPlugins(): Plugin[] {
  return [
    {
      id: 'invoice-generator',
      name: 'Invoice Generator',
      description: 'Create and send professional invoices to clients',
      version: '1.0.0',
      icon: 'file-text',
      isInstalled: false,
      isEnabled: false,
      author: 'BuildLedger Team',
    },
    {
      id: 'project-tracker',
      name: 'Project Tracker',
      description: 'Track expenses and income by construction project',
      version: '1.0.0',
      icon: 'folder',
      isInstalled: false,
      isEnabled: false,
      author: 'BuildLedger Team',
    },
    {
      id: 'tax-calculator',
      name: 'Tax Calculator',
      description: 'Estimate taxes and generate tax reports',
      version: '1.0.0',
      icon: 'percent',
      isInstalled: false,
      isEnabled: false,
      author: 'BuildLedger Team',
    },
    {
      id: 'receipt-scanner',
      name: 'Receipt Scanner',
      description: 'Scan receipts and auto-create expense entries',
      version: '1.0.0',
      icon: 'camera',
      isInstalled: false,
      isEnabled: false,
      author: 'BuildLedger Team',
    },
    {
      id: 'budget-planner',
      name: 'Budget Planner',
      description: 'Set budgets and get alerts when exceeding limits',
      version: '1.0.0',
      icon: 'pie-chart',
      isInstalled: false,
      isEnabled: false,
      author: 'BuildLedger Team',
    },
    {
      id: 'export-reports',
      name: 'Export Reports',
      description: 'Export financial data to PDF or Excel',
      version: '1.0.0',
      icon: 'download',
      isInstalled: false,
      isEnabled: false,
      author: 'BuildLedger Team',
    },
  ];
}

export function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

export function getWeekStart(date: Date = new Date()): string {
  // Weeks run Monday -> Sunday.
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay();
  d.setDate(d.getDate() - (day === 0 ? 6 : day - 1));
  return toDateKey(d);
}

export function getWeekEnd(weekStart: string): string {
  return addDays(weekStart, 6);
}

export function formatCurrency(amount: number): string {
  return '\u09F3' + new Intl.NumberFormat('en-BD', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(dateString: string): string {
  const date = parseDateKey(dateString);
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatWeekRange(weekStart: string): string {
  const start = parseDateKey(weekStart);
  const end = parseDateKey(getWeekEnd(weekStart));

  const startStr = start.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  const endStr = end.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  
  return `${startStr} - ${endStr}`;
}

// ---------------------------------------------------------------------------
// Period filtering shared by Dashboard and Reports
// ---------------------------------------------------------------------------
export function getPeriodStart(period: 'week' | 'month' | 'year', now: Date = new Date()): Date {
  if (period === 'week') {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    d.setDate(d.getDate() - 6); // today + previous 6 days
    return d;
  }
  if (period === 'month') return new Date(now.getFullYear(), now.getMonth(), 1);
  return new Date(now.getFullYear(), 0, 1);
}

export function isInPeriod(dateKey: string, period: 'week' | 'month' | 'year'): boolean {
  return parseDateKey(dateKey) >= getPeriodStart(period);
}

// ---------------------------------------------------------------------------
// Export / backup / restore
// ---------------------------------------------------------------------------
function csvCell(value: string | number): string {
  const text = String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export async function buildTransactionsCsv(): Promise<string> {
  const transactions = (await getTransactions())
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date));
  const rows = [['Date', 'Type', 'Category', 'Description', 'Amount (BDT)']];
  for (const t of transactions) {
    rows.push([t.date, t.type, t.category, t.description, String(t.amount)]);
  }
  // BOM so Excel opens UTF-8 (Bangla text, ৳) correctly.
  return '\uFEFF' + rows.map(r => r.map(csvCell).join(',')).join('\r\n');
}

export const BACKUP_VERSION = 1;

export async function buildBackupJson(): Promise<string> {
  const [transactions, laborPayments, workers, plugins, materialEstimates] = await Promise.all([
    getTransactions(),
    getLaborPayments(),
    getWorkers(),
    getPlugins(),
    getMaterialEstimates(),
  ]);
  return JSON.stringify(
    {
      app: 'buildledger',
      version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      data: { transactions, laborPayments, workers, plugins, materialEstimates },
    },
    null,
    2
  );
}

export async function restoreBackupJson(json: string): Promise<{ transactions: number; payments: number; workers: number }> {
  let parsed: any;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('This file is not a valid BuildLedger backup.');
  }
  if (parsed?.app !== 'buildledger' || !parsed?.data) {
    throw new Error('This file is not a valid BuildLedger backup.');
  }
  const { transactions, laborPayments, workers, plugins, materialEstimates } = parsed.data;
  const arr = (v: unknown) => (Array.isArray(v) ? v : []);

  await enqueue(async () => {
    await AsyncStorage.multiSet([
      [KEYS.TRANSACTIONS, JSON.stringify(arr(transactions))],
      [KEYS.LABOR_PAYMENTS, JSON.stringify(arr(laborPayments))],
      [KEYS.WORKERS, JSON.stringify(arr(workers))],
      [KEYS.PLUGINS, JSON.stringify(arr(plugins))],
      [KEYS.MATERIAL_ESTIMATES, JSON.stringify(arr(materialEstimates))],
    ]);
  });
  return {
    transactions: arr(transactions).length,
    payments: arr(laborPayments).length,
    workers: arr(workers).length,
  };
}

/** Deletes only BuildLedger's own data (never other AsyncStorage keys). */
export function clearAllData(): Promise<void> {
  return enqueue(async () => {
    await AsyncStorage.multiRemove(Object.values(KEYS));
  });
}
