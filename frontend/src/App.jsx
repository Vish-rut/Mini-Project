import React, { useState, useEffect } from 'react';
import { 
  Users, CreditCard, DollarSign, Activity, Plus, Trash2, Search, 
  Landmark, ArrowRightLeft, FileText, Lock, LogOut, UserPlus, CheckCircle, UserCog, Calculator
} from 'lucide-react';

const API_URL = 'http://localhost:5001/api';

const BankingDashboard = () => {
  const [currentUser, setCurrentUser] = useState(null); 
  const [loginForm, setLoginForm] = useState({ username: '', password: '' });
  const [loginError, setLoginError] = useState('');
  const [activeTab, setActiveTab] = useState('dashboard');
  
  // Data State
  const [stats, setStats] = useState({ customers: 0, aum: 0, volume: 0 });
  const [customers, setCustomers] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [beneficiaries, setBeneficiaries] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [loans, setLoans] = useState([]); 
  const [transactions, setTransactions] = useState([]); 

  // Transfer State
  const [isCustomBeneficiary, setIsCustomBeneficiary] = useState(false);

  // EMI Calculator State
  const [emi, setEmi] = useState(0);

  const fetchDashboardData = () => {
    fetch(`${API_URL}/stats`).then(res => res.json()).then(data => setStats(data)).catch(console.error);
    fetch(`${API_URL}/customers`).then(res => res.json()).then(data => { if(Array.isArray(data)) setCustomers(data); }).catch(console.error);
    fetch(`${API_URL}/accounts`).then(res => res.json()).then(data => { if(Array.isArray(data)) setAccounts(data); }).catch(console.error);
    fetch(`${API_URL}/beneficiaries`).then(res => res.json()).then(data => { if(Array.isArray(data)) setBeneficiaries(data); }).catch(console.error);
    fetch(`${API_URL}/loans`).then(res => res.json()).then(data => { if(Array.isArray(data)) setLoans(data); }).catch(console.error);
    fetch(`${API_URL}/transactions`).then(res => res.json()).then(data => { if(Array.isArray(data)) setTransactions(data); }).catch(console.error);
    
    if(currentUser?.role === 'Admin') {
        fetch(`${API_URL}/staff`).then(res => res.json()).then(data => { if(Array.isArray(data)) setStaffList(data); }).catch(console.error);
    }
  };

  useEffect(() => {
    if(currentUser) {
        fetchDashboardData();
        const intervalId = setInterval(() => fetchDashboardData(), 2000);
        return () => clearInterval(intervalId);
    }
  }, [currentUser]);

  // --- HANDLERS ---
  const handleLogin = async (e) => {
    e.preventDefault();
    try {
        const res = await fetch(`${API_URL}/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(loginForm) });
        const data = await res.json();
        if(data.success) { setCurrentUser(data.user); setLoginError(''); } else { setLoginError(data.message); }
    } catch (err) { setLoginError("Connection Failed: Ensure Backend is running on port 5001"); }
  };

  const handleLogout = () => { setCurrentUser(null); setLoginForm({ username: '', password: '' }); setActiveTab('dashboard'); };

  // CRUD Wrappers
  const createRecord = async (endpoint, data, successMsg) => {
      try {
          const res = await fetch(`${API_URL}/${endpoint}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
          if(!res.ok) { const txt = await res.text(); throw new Error(txt); }
          alert(successMsg); fetchDashboardData(); return true;
      } catch(e) { alert("❌ Error: " + e.message); return false; }
  };

  const deleteRecord = async (endpoint, id) => {
      if (currentUser.role !== 'Admin') return alert("Access Denied: Only Admins can delete.");
      
      if (confirm("Are you sure you want to delete this record? This action cannot be undone.")) {
          try {
              const res = await fetch(`${API_URL}/${endpoint}/${id}`, { method: 'DELETE' });
              
              if (!res.ok) {
                  // Try to parse error message
                  const errorText = await res.text();
                  try {
                      const errorJson = JSON.parse(errorText);
                      throw new Error(errorJson.sqlMessage || "Delete failed");
                  } catch {
                      throw new Error(errorText || "Delete failed");
                  }
              }
              
              alert("✅ Record Deleted Successfully");
              // Immediately update local state to reflect change before next poll
              if (endpoint === 'customers') setCustomers(prev => prev.filter(c => c.customer_id !== id));
              if (endpoint === 'accounts') setAccounts(prev => prev.filter(a => a.account_id !== id));
              if (endpoint === 'loans') setLoans(prev => prev.filter(l => l.loan_id !== id));
              if (endpoint === 'beneficiaries') setBeneficiaries(prev => prev.filter(b => b.beneficiary_id !== id));
              if (endpoint === 'staff') setStaffList(prev => prev.filter(s => s.staff_id !== id));
              
              fetchDashboardData(); // Trigger full refresh
          } catch (e) {
              alert("❌ Error Deleting: " + e.message);
          }
      }
  };

  // Specific Handlers
  const handleAddCustomer = (e) => {
      e.preventDefault(); const fd = new FormData(e.target);
      if(createRecord('customers', Object.fromEntries(fd), "✅ Customer Added!")) e.target.reset();
  };
  const handleAddAccount = (e) => {
      e.preventDefault(); const fd = new FormData(e.target);
      if(createRecord('accounts', Object.fromEntries(fd), "✅ Account Opened!")) e.target.reset();
  };
  const handleAddBeneficiary = (e) => {
      e.preventDefault(); const fd = new FormData(e.target);
      if(createRecord('beneficiaries', Object.fromEntries(fd), "✅ Beneficiary Saved!")) e.target.reset();
  };
  const handleAddStaff = (e) => {
      e.preventDefault(); const fd = new FormData(e.target);
      if(createRecord('staff', Object.fromEntries(fd), "✅ Staff Member Created!")) e.target.reset();
  };

  const handleApplyLoan = (e) => {
      e.preventDefault(); 
      const fd = new FormData(e.target);
      const loanData = {
          customerId: fd.get('customerId'),
          type: fd.get('type'),
          amount: parseFloat(fd.get('amount')),
          rate: parseFloat(fd.get('rate')),
          duration: parseInt(fd.get('duration'))
      };
      if(createRecord('loans', loanData, "✅ Loan Application Submitted!")) {
          e.target.reset();
          setEmi(0);
      }
  };

  const calculateEMI = (e) => {
      const form = e.target.closest('form');
      const P = parseFloat(form.amount.value) || 0;
      const R = (parseFloat(form.rate.value) || 0) / 12 / 100;
      const N = parseFloat(form.duration.value) || 0;
      if(P > 0 && R > 0 && N > 0) {
          const emiValue = (P * R * Math.pow(1 + R, N)) / (Math.pow(1 + R, N) - 1);
          setEmi(Math.round(emiValue));
      } else { setEmi(0); }
  }

  const handleTransaction = async (e) => {
    e.preventDefault(); const fd = new FormData(e.target);
    let description = "Fund Transfer";
    if (isCustomBeneficiary) {
        const name = fd.get('customName'); const bank = fd.get('customBank');
        description = `Transfer to ${name} (${bank})`;
    } else {
        const beneId = fd.get('beneficiaryId');
        if (Array.isArray(beneficiaries)) {
            const bene = beneficiaries.find(b => b.beneficiary_id == beneId); 
            if(bene) description = `Transfer to ${bene.beneficiary_name}`;
        }
    }
    const data = { sourceAccountId: fd.get('sourceAccountId'), beneficiaryId: null, amount: parseFloat(fd.get('amount')), description };
    if(!data.sourceAccountId) return alert("Please select a source account");

    try {
        const res = await fetch(`${API_URL}/transfer`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
        const result = await res.json();
        if (!res.ok) throw new Error(result.message);
        alert(`✅ Success! ₹${data.amount} transferred.\nRef: ${result.ref}`);
        fetchDashboardData(); e.target.reset(); setIsCustomBeneficiary(false);
    } catch (error) { alert("❌ Failed: " + error.message); }
  };

  const getSearchPlaceholder = () => {
    switch(activeTab) {
      case 'dashboard': return 'Global Search...';
      case 'customers': return 'Search by Name, PAN or ID...';
      case 'accounts': return 'Search Account Number...';
      case 'beneficiaries': return 'Search Beneficiaries...';
      case 'loans': return 'Search Loan ID...';
      default: return 'Search...';
    }
  };

  const totalLoanExposure = Array.isArray(loans) ? loans.reduce((sum, l) => sum + (parseFloat(l.loan_amount) || 0), 0) : 0;

  if (!currentUser) {
    return (
      <div className="flex h-screen bg-slate-100 items-center justify-center font-sans">
        <div className="bg-white p-8 rounded-2xl shadow-xl w-96 border border-slate-200">
          <div className="flex flex-col items-center mb-6">
            <div className="w-12 h-12 bg-orange-100 rounded-full flex items-center justify-center mb-3"><Landmark className="w-6 h-6 text-orange-600" /></div>
            <h2 className="text-2xl font-bold text-slate-800">Bharat Bank</h2>
            <p className="text-sm text-slate-500">Secure Staff Portal</p>
          </div>
          <form onSubmit={handleLogin} className="space-y-4">
            <div><label className="block text-xs font-bold text-slate-500 mb-1 uppercase">Username</label><input className="w-full p-2.5 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-orange-200" placeholder="admin" value={loginForm.username} onChange={e => setLoginForm({...loginForm, username: e.target.value})} /></div>
            <div><label className="block text-xs font-bold text-slate-500 mb-1 uppercase">Password</label><input type="password" className="w-full p-2.5 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-orange-200" placeholder="admin123" value={loginForm.password} onChange={e => setLoginForm({...loginForm, password: e.target.value})} /></div>
            {loginError && <div className="text-xs text-red-600 bg-red-50 p-2 rounded flex items-center gap-2"><Lock className="w-3 h-3" /> {loginError}</div>}
            <button className="w-full bg-orange-600 hover:bg-orange-700 text-white py-2.5 rounded-lg font-bold text-sm shadow-lg shadow-orange-100 transition-all">Secure Login</button>
          </form>
          <div className="mt-6 pt-4 border-t border-slate-50 text-center"><p className="text-xs text-slate-400">Authorized Personnel Only</p><p className="text-[10px] text-slate-300 mt-1">IP: 192.168.1.10 • Ver 2.9.0</p></div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-slate-50 font-sans text-slate-800">
      <style>{`.custom-scroll::-webkit-scrollbar { width: 6px; } .custom-scroll::-webkit-scrollbar-track { background: #0f172a; } .custom-scroll::-webkit-scrollbar-thumb { background: #334155; border-radius: 10px; }`}</style>

      {/* SIDEBAR */}
      <div className="w-64 bg-slate-900 text-slate-300 flex flex-col shadow-xl z-20 relative">
        <div className="p-6 flex items-center gap-3 text-white border-b border-slate-800 bg-slate-900 z-10">
          <Landmark className="w-8 h-8 text-orange-500" />
          <div><span className="text-lg font-bold">Bharat Bank</span><br/><span className="text-xs text-slate-400">Safe Hands</span></div>
        </div>
        <div className="p-4 bg-slate-800 border-b border-slate-700 z-10">
            <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-orange-500 rounded-full flex items-center justify-center text-white font-bold text-xs">{currentUser.username[0].toUpperCase()}</div>
                <div><p className="text-sm font-bold text-white">{currentUser.full_name}</p><p className="text-xs text-orange-300 uppercase">{currentUser.role}</p></div>
            </div>
        </div>
        <nav className="flex-1 p-4 space-y-2 overflow-y-auto custom-scroll">
            {[
                { id: 'dashboard', label: 'Dashboard', icon: Activity },
                { id: 'customers', label: 'Customers', icon: Users },
                { id: 'accounts', label: 'Accounts', icon: CreditCard },
                { id: 'transfers', label: 'Fund Transfers', icon: ArrowRightLeft },
                { id: 'beneficiaries', label: 'Beneficiaries', icon: Plus },
                { id: 'loans', label: 'Loans & EMI', icon: FileText },
                { id: 'staff', label: 'Staff Access', icon: UserCog, role: 'Admin' },
            ].map(item => {
                if (item.role === 'Admin' && currentUser.role !== 'Admin') return null;
                return <button key={item.id} onClick={() => setActiveTab(item.id)} className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all ${activeTab === item.id ? 'bg-orange-600 text-white shadow-lg shadow-orange-900/20' : 'hover:bg-slate-800 hover:text-white'}`}><item.icon className="w-5 h-5" /> <span className="font-medium">{item.label}</span></button>;
            })}
        </nav>
        <div className="p-4 border-t border-slate-800 bg-slate-900 z-10">
            <button onClick={handleLogout} className="flex items-center gap-2 text-xs text-red-400 hover:text-red-300 w-full mb-3"><LogOut className="w-3 h-3" /> Sign Out</button>
            <div className="flex items-center gap-2 text-xs text-green-400"><Lock className="w-3 h-3" /> Session Secure</div>
        </div>
      </div>

      {/* MAIN CONTENT */}
      <div className="flex-1 flex flex-col overflow-hidden bg-slate-50 relative z-10">
        <header className="bg-white h-16 border-b border-slate-200 flex items-center justify-between px-8">
            <h2 className="text-xl font-semibold capitalize text-slate-700">{activeTab} Overview</h2>
            <div className="flex items-center gap-4">
                <div className="bg-slate-100 px-3 py-1.5 rounded-md flex items-center gap-2 text-slate-500 text-sm min-w-[300px]"><Search className="w-4 h-4" /> <span>{getSearchPlaceholder()}</span></div>
                <div className="w-8 h-8 rounded-full bg-orange-100 flex items-center justify-center text-orange-600 font-bold border border-orange-200">{currentUser.username[0].toUpperCase()}</div>
            </div>
        </header>
        
        <main className="flex-1 overflow-y-auto p-8">
            {/* DASHBOARD */}
            {activeTab === 'dashboard' && (
                <div className="space-y-8">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                        {/* Card 1 */}
                        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100 flex justify-between items-start">
                            <div><p className="text-slate-500 text-sm font-medium">Total AUM</p><h3 className="text-2xl font-bold text-slate-800 mt-1">₹{stats.aum?.toLocaleString('en-IN')}</h3><p className="text-xs text-emerald-600 mt-2 font-medium">+12% from last month</p></div>
                            <div className="p-3 bg-emerald-600 rounded-lg shadow-md shadow-emerald-200"><DollarSign className="w-5 h-5 text-white"/></div>
                        </div>
                        {/* Card 2 */}
                        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100 flex justify-between items-start">
                            <div><p className="text-slate-500 text-sm font-medium">Active Customers</p><h3 className="text-2xl font-bold text-slate-800 mt-1">{stats.customers}</h3><p className="text-xs text-slate-400 mt-2">2 New KYC Pending</p></div>
                            <div className="p-3 bg-blue-600 rounded-lg shadow-md shadow-blue-200"><Users className="w-5 h-5 text-white"/></div>
                        </div>
                        {/* Card 3 */}
                        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100 flex justify-between items-start">
                            <div><p className="text-slate-500 text-sm font-medium">Loan Exposure</p><h3 className="text-2xl font-bold text-slate-800 mt-1">₹{totalLoanExposure.toLocaleString('en-IN')}</h3><p className="text-xs text-slate-400 mt-2">Healthy Portfolio</p></div>
                            <div className="p-3 bg-indigo-600 rounded-lg shadow-md shadow-indigo-200"><FileText className="w-5 h-5 text-white"/></div>
                        </div>
                        {/* Card 4 */}
                        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100 flex justify-between items-start">
                            <div><p className="text-slate-500 text-sm font-medium">Daily Volume</p><h3 className="text-2xl font-bold text-slate-800 mt-1">{stats.volume}</h3><p className="text-xs text-slate-400 mt-2">Transactions today</p></div>
                            <div className="p-3 bg-orange-600 rounded-lg shadow-md shadow-orange-200"><Activity className="w-5 h-5 text-white"/></div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                        <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-slate-200 p-6">
                            <h3 className="text-lg font-bold text-slate-800 mb-6">Live Transaction Feed</h3>
                            <div className="space-y-6">
                                {transactions.map((t, i) => (
                                    <div key={i} className="flex items-center justify-between group">
                                        <div className="flex items-center gap-4">
                                            <div className={`w-10 h-10 rounded-full flex items-center justify-center ${t.type === 'Deposit' ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-600'}`}>
                                                {t.type === 'Deposit' ? <Plus className="w-5 h-5" /> : <ArrowRightLeft className="w-5 h-5" />}
                                            </div>
                                            <div><p className="font-bold text-slate-700 text-sm">{t.description || t.desc}</p><p className="text-xs text-slate-400 font-mono mt-0.5">REF: {t.ref_no || t.ref} • {t.transaction_date ? new Date(t.transaction_date).toLocaleDateString() : t.date}</p></div>
                                        </div>
                                        <div className="text-right">
                                            <p className={`font-bold ${t.type === 'Deposit' ? 'text-emerald-600' : 'text-slate-700'}`}>{t.type === 'Deposit' ? '+' : '-'}₹{parseFloat(t.amount).toLocaleString('en-IN')}</p>
                                            <p className="text-xs text-slate-400 uppercase font-medium">{t.type}</p>
                                        </div>
                                    </div>
                                ))}
                                {transactions.length === 0 && <p className="text-slate-400 text-sm italic">No recent transactions found.</p>}
                            </div>
                        </div>
                        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 h-fit">
                            <h3 className="text-lg font-bold text-slate-800 mb-4">Quick Links</h3>
                            <div className="space-y-3">
                                <button onClick={() => setActiveTab('customers')} className="w-full text-left px-4 py-3 bg-slate-50 hover:bg-slate-100 rounded-lg text-sm font-medium text-slate-600 transition-colors flex items-center gap-2"><span className="text-lg leading-none">+</span> Onboard Customer</button>
                                <button onClick={() => setActiveTab('transfers')} className="w-full text-left px-4 py-3 bg-slate-50 hover:bg-slate-100 rounded-lg text-sm font-medium text-slate-600 transition-colors flex items-center gap-2"><span className="text-lg leading-none">→</span> Initiate Transfer</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* CUSTOMERS */}
            {activeTab === 'customers' && (
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
                    <div className="xl:col-span-2 bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider"><tr><th className="p-4 font-semibold">Name</th><th className="p-4 font-semibold">Contact</th><th className="p-4 font-semibold">PAN</th><th className="p-4 font-semibold">Action</th></tr></thead>
                            <tbody className="divide-y divide-slate-100">
                                {customers.map(c => (
                                    <tr key={c.customer_id} className="hover:bg-slate-50">
                                        <td className="p-4 font-medium text-slate-700">{c.first_name} {c.last_name}</td>
                                        <td className="p-4 text-slate-500">{c.email}<br/>{c.phone_number}</td>
                                        <td className="p-4 font-mono text-slate-600">{c.pan_number || 'N/A'}</td>
                                        <td className="p-4">{currentUser.role === 'Admin' ? <button onClick={() => deleteRecord('customers', c.customer_id)} className="text-red-400 hover:text-red-600"><Trash2 className="w-4 h-4" /></button> : <span className="text-xs text-slate-300">Restricted</span>}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 h-fit">
                        <h3 className="text-lg font-bold mb-4 flex items-center gap-2"><UserPlus className="w-5 h-5 text-orange-500"/> Onboard Customer</h3>
                        <form onSubmit={handleAddCustomer} className="space-y-4">
                            <div className="grid grid-cols-2 gap-4"><input name="firstName" placeholder="First Name" required className="p-2 border border-slate-200 rounded w-full text-sm" /><input name="lastName" placeholder="Last Name" required className="p-2 border border-slate-200 rounded w-full text-sm" /></div>
                            <input name="email" placeholder="Email" required className="w-full p-2 border border-slate-200 rounded text-sm" />
                            <input name="phone" placeholder="Phone" required className="w-full p-2 border border-slate-200 rounded text-sm" />
                            <input name="pan" placeholder="PAN (ABCDE1234F)" maxLength={10} required className="w-full p-2 border border-slate-200 rounded text-sm uppercase" />
                            <button className="w-full bg-orange-600 hover:bg-orange-700 text-white py-2 rounded-lg font-medium">Create Record</button>
                        </form>
                    </div>
                </div>
            )}

            {/* ACCOUNTS */}
            {activeTab === 'accounts' && (
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
                    <div className="xl:col-span-2 bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider"><tr><th className="p-4">Acc ID</th><th className="p-4">Holder</th><th className="p-4">Type</th><th className="p-4">Balance</th><th className="p-4">Action</th></tr></thead>
                            <tbody className="divide-y divide-slate-100">
                                {accounts.map(a => (
                                    <tr key={a.account_id} className="hover:bg-slate-50">
                                        <td className="p-4 font-mono text-slate-600">#{a.account_id}</td>
                                        <td className="p-4 font-medium text-slate-700">{a.first_name} {a.last_name}</td>
                                        <td className="p-4"><span className="px-2 py-1 bg-blue-50 text-blue-700 rounded text-xs font-bold">{a.account_type}</span></td>
                                        <td className="p-4 font-bold text-slate-700">₹{a.balance?.toLocaleString('en-IN')}</td>
                                        <td className="p-4">{currentUser.role === 'Admin' ? <button onClick={() => deleteRecord('accounts', a.account_id)} className="text-red-400 hover:text-red-600"><Trash2 className="w-4 h-4" /></button> : <span className="text-xs text-slate-300">Restricted</span>}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 h-fit">
                        <h3 className="text-lg font-bold mb-4 flex items-center gap-2"><CreditCard className="w-5 h-5 text-orange-500"/> Open Account</h3>
                        <form onSubmit={handleAddAccount} className="space-y-4">
                            <div><label className="block text-xs font-bold text-slate-500 mb-1">Select Customer</label><select name="customerId" className="w-full p-2 border border-slate-200 rounded text-sm bg-white">{customers.map(c => <option key={c.customer_id} value={c.customer_id}>{c.first_name} {c.last_name}</option>)}</select></div>
                            <div><label className="block text-xs font-bold text-slate-500 mb-1">Account Type</label><select name="type" className="w-full p-2 border border-slate-200 rounded text-sm bg-white"><option>Savings</option><option>Current</option><option>Business</option></select></div>
                            <input name="balance" type="number" placeholder="Initial Deposit (₹)" required className="w-full p-2 border border-slate-200 rounded text-sm" />
                            <button className="w-full bg-orange-600 hover:bg-orange-700 text-white py-2 rounded-lg font-medium">Open Account</button>
                        </form>
                    </div>
                </div>
            )}

            {/* TRANSFERS */}
            {activeTab === 'transfers' && (
                <div className="bg-white p-8 rounded-xl shadow-sm border border-slate-200 max-w-2xl mx-auto">
                    <h3 className="text-xl font-bold mb-6 flex items-center gap-2 text-slate-800 border-b pb-4"><ArrowRightLeft className="w-6 h-6 text-orange-500"/> Fund Transfer</h3>
                    <div className="p-3 bg-blue-50 text-blue-800 text-sm rounded mb-4"><strong>Real-Time Mode:</strong> Transactions are processed via ACID properties.</div>
                    <form onSubmit={handleTransaction} className="space-y-6">
                        <div><label className="block text-sm font-semibold text-slate-600 mb-2">Source Account</label><select name="sourceAccountId" className="w-full p-3 border border-slate-200 rounded-lg text-sm bg-slate-50">{accounts.map(a => <option key={a.account_id} value={a.account_id}>#{a.account_id} - {a.first_name} (₹{a.balance})</option>)}</select></div>
                        <div><label className="block text-sm font-semibold text-slate-600 mb-2">Beneficiary</label><select name="beneficiaryId" className="w-full p-3 border border-slate-200 rounded-lg text-sm bg-white mb-3" onChange={(e) => setIsCustomBeneficiary(e.target.value === 'custom')}>{Array.isArray(beneficiaries) && beneficiaries.map(b => <option key={b.beneficiary_id} value={b.beneficiary_id}>{b.beneficiary_name} - {b.bank_name}</option>)}<option value="custom" className="font-bold text-orange-600">+ Add New Beneficiary</option></select>{isCustomBeneficiary && (<div className="p-4 bg-slate-50 rounded-lg border border-slate-200 space-y-3 animate-in fade-in slide-in-from-top-2"><input name="customName" placeholder="Beneficiary Name" required className="w-full p-2 border border-slate-200 rounded text-sm" /><div className="grid grid-cols-2 gap-3"><input name="customBank" placeholder="Bank Name" required className="w-full p-2 border border-slate-200 rounded text-sm" /><input name="customAcc" placeholder="Account Number" required className="w-full p-2 border border-slate-200 rounded text-sm" /></div></div>)}</div>
                        <div><label className="block text-sm font-semibold text-slate-600 mb-2">Amount (₹)</label><input name="amount" type="number" className="w-full p-3 border border-slate-200 rounded-lg text-lg font-bold" required /></div>
                        <button className="w-full bg-orange-600 hover:bg-orange-700 text-white py-3 rounded-lg font-bold text-sm">Authorize Transfer</button>
                    </form>
                </div>
            )}

            {/* LOANS */}
            {activeTab === 'loans' && (
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
                    <div className="xl:col-span-2 bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider"><tr><th className="p-4">Loan ID</th><th className="p-4">Applicant</th><th className="p-4">Type</th><th className="p-4">Amount</th><th className="p-4">Status</th><th className="p-4">Action</th></tr></thead>
                            <tbody className="divide-y divide-slate-100">
                                {Array.isArray(loans) && loans.map(l => (
                                    <tr key={l.loan_id} className="hover:bg-slate-50">
                                        <td className="p-4 font-mono text-slate-600">#{l.loan_id}</td>
                                        <td className="p-4 font-medium text-slate-700">{l.first_name} {l.last_name}</td>
                                        <td className="p-4"><span className="px-2 py-1 bg-orange-50 text-orange-700 rounded text-xs font-bold">{l.loan_type}</span></td>
                                        <td className="p-4 font-bold text-slate-700">₹{l.loan_amount?.toLocaleString('en-IN')}</td>
                                        <td className="p-4"><span className={`px-2 py-1 rounded text-xs font-bold ${l.status === 'Approved' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>{l.status}</span></td>
                                        <td className="p-4">{currentUser.role === 'Admin' ? <button onClick={() => deleteRecord('loans', l.loan_id)} className="text-red-400 hover:text-red-600"><Trash2 className="w-4 h-4"/></button> : <span className="text-xs text-slate-300">Restricted</span>}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 h-fit">
                        <h3 className="text-lg font-bold mb-4 flex items-center gap-2"><Calculator className="w-5 h-5 text-orange-500"/> Apply for Loan</h3>
                        <form onSubmit={handleApplyLoan} onChange={calculateEMI} className="space-y-4">
                            <div><label className="block text-xs font-bold text-slate-500 mb-1">Customer</label><select name="customerId" className="w-full p-2 border border-slate-200 rounded text-sm bg-white">{customers.map(c => <option key={c.customer_id} value={c.customer_id}>{c.first_name} {c.last_name}</option>)}</select></div>
                            <div className="grid grid-cols-2 gap-4">
                                <div><label className="block text-xs font-bold text-slate-500 mb-1">Type</label><select name="type" className="w-full p-2 border border-slate-200 rounded text-sm bg-white"><option>Home</option><option>Car</option><option>Business</option><option>Education</option></select></div>
                                <div><label className="block text-xs font-bold text-slate-500 mb-1">Duration (Months)</label><input name="duration" type="number" required className="w-full p-2 border border-slate-200 rounded text-sm" /></div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div><label className="block text-xs font-bold text-slate-500 mb-1">Amount (₹)</label><input name="amount" type="number" required className="w-full p-2 border border-slate-200 rounded text-sm" /></div>
                                <div><label className="block text-xs font-bold text-slate-500 mb-1">Interest (%)</label><input name="rate" type="number" step="0.1" required className="w-full p-2 border border-slate-200 rounded text-sm" /></div>
                            </div>
                            {emi > 0 && <div className="p-3 bg-blue-50 text-blue-800 rounded text-center text-sm font-bold border border-blue-100">Est. EMI: ₹{emi.toLocaleString('en-IN')}/mo</div>}
                            <button className="w-full bg-orange-600 hover:bg-orange-700 text-white py-2 rounded-lg font-medium">Submit Application</button>
                        </form>
                    </div>
                </div>
            )}

            {/* BENEFICIARIES */}
            {activeTab === 'beneficiaries' && (
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
                    <div className="xl:col-span-2 bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                        <div className="p-4 border-b border-slate-100"><h3 className="font-bold text-lg">Saved Beneficiaries</h3></div>
                        <div className="divide-y divide-slate-100">
                            {Array.isArray(beneficiaries) && beneficiaries.map(b => (
                                <div key={b.beneficiary_id} className="p-4 flex justify-between items-center hover:bg-slate-50">
                                    <div><p className="font-bold text-slate-700">{b.beneficiary_name}</p><p className="text-xs text-slate-500">{b.bank_name} • {b.account_number}</p><p className="text-[10px] font-mono text-slate-400">{b.ifsc_code}</p></div>
                                    <div className="flex items-center gap-3"><span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded flex items-center gap-1"><CheckCircle className="w-3 h-3"/> Verified</span>{currentUser.role === 'Admin' && <button onClick={() => deleteRecord('beneficiaries', b.beneficiary_id)} className="text-slate-400 hover:text-red-600"><Trash2 className="w-4 h-4"/></button>}</div>
                                </div>
                            ))}
                            {(!Array.isArray(beneficiaries) || beneficiaries.length === 0) && <p className="p-8 text-center text-slate-400 text-sm">No beneficiaries found.</p>}
                        </div>
                    </div>
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 h-fit">
                        <h3 className="text-lg font-bold mb-4 flex items-center gap-2"><UserPlus className="w-5 h-5 text-orange-500"/> Add Beneficiary</h3>
                        <form onSubmit={handleAddBeneficiary} className="space-y-4">
                            <input name="name" placeholder="Beneficiary Name" required className="w-full p-2 border border-slate-200 rounded text-sm" />
                            <div className="grid grid-cols-2 gap-4"><input name="bank" placeholder="Bank Name" required className="w-full p-2 border border-slate-200 rounded text-sm" /><input name="ifsc" placeholder="IFSC Code" required className="w-full p-2 border border-slate-200 rounded text-sm uppercase" /></div>
                            <input name="accNo" placeholder="Account Number" required className="w-full p-2 border border-slate-200 rounded text-sm" />
                            <button className="w-full bg-orange-600 hover:bg-orange-700 text-white py-2 rounded-lg font-medium">Add to List</button>
                        </form>
                    </div>
                </div>
            )}

            {/* STAFF ACCESS */}
            {activeTab === 'staff' && (
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
                    <div className="xl:col-span-2 bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                        <div className="p-4 border-b border-slate-100"><h3 className="font-bold text-lg">Staff Directory</h3></div>
                        <div className="divide-y divide-slate-100">
                            {Array.isArray(staffList) && staffList.map(s => (
                                <div key={s.staff_id} className="p-4 flex justify-between items-center hover:bg-slate-50">
                                    <div><p className="font-bold text-slate-700">{s.full_name}</p><p className="text-xs text-slate-500">@{s.username}</p></div>
                                    <div className="flex items-center gap-3"><span className={`text-xs px-2 py-1 rounded font-bold ${s.role === 'Admin' ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'}`}>{s.role}</span>{currentUser.staff_id !== s.staff_id && <button onClick={() => deleteRecord('staff', s.staff_id)} className="text-slate-400 hover:text-red-600"><Trash2 className="w-4 h-4"/></button>}</div>
                                </div>
                            ))}
                        </div>
                    </div>
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 h-fit">
                        <h3 className="text-lg font-bold mb-4 flex items-center gap-2"><UserCog className="w-5 h-5 text-purple-500"/> Add Staff</h3>
                        <form onSubmit={handleAddStaff} className="space-y-4">
                            <input name="fullName" placeholder="Full Name" required className="w-full p-2 border border-slate-200 rounded text-sm" />
                            <input name="username" placeholder="Username" required className="w-full p-2 border border-slate-200 rounded text-sm" />
                            <input name="password" type="password" placeholder="Password" required className="w-full p-2 border border-slate-200 rounded text-sm" />
                            <select name="role" className="w-full p-2 border border-slate-200 rounded text-sm bg-white"><option>Staff</option><option>Admin</option></select>
                            <button className="w-full bg-purple-600 hover:bg-purple-700 text-white py-2 rounded-lg font-medium">Create User</button>
                        </form>
                    </div>
                </div>
            )}
        </main>
      </div>
    </div>
  );
};

export default BankingDashboard;