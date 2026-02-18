
import React, { useState, useMemo } from 'react';
import { Receipt, Plus, TrendingDown, Wallet, ArrowDownRight, ArrowUpRight, Search, X, Save, ChevronDown, Clock, ShieldCheck, Landmark, CheckCircle2 } from 'lucide-react';
import { Yawmia, AppUser, AdvanceRequest, Shift } from '../types';
import { logYawmia } from '../api';

interface Props {
  user: AppUser;
  sharedYawmia: Yawmia[];
  setSharedYawmia: React.Dispatch<React.SetStateAction<Yawmia[]>>;
  sharedAdvances: AdvanceRequest[];
  setSharedAdvances: React.Dispatch<React.SetStateAction<AdvanceRequest[]>>;
  sharedShifts: Shift[];
  setSharedShifts: React.Dispatch<React.SetStateAction<Shift[]>>;
}

const MOCK_EMPLOYEES = [
  { id: 1, name: 'سيد محمد', branchId: 1 },
  { id: 2, name: 'علاء حسن', branchId: 2 },
  { id: 3, name: 'هاني فرج', branchId: 2 },
];

const Accounting: React.FC<Props> = ({ user, sharedYawmia, setSharedYawmia, sharedAdvances, setSharedAdvances, sharedShifts, setSharedShifts }) => {
  const isAdmin = user.role === 'admin';
  const branchId = typeof user.branchId === 'number' ? user.branchId : 1;
  const [showEntryModal, setShowEntryModal] = useState(false);
  const [entryType, setEntryType] = useState<'expense' | 'advance'>('expense');
  
  const [amount, setAmount] = useState(0);
  const [desc, setDesc] = useState('');
  const [selectedEmpId, setSelectedEmpId] = useState<number>(MOCK_EMPLOYEES[0].id);

  // تصفية اليومية لتظهر فقط بيانات الفرع الحالي
  const branchEntries = useMemo(() => {
    return sharedYawmia.filter(e => isAdmin || e.branchId === branchId);
  }, [sharedYawmia, isAdmin, branchId]);

  const handleAddEntry = () => {
    if (amount <= 0 || !desc) return;
    if (entryType === 'expense' && user.permissions && !user.permissions.canCreateExpense) {
      return;
    }
    if (entryType === 'advance' && user.permissions && !user.permissions.canCreateAdvance) {
      return;
    }

    if (entryType === 'advance') {
      const emp = MOCK_EMPLOYEES.find(e => e.id === selectedEmpId);
      const newReq: AdvanceRequest = {
        id: Date.now(),
        employeeId: selectedEmpId,
        employeeName: emp?.name || 'موظف غير معروف',
        amount: amount,
        reason: desc,
        status: 'pending',
        date: new Date().toLocaleString('ar-EG'),
        branchId: branchId
      };
      setSharedAdvances([newReq, ...sharedAdvances]);
    }

    const newYawmia: Yawmia = {
      ID: Date.now(),
      yawmia_date: new Date().toLocaleDateString('ar-EG'),
      username: user.fullName,
      inout: 'out',
      text: entryType === 'advance' ? `سلفة: ${desc}` : `مصروف: ${desc}`,
      value: amount,
      type: entryType === 'advance' ? 'سلف موظفين' : 'مصروفات تشغيل',
      branchId: branchId,
      status: 'pending'
    };

    setSharedYawmia([newYawmia, ...sharedYawmia]);
    logYawmia({
      inout: newYawmia.inout,
      text: newYawmia.text,
      value: newYawmia.value,
      type: newYawmia.type,
      branchId: newYawmia.branchId,
      status: newYawmia.status,
    }).catch(() => {
      // keep optimistic ledger entry on UI
    });
    setShowEntryModal(false);
    setAmount(0);
    setDesc('');
  };

  const totalIn = branchEntries.filter(e => e.inout === 'in').reduce((acc, curr) => acc + curr.value, 0);
  const totalOut = branchEntries.filter(e => e.inout === 'out').reduce((acc, curr) => acc + curr.value, 0);

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100">
        <div className="flex items-center gap-4">
           <div className="bg-emerald-600 p-4 rounded-2xl text-white shadow-xl">
              <Receipt size={32} />
           </div>
           <div>
              <h2 className="text-3xl font-black text-slate-800 tracking-tight">يومية ومصاريف الفرع</h2>
              <p className="text-slate-400 text-sm font-medium mt-1">مراجعة رصيد الصندوق والمدفوعات اليومية</p>
           </div>
        </div>
        <div className="flex gap-3">
           <button 
             onClick={() => { setEntryType('expense'); setShowEntryModal(true); }}
             className="bg-rose-600 text-white px-8 py-4 rounded-2xl font-black text-sm shadow-xl active:scale-95 transition-all flex items-center gap-2"
           >
              <Plus size={18} /> إضافة مصروف
           </button>
           <button 
             onClick={() => { setEntryType('advance'); setShowEntryModal(true); }}
             className="bg-[#0F172A] text-white px-8 py-4 rounded-2xl font-black text-sm shadow-xl active:scale-95 transition-all flex items-center gap-2"
           >
              <Wallet size={18} /> طلب سلفة موظف
           </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-8 rounded-[2.2rem] border border-slate-100 shadow-sm">
           <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">المقبوضات (إيراد الوردية)</p>
           <h4 className="text-3xl font-black text-emerald-600">{totalIn.toLocaleString()} ج.م</h4>
        </div>
        <div className="bg-white p-8 rounded-[2.2rem] border border-slate-100 shadow-sm">
           <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">المصروفات والسلف</p>
           <h4 className="text-3xl font-black text-rose-600">{totalOut.toLocaleString()} ج.م</h4>
        </div>
        <div className="bg-[#0F172A] p-8 rounded-[2.2rem] text-white shadow-2xl">
           <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">الرصيد المورد للفرع</p>
           <h4 className="text-3xl font-black text-blue-400">{(totalIn - totalOut).toLocaleString()} ج.م</h4>
        </div>
      </div>

      <div className="bg-white rounded-[3rem] shadow-sm border border-gray-100 overflow-hidden min-h-[500px]">
        <div className="p-8 border-b bg-slate-50/30">
           <h3 className="font-black text-slate-800 flex items-center gap-3">
              <CheckCircle2 size={20} className="text-blue-500" /> مراجعة اليومية الخاصة بك
           </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b">
                <th className="px-10 py-6">التاريخ / البيان</th>
                <th className="px-10 py-6 text-center">نوع الحركة</th>
                <th className="px-10 py-6 text-center">المبلغ</th>
                <th className="px-10 py-6 text-center">الحالة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {branchEntries.sort((a,b) => b.ID - a.ID).map(e => (
                <tr key={e.ID} className="hover:bg-slate-50 transition-colors">
                  <td className="px-10 py-6">
                     <p className="font-black text-slate-800">{e.text}</p>
                     <p className="text-[9px] text-slate-400 font-bold">{e.yawmia_date}</p>
                  </td>
                  <td className="px-10 py-6 text-center">
                    <span className={`px-3 py-1 rounded-full text-[9px] font-black border ${
                      e.inout === 'in' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-rose-50 text-rose-600 border-rose-100'
                    }`}>
                      {e.type}
                    </span>
                  </td>
                  <td className={`px-10 py-6 text-center text-xl font-black ${e.inout === 'in' ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {e.inout === 'in' ? '+' : '-'}{e.value.toLocaleString()}
                  </td>
                  <td className="px-10 py-6 text-center">
                     {e.status === 'pending' ? (
                       <span className="text-[9px] font-black text-amber-500 flex items-center justify-center gap-1"><Clock size={12}/> قيد المراجعة</span>
                     ) : (
                       <span className="text-[9px] font-black text-emerald-500 flex items-center justify-center gap-1"><ShieldCheck size={12}/> معتمد</span>
                     )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showEntryModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[200] flex items-center justify-center p-6 animate-in fade-in">
           <div className="bg-white rounded-[3.5rem] w-full max-w-xl p-10 shadow-2xl animate-in zoom-in duration-300 relative overflow-hidden flex flex-col">
              <div className="flex justify-between items-center mb-8">
                 <div className="flex items-center gap-4">
                    <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-white shadow-lg ${entryType === 'expense' ? 'bg-rose-600' : 'bg-[#0F172A]'}`}>
                       {entryType === 'expense' ? <TrendingDown size={32} /> : <Wallet size={32} />}
                    </div>
                    <div>
                       <h3 className="text-2xl font-black text-slate-800 tracking-tight">
                          {entryType === 'expense' ? 'إدخال مصروف جديد' : 'تقديم طلب سلفة'}
                       </h3>
                       <p className="text-slate-400 text-sm font-bold">يرجى تسجيل بيانات دقيقة لفرعك</p>
                    </div>
                 </div>
                 <button onClick={() => setShowEntryModal(false)} className="p-3 bg-slate-50 text-slate-400 rounded-2xl hover:text-rose-600 transition-all"><X size={24} /></button>
              </div>

              <div className="space-y-6 mb-10">
                 {entryType === 'advance' && (
                    <div className="space-y-2">
                       <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-2">اختر الموظف</label>
                       <div className="relative">
                          <select 
                            className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-black text-slate-800 focus:ring-4 focus:ring-blue-500/10 shadow-inner appearance-none"
                            value={selectedEmpId}
                            onChange={e => setSelectedEmpId(Number(e.target.value))}
                          >
                             {MOCK_EMPLOYEES.filter(emp => isAdmin || emp.branchId === branchId).map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
                          </select>
                          <ChevronDown className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 pointer-events-none" size={20} />
                       </div>
                    </div>
                 )}

                 <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-2">المبلغ (ج.م)</label>
                    <input 
                      type="number" 
                      className="w-full bg-slate-50 border-none rounded-2xl px-6 py-5 font-black text-slate-800 text-center text-4xl shadow-inner outline-none focus:ring-4 focus:ring-blue-500/10"
                      value={amount}
                      onChange={e => setAmount(Number(e.target.value))}
                    />
                 </div>

                 <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-2">التوصيف / السبب</label>
                    <textarea 
                      className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-black text-slate-800 shadow-inner outline-none h-24"
                      value={desc}
                      onChange={e => setDesc(e.target.value)}
                      placeholder="اكتب تفاصيل العملية هنا..."
                    />
                 </div>
              </div>

              <div className="flex gap-4">
                 <button onClick={handleAddEntry} className={`flex-1 text-white py-5 rounded-[2rem] font-black text-lg shadow-xl active:scale-95 transition-all ${entryType === 'expense' ? 'bg-rose-600' : 'bg-blue-600'}`}>
                    حفظ وترحيل الحركة
                 </button>
                 <button onClick={() => setShowEntryModal(false)} className="flex-1 bg-slate-100 text-slate-600 py-5 rounded-[2rem] font-black text-lg active:scale-95 transition-all">إلغاء</button>
              </div>
           </div>
        </div>
      )}
    </div>
  );
};

export default Accounting;
