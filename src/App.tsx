import React, { useState, useEffect, useMemo } from 'react';
import { 
  ChevronLeft, 
  ChevronRight, 
  Trash2, 
  Edit2, 
  Wallet,
  Bell,
  Calendar,
  CheckCircle2,
  AlertCircle,
  PlusCircle
} from 'lucide-react';
import { 
  PieChart, 
  Pie, 
  Cell, 
  ResponsiveContainer, 
  Tooltip,
  Legend
} from 'recharts';
import { motion, AnimatePresence } from 'motion/react';
import { 
  format, 
  addMonths, 
  subMonths, 
  startOfMonth, 
  endOfMonth, 
  isWithinInterval,
  parseISO,
  differenceInDays,
  isBefore,
  startOfDay
} from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// Utility for tailwind classes
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface Transaction {
  id: string;
  description: string;
  amount: number;
  type: 'income' | 'expense';
  date: string; // ISO string
}

interface Bill {
  id: string;
  description: string;
  amount: number;
  dueDate: string; // ISO string
  isPaid: boolean;
}

export default function App() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [activeTab, setActiveTab] = useState<'finance' | 'bills'>('finance');
  
  // Finance Form State
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [type, setType] = useState<'income' | 'expense'>('income');
  const [editingId, setEditingId] = useState<string | null>(null);

  // Bill Form State
  const [billDescription, setBillDescription] = useState('');
  const [billAmount, setBillAmount] = useState('');
  const [billDueDate, setBillDueDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [editingBillId, setEditingBillId] = useState<string | null>(null);
  const [billSearch, setBillSearch] = useState('');
  const [billFilter, setBillFilter] = useState<'all' | 'pending' | 'paid'>('all');

  // Load from localStorage on mount
  useEffect(() => {
    const savedTransactions = localStorage.getItem('finance_transactions');
    const savedBills = localStorage.getItem('finance_bills');
    
    if (savedTransactions) {
      try {
        setTransactions(JSON.parse(savedTransactions));
      } catch (e) {
        console.error('Failed to load transactions', e);
      }
    } else {
      // Sample data
      const sampleTransactions: Transaction[] = [
        {
          id: crypto.randomUUID(),
          description: 'Pagamento',
          amount: 2400,
          type: 'income',
          date: new Date().toISOString()
        },
        {
          id: crypto.randomUUID(),
          description: 'Combustível',
          amount: 500,
          type: 'expense',
          date: new Date().toISOString()
        }
      ];
      setTransactions(sampleTransactions);
    }

    if (savedBills) {
      try {
        setBills(JSON.parse(savedBills));
      } catch (e) {
        console.error('Failed to load bills', e);
      }
    }
  }, []);

  // Save to localStorage on change
  useEffect(() => {
    localStorage.setItem('finance_transactions', JSON.stringify(transactions));
  }, [transactions]);

  useEffect(() => {
    localStorage.setItem('finance_bills', JSON.stringify(bills));
  }, [bills]);

  const currentMonthTransactions = useMemo(() => {
    const start = startOfMonth(currentDate);
    const end = endOfMonth(currentDate);
    return transactions.filter(t => {
      const tDate = parseISO(t.date);
      return isWithinInterval(tDate, { start, end });
    });
  }, [transactions, currentDate]);

  const totals = useMemo(() => {
    const income = currentMonthTransactions
      .filter(t => t.type === 'income')
      .reduce((acc, t) => acc + t.amount, 0);
    const expense = currentMonthTransactions
      .filter(t => t.type === 'expense')
      .reduce((acc, t) => acc + t.amount, 0);
    return {
      income,
      expense,
      balance: income - expense
    };
  }, [currentMonthTransactions]);

  const chartData = [
    { name: 'Entradas', value: totals.income, color: '#22c55e' },
    { name: 'Saídas', value: totals.expense, color: '#ef4444' }
  ].filter(d => d.value > 0);

  const handleAddTransaction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description || !amount) return;

    const numAmount = Math.abs(parseFloat(amount.replace(',', '.')));
    if (isNaN(numAmount)) return;

    if (editingId) {
      setTransactions(prev => prev.map(t => 
        t.id === editingId 
          ? { ...t, description, amount: numAmount, type } 
          : t
      ));
      setEditingId(null);
    } else {
      const newTransaction: Transaction = {
        id: crypto.randomUUID(),
        description,
        amount: numAmount,
        type,
        date: currentDate.toISOString()
      };
      setTransactions(prev => [newTransaction, ...prev]);
    }

    setDescription('');
    setAmount('');
    setType('income');
  };

  const handleEdit = (t: Transaction) => {
    setEditingId(t.id);
    setDescription(t.description);
    setAmount(t.amount.toString());
    setType(t.type);
  };

  const handleDelete = (id: string) => {
    setTransactions(prev => prev.filter(t => t.id !== id));
  };

  const handleAddBill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!billDescription || !billAmount || !billDueDate) return;

    const numAmount = Math.abs(parseFloat(billAmount.replace(',', '.')));
    if (isNaN(numAmount)) return;

    if (editingBillId) {
      setBills(prev => prev.map(b => 
        b.id === editingBillId 
          ? { ...b, description: billDescription, amount: numAmount, dueDate: billDueDate } 
          : b
      ));
      setEditingBillId(null);
    } else {
      const newBill: Bill = {
        id: crypto.randomUUID(),
        description: billDescription,
        amount: numAmount,
        dueDate: billDueDate,
        isPaid: false
      };
      setBills(prev => [newBill, ...prev]);
    }

    setBillDescription('');
    setBillAmount('');
    setBillDueDate(format(new Date(), 'yyyy-MM-dd'));
  };

  const handlePayBill = (bill: Bill) => {
    // Add to transactions
    const newTransaction: Transaction = {
      id: crypto.randomUUID(),
      description: `Pagamento: ${bill.description}`,
      amount: bill.amount,
      type: 'expense',
      date: new Date().toISOString()
    };
    setTransactions(prev => [newTransaction, ...prev]);
    
    // Mark as paid
    setBills(prev => prev.map(b => b.id === bill.id ? { ...b, isPaid: true } : b));
  };

  const handleDeleteBill = (id: string) => {
    setBills(prev => prev.filter(b => b.id !== id));
  };

  const handleUnpayBill = (billId: string) => {
    setBills(prev => prev.map(b => b.id === billId ? { ...b, isPaid: false } : b));
    // Note: We don't automatically remove the transaction because it might have been edited.
    // The user can delete the transaction manually if needed.
  };

  const billTotals = useMemo(() => {
    const today = startOfDay(new Date());
    const pending = bills.filter(b => !b.isPaid).reduce((acc, b) => acc + b.amount, 0);
    const paid = bills.filter(b => b.isPaid).reduce((acc, b) => acc + b.amount, 0);
    const overdue = bills.filter(b => !b.isPaid && isBefore(parseISO(b.dueDate), today))
      .reduce((acc, b) => acc + b.amount, 0);
    return { pending, paid, overdue };
  }, [bills]);

  const filteredBills = useMemo(() => {
    return bills.filter(b => {
      const matchesSearch = b.description.toLowerCase().includes(billSearch.toLowerCase());
      const matchesFilter = 
        billFilter === 'all' ? true :
        billFilter === 'pending' ? !b.isPaid :
        b.isPaid;
      return matchesSearch && matchesFilter;
    }).sort((a, b) => {
      if (a.isPaid === b.isPaid) {
        return parseISO(a.dueDate).getTime() - parseISO(b.dueDate).getTime();
      }
      return a.isPaid ? 1 : -1;
    });
  }, [bills, billSearch, billFilter]);

  const upcomingBills = useMemo(() => {
    const today = startOfDay(new Date());
    return bills.filter(b => {
      if (b.isPaid) return false;
      const due = parseISO(b.dueDate);
      const diff = differenceInDays(due, today);
      return diff <= 3; // Notify if due in 3 days or less
    }).sort((a, b) => parseISO(a.dueDate).getTime() - parseISO(b.dueDate).getTime());
  }, [bills]);

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(value);
  };

  const nextMonth = () => setCurrentDate(prev => addMonths(prev, 1));
  const prevMonth = () => setCurrentDate(prev => subMonths(prev, 1));

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 font-sans p-4 md:p-8">
      <div className="max-w-5xl mx-auto space-y-8">
        
        {/* Notifications Banner */}
        {upcomingBills.length > 0 && (
          <div className="bg-amber-50 border-l-4 border-amber-400 p-4 rounded-r-xl shadow-sm animate-in fade-in slide-in-from-top-4 duration-500">
            <div className="flex items-start">
              <div className="flex-shrink-0">
                <Bell className="h-5 w-5 text-amber-400" />
              </div>
              <div className="ml-3 flex-1">
                <p className="text-sm text-amber-700 font-bold">
                  Lembrete de Contas a Pagar
                </p>
                <div className="mt-2 text-sm text-amber-600 space-y-1">
                  {upcomingBills.map(bill => {
                    const diff = differenceInDays(parseISO(bill.dueDate), startOfDay(new Date()));
                    let statusText = '';
                    if (diff < 0) statusText = 'Vencida!';
                    else if (diff === 0) statusText = 'Vence hoje!';
                    else statusText = `Vence em ${diff} ${diff === 1 ? 'dia' : 'dias'}`;

                    return (
                      <div key={bill.id} className="flex justify-between items-center">
                        <span>{bill.description} - {formatCurrency(bill.amount)}</span>
                        <span className={cn("font-bold px-2 py-0.5 rounded-full text-[10px] uppercase", 
                          diff < 0 ? "bg-red-100 text-red-600" : "bg-amber-100 text-amber-600"
                        )}>
                          {statusText}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="ml-auto pl-3">
                <button 
                  onClick={() => setActiveTab('bills')}
                  className="text-amber-700 hover:text-amber-800 text-xs font-bold underline"
                >
                  Ver todas
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Tab Navigation */}
        <div className="flex bg-white p-1 rounded-xl shadow-sm border border-gray-100 w-fit mx-auto">
          <button 
            onClick={() => setActiveTab('finance')}
            className={cn(
              "px-6 py-2 rounded-lg text-sm font-bold transition-all flex items-center space-x-2",
              activeTab === 'finance' ? "bg-[#2c3e50] text-white shadow-md" : "text-gray-500 hover:bg-gray-50"
            )}
          >
            <Wallet className="w-4 h-4" />
            <span>Controle Financeiro</span>
          </button>
          <button 
            onClick={() => setActiveTab('bills')}
            className={cn(
              "px-6 py-2 rounded-lg text-sm font-bold transition-all flex items-center space-x-2",
              activeTab === 'bills' ? "bg-[#2c3e50] text-white shadow-md" : "text-gray-500 hover:bg-gray-50"
            )}
          >
            <Calendar className="w-4 h-4" />
            <span>Contas a Pagar</span>
            {upcomingBills.length > 0 && (
              <span className="bg-red-500 text-white text-[10px] w-4 h-4 flex items-center justify-center rounded-full ml-1">
                {upcomingBills.length}
              </span>
            )}
          </button>
        </div>

        {activeTab === 'finance' ? (
          <motion.div 
            key="finance-tab"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-8"
          >
            {/* Header / Month Navigation */}
            <header className="bg-[#2c3e50] text-white rounded-xl p-4 flex items-center justify-between shadow-lg">
              <button 
                onClick={prevMonth}
                className="p-2 hover:bg-white/10 rounded-full transition-colors"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
              <h1 className="text-xl font-bold capitalize">
                {format(currentDate, 'MMMM yyyy', { locale: ptBR })}
              </h1>
              <button 
                onClick={nextMonth}
                className="p-2 hover:bg-white/10 rounded-full transition-colors"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </header>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-green-500 text-white p-6 rounded-xl shadow-md flex flex-col items-center justify-center space-y-2">
                <span className="text-xs font-bold uppercase tracking-wider opacity-80">Entradas</span>
                <span className="text-2xl font-black">{formatCurrency(totals.income)}</span>
              </div>
              <div className="bg-red-500 text-white p-6 rounded-xl shadow-md flex flex-col items-center justify-center space-y-2">
                <span className="text-xs font-bold uppercase tracking-wider opacity-80">Saídas</span>
                <span className="text-2xl font-black">{formatCurrency(totals.expense)}</span>
              </div>
              <div className="bg-[#1a252f] text-white p-6 rounded-xl shadow-md flex flex-col items-center justify-center space-y-2">
                <span className="text-xs font-bold uppercase tracking-wider opacity-80">Saldo</span>
                <span className="text-2xl font-black">{formatCurrency(totals.balance)}</span>
              </div>
            </div>

            {/* Main Content: Form and Chart */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
              
              {/* Form */}
              <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 space-y-4">
                <form onSubmit={handleAddTransaction} className="space-y-4">
                  <div>
                    <input 
                      type="text" 
                      placeholder="Descrição"
                      value={description}
                      onChange={e => setDescription(e.target.value)}
                      className="w-full p-3 rounded-lg border border-gray-200 focus:ring-2 focus:ring-[#2c3e50] focus:border-transparent outline-none transition-all"
                      required
                    />
                  </div>
                  <div>
                    <input 
                      type="text" 
                      placeholder="Valor R$"
                      value={amount}
                      onChange={e => setAmount(e.target.value)}
                      className="w-full p-3 rounded-lg border border-gray-200 focus:ring-2 focus:ring-[#2c3e50] focus:border-transparent outline-none transition-all"
                      required
                    />
                  </div>
                  <div>
                    <select 
                      value={type}
                      onChange={e => setType(e.target.value as 'income' | 'expense')}
                      className="w-full p-3 rounded-lg border border-gray-200 focus:ring-2 focus:ring-[#2c3e50] focus:border-transparent outline-none transition-all bg-white"
                    >
                      <option value="income">Receita (+)</option>
                      <option value="expense">Despesa (-)</option>
                    </select>
                  </div>
                  <button 
                    type="submit"
                    className="w-full bg-[#2c3e50] text-white font-bold py-3 rounded-lg hover:bg-[#1a252f] transition-colors shadow-md active:scale-[0.98]"
                  >
                    {editingId ? 'Atualizar no Mês' : 'Salvar no Mês'}
                  </button>
                  {editingId && (
                    <button 
                      type="button"
                      onClick={() => {
                        setEditingId(null);
                        setDescription('');
                        setAmount('');
                        setType('income');
                      }}
                      className="w-full text-gray-500 font-medium py-2 hover:underline"
                    >
                      Cancelar Edição
                    </button>
                  )}
                </form>
              </div>

              {/* Chart */}
              <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 h-[300px] flex items-center justify-center">
                {chartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={chartData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={100}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {chartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip 
                        formatter={(value: number) => formatCurrency(value)}
                        contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                      />
                      <Legend verticalAlign="bottom" height={36}/>
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="text-gray-400 flex flex-col items-center space-y-2">
                    <Wallet className="w-12 h-12 opacity-20" />
                    <p>Nenhum dado para exibir no gráfico</p>
                  </div>
                )}
              </div>
            </div>

            {/* Transactions List */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-bottom border-gray-100">
                      <th className="p-4 font-bold text-sm text-gray-500 uppercase tracking-wider">Descrição</th>
                      <th className="p-4 font-bold text-sm text-gray-500 uppercase tracking-wider">Valor</th>
                      <th className="p-4 font-bold text-sm text-gray-500 uppercase tracking-wider text-center">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {currentMonthTransactions.length > 0 ? (
                      currentMonthTransactions.map(t => (
                        <tr key={t.id} className="border-t border-gray-50 hover:bg-gray-50/50 transition-colors">
                          <td className="p-4 font-medium">{t.description}</td>
                          <td className={cn(
                            "p-4 font-bold",
                            t.type === 'income' ? "text-green-500" : "text-red-500"
                          )}>
                            {formatCurrency(t.amount)}
                          </td>
                          <td className="p-4">
                            <div className="flex items-center justify-center space-x-2">
                              <button 
                                onClick={() => handleEdit(t)}
                                className="p-2 text-orange-400 hover:bg-orange-50 rounded-lg transition-colors"
                                title="Editar"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button 
                                onClick={() => handleDelete(t.id)}
                                className="p-2 text-pink-300 hover:bg-pink-50 rounded-lg transition-colors"
                                title="Excluir"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={3} className="p-12 text-center text-gray-400">
                          Nenhuma transação registrada neste mês.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div 
            key="bills-tab"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-8"
          >
            {/* Bills Header */}
            <div className="bg-[#2c3e50] text-white rounded-xl p-6 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold flex items-center space-x-2">
                  <Calendar className="w-6 h-6" />
                  <span>Gerenciamento de Contas a Pagar</span>
                </h2>
                <p className="text-white/60 text-sm mt-1">Cadastre seus boletos e receba alertas de vencimento.</p>
              </div>
              <div className="flex gap-2">
                <div className="bg-white/10 px-4 py-2 rounded-lg border border-white/10">
                  <span className="text-[10px] uppercase font-bold opacity-60 block">Total Pendente</span>
                  <span className="text-lg font-black">{formatCurrency(billTotals.pending)}</span>
                </div>
                <div className="bg-red-500/20 px-4 py-2 rounded-lg border border-red-500/20">
                  <span className="text-[10px] uppercase font-bold text-red-300 block">Em Atraso</span>
                  <span className="text-lg font-black text-red-100">{formatCurrency(billTotals.overdue)}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Bill Form */}
              <div className="lg:col-span-1">
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 space-y-4 sticky top-8">
                  <h3 className="font-bold text-gray-700 flex items-center space-x-2">
                    <PlusCircle className="w-4 h-4" />
                    <span>{editingBillId ? 'Editar Conta' : 'Nova Conta'}</span>
                  </h3>
                  <form onSubmit={handleAddBill} className="space-y-4">
                    <div>
                      <label className="text-xs font-bold text-gray-400 uppercase mb-1 block">Descrição</label>
                      <input 
                        type="text" 
                        placeholder="Ex: Aluguel, Luz, Internet"
                        value={billDescription}
                        onChange={e => setBillDescription(e.target.value)}
                        className="w-full p-3 rounded-lg border border-gray-200 focus:ring-2 focus:ring-[#2c3e50] focus:border-transparent outline-none transition-all"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-gray-400 uppercase mb-1 block">Valor R$</label>
                      <input 
                        type="text" 
                        placeholder="0,00"
                        value={billAmount}
                        onChange={e => setBillAmount(e.target.value)}
                        className="w-full p-3 rounded-lg border border-gray-200 focus:ring-2 focus:ring-[#2c3e50] focus:border-transparent outline-none transition-all"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-gray-400 uppercase mb-1 block">Data de Vencimento</label>
                      <input 
                        type="date" 
                        value={billDueDate}
                        onChange={e => setBillDueDate(e.target.value)}
                        className="w-full p-3 rounded-lg border border-gray-200 focus:ring-2 focus:ring-[#2c3e50] focus:border-transparent outline-none transition-all"
                        required
                      />
                    </div>
                    <button 
                      type="submit"
                      className="w-full bg-[#2c3e50] text-white font-bold py-3 rounded-lg hover:bg-[#1a252f] transition-colors shadow-md active:scale-[0.98]"
                    >
                      {editingBillId ? 'Atualizar Conta' : 'Cadastrar Conta'}
                    </button>
                    {editingBillId && (
                      <button 
                        type="button"
                        onClick={() => {
                          setEditingBillId(null);
                          setBillDescription('');
                          setBillAmount('');
                          setBillDueDate(format(new Date(), 'yyyy-MM-dd'));
                        }}
                        className="w-full text-gray-500 font-medium py-2 hover:underline"
                      >
                        Cancelar Edição
                      </button>
                    )}
                  </form>
                </div>
              </div>

              {/* Bills List */}
              <div className="lg:col-span-2 space-y-4">
                {/* Filters and Search */}
                <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex flex-col md:flex-row gap-4 items-center">
                  <div className="relative flex-1 w-full">
                    <input 
                      type="text"
                      placeholder="Buscar conta..."
                      value={billSearch}
                      onChange={e => setBillSearch(e.target.value)}
                      className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-[#2c3e50] outline-none text-sm"
                    />
                    <Edit2 className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  </div>
                  <div className="flex bg-gray-100 p-1 rounded-lg">
                    {(['all', 'pending', 'paid'] as const).map((f) => (
                      <button
                        key={f}
                        onClick={() => setBillFilter(f)}
                        className={cn(
                          "px-4 py-1.5 rounded-md text-xs font-bold transition-all capitalize",
                          billFilter === f ? "bg-white text-[#2c3e50] shadow-sm" : "text-gray-500 hover:text-gray-700"
                        )}
                      >
                        {f === 'all' ? 'Todas' : f === 'pending' ? 'Pendentes' : 'Pagas'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                  <div className="p-4 border-b border-gray-50 flex justify-between items-center bg-gray-50/30">
                    <h3 className="font-bold text-gray-700">Listagem de Contas</h3>
                    <span className="text-xs text-gray-400 font-medium">{filteredBills.length} resultados</span>
                  </div>
                  <div className="divide-y divide-gray-50">
                    <AnimatePresence mode="popLayout">
                      {filteredBills.length > 0 ? (
                        filteredBills.map(bill => {
                          const today = startOfDay(new Date());
                          const due = parseISO(bill.dueDate);
                          const diff = differenceInDays(due, today);
                          const isOverdue = !bill.isPaid && isBefore(due, today);
                          const isUpcoming = !bill.isPaid && diff <= 3 && diff >= 0;

                          return (
                            <motion.div 
                              key={bill.id}
                              layout
                              initial={{ opacity: 0, x: -10 }}
                              animate={{ opacity: 1, x: 0 }}
                              exit={{ opacity: 0, scale: 0.95 }}
                              className={cn(
                                "p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors",
                                bill.isPaid ? "bg-gray-50/50 opacity-60" : "hover:bg-gray-50/30"
                              )}
                            >
                              <div className="flex items-start space-x-4">
                                <div className={cn(
                                  "p-3 rounded-xl",
                                  bill.isPaid ? "bg-green-100 text-green-600" : 
                                  isOverdue ? "bg-red-100 text-red-600 animate-pulse" : 
                                  isUpcoming ? "bg-amber-100 text-amber-600" : "bg-blue-100 text-blue-600"
                                )}>
                                  {bill.isPaid ? <CheckCircle2 className="w-5 h-5" /> : 
                                   isOverdue ? <AlertCircle className="w-5 h-5" /> : <Calendar className="w-5 h-5" />}
                                </div>
                                <div>
                                  <h4 className={cn("font-bold text-gray-800", bill.isPaid && "line-through")}>{bill.description}</h4>
                                  <div className="flex items-center space-x-2 mt-1">
                                    <span className="text-xs text-gray-400 font-medium">
                                      Vencimento: {format(due, 'dd/MM/yyyy')}
                                    </span>
                                    {!bill.isPaid && (
                                      <span className={cn(
                                        "text-[10px] font-black px-2 py-0.5 rounded-full uppercase",
                                        isOverdue ? "bg-red-500 text-white" : 
                                        isUpcoming ? "bg-amber-500 text-white" : "bg-blue-500 text-white"
                                      )}>
                                        {isOverdue ? 'Atrasado' : isUpcoming ? 'Próximo' : 'No Prazo'}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center justify-between md:justify-end gap-6">
                                <span className="font-black text-lg text-gray-700">
                                  {formatCurrency(bill.amount)}
                                </span>
                                <div className="flex items-center space-x-2">
                                  {bill.isPaid ? (
                                    <button 
                                      onClick={() => handleUnpayBill(bill.id)}
                                      className="bg-gray-200 text-gray-600 p-2 rounded-lg hover:bg-gray-300 transition-colors shadow-sm"
                                      title="Marcar como Pendente"
                                    >
                                      <PlusCircle className="w-4 h-4 rotate-45" />
                                    </button>
                                  ) : (
                                    <button 
                                      onClick={() => handlePayBill(bill)}
                                      className="bg-green-500 text-white p-2 rounded-lg hover:bg-green-600 transition-colors shadow-sm"
                                      title="Marcar como Pago"
                                    >
                                      <CheckCircle2 className="w-4 h-4" />
                                    </button>
                                  )}
                                  <button 
                                    onClick={() => {
                                      setEditingBillId(bill.id);
                                      setBillDescription(bill.description);
                                      setBillAmount(bill.amount.toString());
                                      setBillDueDate(bill.dueDate);
                                    }}
                                    className="p-2 text-orange-400 hover:bg-orange-50 rounded-lg transition-colors"
                                    title="Editar"
                                  >
                                    <Edit2 className="w-4 h-4" />
                                  </button>
                                  <button 
                                    onClick={() => handleDeleteBill(bill.id)}
                                    className="p-2 text-pink-300 hover:bg-pink-50 rounded-lg transition-colors"
                                    title="Excluir"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>
                            </motion.div>
                          );
                        })
                      ) : (
                        <motion.div 
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          className="p-12 text-center text-gray-400 flex flex-col items-center space-y-2"
                        >
                          <Calendar className="w-12 h-12 opacity-10" />
                          <p>Nenhuma conta encontrada.</p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}

      </div>
    </div>
  );
}
