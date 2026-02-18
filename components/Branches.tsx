import React, { useState, useMemo } from 'react';
import { 
  Landmark, MapPin, ShoppingCart, Wallet, RefreshCw, ArrowRightLeft, 
  CheckCircle2, History, Search, X, Save, ShoppingBasket, ChevronDown, 
  Package, Truck, ArrowLeftRight, Clock, Box, ClipboardList, TrendingDown, 
  Receipt, PlusCircle, DollarSign, Calendar, TrendingUp, BarChart3, ListChecks,
  Users, Beaker, AlertCircle, ArrowUpRight, Zap, ArrowDown, CheckCircle, MoveDown,
  // Fix: Added missing icons required by the component
  Check, Send
} from 'lucide-react';
import { MovementLog, AppUser, RawMaterial, ViewState, Yawmia, ManufacturedItem, BranchRequest } from '../types';
import { confirmReceiptTransaction } from '../api';

interface Props {
  user: AppUser;
  onNavigate: (view: ViewState) => void;
  sharedMovements: MovementLog[];
  setSharedMovements: React.Dispatch<React.SetStateAction<MovementLog[]>>;
  sharedMaterials: RawMaterial[];
  setSharedMaterials: React.Dispatch<React.SetStateAction<RawMaterial[]>>;
  sharedManufactured: ManufacturedItem[];
  setSharedManufactured: React.Dispatch<React.SetStateAction<ManufacturedItem[]>>;
  sharedRequests: BranchRequest[];
  setSharedRequests: React.Dispatch<React.SetStateAction<BranchRequest[]>>;
  sharedYawmia: Yawmia[];
  setSharedYawmia: React.Dispatch<React.SetStateAction<Yawmia[]>>;
}

const ALL_BRANCHES = [
  { id: 1, name: 'فرع العشرين', location: 'شارع العشرين، الجيزة', manager: 'أحمد علي', status: 'نشط' },
  { id: 2, name: 'فرع الدقي', location: 'شارع التحرير، الدقي', manager: 'سيد حسن', status: 'نشط' },
  { id: 3, name: 'فرع البروست', location: 'الفرع الرئيسي، التجمع', manager: 'خالد محمد', status: 'نشط' },
];

const BranchesView: React.FC<Props> = ({ 
  user, 
  onNavigate, 
  sharedMovements, 
  setSharedMovements, 
  sharedMaterials, 
  setSharedMaterials, 
  sharedManufactured,
  setSharedManufactured,
  sharedRequests, 
  setSharedRequests, 
  sharedYawmia, 
  setSharedYawmia 
}) => {
  const isAdmin = user.role === 'admin';
  const userBranchId = typeof user.branchId === 'number' ? user.branchId : 1;
  const [selectedBranchId, setSelectedBranchId] = useState(isAdmin ? userBranchId : userBranchId);
  const [activeTab, setActiveTab] = useState<'DASHBOARD' | 'STOCK' | 'LOGISTICS'>('DASHBOARD');
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState(0);
  const [qty, setQty] = useState(0);

  const currentBranch = ALL_BRANCHES.find(b => b.id === selectedBranchId) || ALL_BRANCHES[0];

  // إحصائيات الفرع (محاكاة)
  const branchStats = useMemo(() => {
    const branchYawmia = sharedYawmia.filter(y => y.branchId === selectedBranchId);
    const revenue = branchYawmia.filter(y => y.inout === 'in').reduce((a, b) => a + b.value, 0);
    const expenses = branchYawmia.filter(y => y.inout === 'out').reduce((a, b) => a + b.value, 0);
    const pendingReqs = sharedRequests.filter(r => r.branchId === selectedBranchId && r.status === 'pending').length;
    
    return { revenue, expenses, pendingReqs, efficiency: 92 };
  }, [sharedYawmia, sharedRequests, selectedBranchId]);

  const handleCreateRequest = () => {
    if (qty <= 0 || selectedItemId === 0) return;
    
    const material = sharedMaterials.find(m => m.id === selectedItemId);
    const manufactured = sharedManufactured.find(mi => mi.id === selectedItemId);
    const item = material || manufactured;

    const newRequest = {
        id: Date.now(),
        branchName: currentBranch.name,
        branchId: selectedBranchId,
        materialName: item?.name,
        qty: qty,
        unit: item?.unit,
        timestamp: new Date().toLocaleString('ar-EG'),
        status: 'pending'
    };

    setSharedRequests([newRequest, ...sharedRequests]);
    setShowRequestModal(false);
    setQty(0);
    setSelectedItemId(0);
  };

  const handleConfirmArrival = (reqId: number) => {
    if (user.permissions && !user.permissions.canConfirmBranchReceipt) {
      alert("ليس لديك صلاحية تأكيد الاستلام");
      return;
    }
    const request = sharedRequests.find(r => r.id === reqId);
    if (!request) return;
    confirmReceiptTransaction({ request }).then((tx) => {
      setSharedRequests(prev => prev.map(r => r.id === reqId ? { ...r, status: tx.status } : r));
      setSharedMovements(prev => [{
        id: tx.movement.id,
        type: tx.movement.type,
        branchId: tx.movement.branchId,
        itemName: tx.movement.itemName,
        qty: tx.movement.qty,
        value: tx.movement.value,
        date: tx.movement.date,
        toBranchId: tx.movement.toBranchId,
      }, ...prev]);
    }).catch((err) => {
      alert(err instanceof Error ? err.message : 'فشل تأكيد الاستلام');
    });
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-20">
      {/* رأس الصفحة المطور */}
      <div className="bg-white p-8 rounded-[3rem] border border-slate-100 shadow-sm flex flex-col md:flex-row items-center justify-between gap-6 relative overflow-hidden">
        <div className="absolute top-0 left-0 w-32 h-32 bg-blue-500/5 rounded-full -ml-16 -mt-16 blur-2xl"></div>
        <div className="flex items-center gap-6 relative z-10">
           <div className="bg-blue-600 p-5 rounded-[2rem] text-white shadow-xl shadow-blue-200">
              <Landmark size={32} />
           </div>
           <div>
              <div className="flex items-center gap-3">
                <h2 className="text-3xl font-black text-slate-800 tracking-tight">{currentBranch.name}</h2>
                <span className="bg-emerald-50 text-emerald-600 px-3 py-1 rounded-full text-[10px] font-black border border-emerald-100 uppercase tracking-widest">متصل الآن</span>
              </div>
              <p className="text-slate-400 text-sm font-bold flex items-center gap-2 mt-1">
                <MapPin size={14} className="text-blue-500" /> {currentBranch.location}
              </p>
           </div>
        </div>

        {isAdmin && (
          <div className="relative min-w-[200px]">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-2 mb-2 block">تبديل العرض بين الفروع</label>
            <select 
              value={selectedBranchId}
              onChange={(e) => setSelectedBranchId(Number(e.target.value))}
              className="w-full bg-slate-50 border-none rounded-2xl px-6 py-3 font-black text-slate-700 outline-none focus:ring-4 focus:ring-blue-500/10 appearance-none shadow-inner"
            >
              {ALL_BRANCHES.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <ChevronDown className="absolute left-4 bottom-3.5 text-slate-300 pointer-events-none" size={18} />
          </div>
        )}
      </div>

      {/* بطاقات الإحصائيات السريعة */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard title="إيراد اليوم" value={`${branchStats.revenue.toLocaleString()} ج.م`} icon={<TrendingUp />} color="text-emerald-600" bg="bg-emerald-50" />
        <StatCard title="مصروفات الفرع" value={`${branchStats.expenses.toLocaleString()} ج.م`} icon={<TrendingDown />} color="text-rose-600" bg="bg-rose-50" />
        <StatCard title="طلبات معلقة" value={branchStats.pendingReqs.toString()} icon={<RefreshCw />} color="text-amber-600" bg="bg-amber-50" />
        <StatCard title="كفاءة التشغيل" value={`${branchStats.efficiency}%`} icon={<Zap />} color="text-blue-600" bg="bg-blue-50" />
      </div>

      {/* التبويبات */}
      <div className="flex gap-2 p-1.5 bg-white border border-slate-100 rounded-[2rem] w-fit mx-auto shadow-sm">
        <TabButton active={activeTab === 'DASHBOARD'} onClick={() => setActiveTab('DASHBOARD')} icon={<BarChart3 size={18}/>} label="لوحة الأداء" />
        <TabButton active={activeTab === 'STOCK'} onClick={() => setActiveTab('STOCK')} icon={<Package size={18}/>} label="المخزون والطلبات" />
        <TabButton active={activeTab === 'LOGISTICS'} onClick={() => setActiveTab('LOGISTICS')} icon={<History size={18}/>} label="سجل اللوجستيات" />
      </div>

      <div className="bg-white rounded-[3.5rem] shadow-sm border border-slate-100 overflow-hidden min-h-[600px]">
        {activeTab === 'DASHBOARD' && (
          <div className="p-10 animate-in slide-in-from-bottom duration-500 space-y-10">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
               <div className="bg-slate-50/50 p-8 rounded-[2.5rem] border border-slate-100">
                  <h4 className="font-black text-slate-800 text-lg mb-6 flex items-center gap-3">
                    <Users size={20} className="text-blue-500" /> طاقم العمل المناوب
                  </h4>
                  <div className="space-y-4">
                     {[1, 2, 3].map(i => (
                       <div key={i} className="flex items-center justify-between bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
                          <div className="flex items-center gap-4">
                             <div className="w-10 h-10 bg-blue-100 text-blue-600 rounded-xl flex items-center justify-center font-black">M</div>
                             <div>
                                <p className="font-black text-slate-800 text-sm">موظف رقم {i}</p>
                                <p className="text-[10px] font-bold text-slate-400">كاشير • وردية صباحية</p>
                             </div>
                          </div>
                          <span className="text-[9px] font-black text-emerald-500 bg-emerald-50 px-2 py-1 rounded-lg">نشط</span>
                       </div>
                     ))}
                  </div>
               </div>

               <div className="bg-[#0F172A] p-8 rounded-[2.5rem] text-white shadow-2xl relative overflow-hidden">
                  <div className="absolute -right-10 -bottom-10 w-40 h-40 bg-blue-500/10 rounded-full blur-3xl"></div>
                  <h4 className="font-black text-lg mb-6 flex items-center gap-3">
                    <Zap size={20} className="text-blue-400" /> ملخص العمليات اليومية
                  </h4>
                  <div className="grid grid-cols-2 gap-6">
                     <div className="p-6 bg-white/5 rounded-3xl border border-white/5">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">صافي النقدية</p>
                        <p className="text-2xl font-black text-blue-400">{(branchStats.revenue - branchStats.expenses).toLocaleString()} <span className="text-xs">ج.م</span></p>
                     </div>
                     <div className="p-6 bg-white/5 rounded-3xl border border-white/5">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">الطلبات المنجزة</p>
                        <p className="text-2xl font-black">٤٨ <span className="text-xs">طلب</span></p>
                     </div>
                  </div>
                  <button onClick={() => onNavigate('REPORTS')} className="w-full mt-8 py-4 bg-blue-600 rounded-2xl font-black text-sm flex items-center justify-center gap-3 hover:bg-blue-700 transition-all">
                     عرض تقرير الأداء المفصل <ArrowUpRight size={18} />
                  </button>
               </div>
            </div>
          </div>
        )}

        {activeTab === 'STOCK' && (
          <div className="animate-in slide-in-from-bottom duration-500 p-10 space-y-10">
             <div className="flex flex-col lg:flex-row gap-8">
                {/* قسم الطلبات */}
                <div className="flex-1 space-y-6">
                   <div className="flex items-center justify-between">
                      <h4 className="font-black text-slate-800 text-lg flex items-center gap-3">
                        <RefreshCw size={20} className="text-amber-500" /> تتبع التوريدات القادمة
                      </h4>
                      <button onClick={() => setShowRequestModal(true)} className="bg-blue-600 text-white px-6 py-2.5 rounded-xl font-black text-[10px] flex items-center gap-2 shadow-lg shadow-blue-100 hover:scale-105 transition-all">
                        <PlusCircle size={14}/> طلب توريد جديد
                      </button>
                   </div>
                   
                   <div className="space-y-4">
                      {sharedRequests.filter(r => r.branchId === selectedBranchId).length > 0 ? (
                        sharedRequests.filter(r => r.branchId === selectedBranchId).map(req => (
                          <div key={req.id} className="bg-slate-50 border border-slate-100 p-6 rounded-[2.2rem] flex items-center justify-between group hover:bg-white hover:shadow-xl transition-all">
                             <div className="flex items-center gap-4">
                                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                                  req.status === 'received'
                                    ? 'bg-emerald-50 text-emerald-600'
                                    : req.status === 'approved'
                                      ? 'bg-blue-50 text-blue-600'
                                      : 'bg-amber-50 text-amber-600 animate-pulse'
                                }`}>
                                   {req.status === 'received' ? <CheckCircle2 size={24}/> : <Truck size={24}/>}
                                </div>
                                <div>
                                   <p className="font-black text-slate-800">{req.materialName}</p>
                                   <p className="text-[10px] font-bold text-slate-400">{req.timestamp}</p>
                                </div>
                             </div>
                             <div className="text-center">
                                <span className="font-black text-lg text-slate-700">{req.qty} <span className="text-[10px] text-slate-400">{req.unit}</span></span>
                             </div>
                             <div>
                                {req.status === 'approved' ? (
                                   <button 
                                     onClick={() => handleConfirmArrival(req.id)}
                                     className="bg-emerald-600 text-white px-5 py-2 rounded-xl text-[10px] font-black shadow-lg hover:bg-emerald-700 transition-all active:scale-95"
                                   >
                                      تأكيد الاستلام
                                   </button>
                                ) : (
                                   <span className="text-[9px] font-black text-emerald-500 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-100 flex items-center gap-1">
                                      {/* Fix: Added missing icon Check */}
                                      <Check size={12}/>{req.status === 'pending' ? 'بانتظار اعتماد المخزن' : 'تم التوريد'}
                                   </span>
                                )}
                             </div>
                          </div>
                        ))
                      ) : (
                        <div className="py-20 text-center border-2 border-dashed border-slate-100 rounded-[2.5rem] opacity-30 grayscale">
                           <RefreshCw size={64} className="mx-auto mb-4" />
                           <p className="font-black text-slate-800">لا توجد طلبات توريد حالياً</p>
                        </div>
                      )}
                   </div>
                </div>

                {/* مخزون الفرع الحالي */}
                <div className="w-full lg:w-[400px] bg-slate-50/50 p-8 rounded-[3rem] border border-slate-100">
                   <h4 className="font-black text-slate-800 mb-6 flex items-center gap-3">
                      <Box size={20} className="text-blue-500" /> الرصيد المتوفر بالفرع
                   </h4>
                   <div className="space-y-3 max-h-[500px] overflow-y-auto custom-scrollbar pr-2">
                      {/* الخامات */}
                      {sharedMaterials.filter(m => m.scope === 'ALL_BRANCHES').map(m => (
                        <div key={m.id} className="bg-white p-4 rounded-2xl border border-slate-100 flex items-center justify-between shadow-sm">
                           <div>
                              <p className="font-black text-slate-700 text-sm">{m.name}</p>
                              <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">خامة أساسية</span>
                           </div>
                           <div className="text-left">
                              <p className="font-black text-emerald-600">0 {m.unit}</p>
                              <p className="text-[8px] font-black text-rose-500">تحت حد الأمان</p>
                           </div>
                        </div>
                      ))}
                      {/* المصنعات */}
                      {sharedManufactured.map(mi => (
                        <div key={mi.id} className="bg-blue-50 p-4 rounded-2xl border border-blue-100 flex items-center justify-between shadow-sm">
                           <div>
                              <p className="font-black text-blue-700 text-sm">{mi.name}</p>
                              <span className="text-[8px] font-black text-blue-400 uppercase tracking-widest">مادة مصنعة</span>
                           </div>
                           <div className="text-left">
                              <p className="font-black text-blue-600">0 {mi.unit}</p>
                           </div>
                        </div>
                      ))}
                   </div>
                </div>
             </div>
          </div>
        )}

        {activeTab === 'LOGISTICS' && (
          <div className="animate-in slide-in-from-bottom duration-500 p-10">
             <div className="flex items-center justify-between mb-8">
                <h4 className="font-black text-slate-800 text-lg">سجل الحركات اللوجستية (التوريدات والصادر)</h4>
             </div>
             <div className="space-y-6 relative before:absolute before:right-8 before:top-0 before:bottom-0 before:w-1 before:bg-slate-100 before:rounded-full">
                {sharedMovements.filter(m => m.branchId === selectedBranchId || m.toBranchId === selectedBranchId).length > 0 ? (
                  sharedMovements.filter(m => m.branchId === selectedBranchId || m.toBranchId === selectedBranchId).map((move, idx) => (
                    <div key={idx} className="relative pr-20">
                       <div className="absolute right-6 top-0 w-5 h-5 bg-white border-4 border-blue-600 rounded-full z-10 shadow-lg"></div>
                       <div className="bg-white p-6 rounded-[2.2rem] border border-slate-100 shadow-sm flex items-center justify-between hover:shadow-md transition-all">
                          <div className="flex items-center gap-6">
                             <div className="w-12 h-12 bg-slate-50 text-slate-400 rounded-2xl flex items-center justify-center">
                                <MoveDown size={24} />
                             </div>
                             <div>
                                <p className="font-black text-slate-800">{move.type}</p>
                                <div className="flex items-center gap-4 mt-1">
                                   <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1"><Clock size={12}/> {move.date}</span>
                                   <span className="text-[10px] font-black text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md">{move.itemName}</span>
                                </div>
                             </div>
                          </div>
                          <div className="text-left font-black text-xl text-slate-800">
                             {move.qty} <span className="text-xs text-slate-400 font-bold">وحدة</span>
                          </div>
                       </div>
                    </div>
                  ))
                ) : (
                  <div className="py-20 text-center opacity-30 grayscale">
                     <History size={64} className="mx-auto mb-4" />
                     <p className="font-black">لا توجد حركات مسجلة حالياً</p>
                  </div>
                )}
             </div>
          </div>
        )}
      </div>

      {/* مودال طلب توريد جديد */}
      {showRequestModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[200] flex items-center justify-center p-6 animate-in fade-in">
           <div className="bg-white rounded-[3.5rem] w-full max-w-xl p-12 shadow-2xl animate-in zoom-in duration-300 relative flex flex-col">
              <div className="flex justify-between items-center mb-10">
                 <div className="flex items-center gap-4">
                    <div className="w-14 h-14 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center shadow-inner">
                       <ShoppingCart size={28} />
                    </div>
                    <div>
                       <h3 className="text-2xl font-black text-slate-800">إنشاء طلب توريد</h3>
                       <p className="text-slate-400 text-sm font-bold">من المخزن الرئيسي إلى {currentBranch.name}</p>
                    </div>
                 </div>
                 <button onClick={() => setShowRequestModal(false)} className="p-3 bg-slate-50 text-slate-400 rounded-2xl hover:text-rose-600 transition-all"><X size={24} /></button>
              </div>

              <div className="space-y-8 mb-10">
                 <div className="space-y-2 text-right">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-2">اختر الصنف المطلوب (خامة أو مصنع)</label>
                    <div className="relative">
                       <select 
                         className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-black text-slate-800 focus:ring-4 focus:ring-blue-500/10 shadow-inner appearance-none"
                         value={selectedItemId}
                         onChange={e => setSelectedItemId(Number(e.target.value))}
                       >
                          <option value="0">اختر من القائمة...</option>
                          <optgroup label="الخامات الأساسية">
                             {sharedMaterials.filter(m => m.scope === 'ALL_BRANCHES').map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                          </optgroup>
                          <optgroup label="المواد المصنعة">
                             {sharedManufactured.map(mi => <option key={mi.id} value={mi.id}>{mi.name}</option>)}
                          </optgroup>
                       </select>
                       <ChevronDown className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 pointer-events-none" size={20} />
                    </div>
                 </div>

                 <div className="space-y-2 text-right">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-2">الكمية المطلوبة</label>
                    <div className="relative">
                       <input 
                         type="number" 
                         className="w-full bg-slate-50 border-none rounded-2xl px-6 py-5 font-black text-slate-800 text-center text-4xl shadow-inner outline-none focus:ring-4 focus:ring-blue-500/10"
                         value={qty === 0 ? '' : qty}
                         onChange={e => setQty(Number(e.target.value))}
                         placeholder="0"
                       />
                       <Package className="absolute right-6 top-1/2 -translate-y-1/2 text-slate-200" size={32} />
                    </div>
                 </div>
              </div>

              <div className="flex gap-4">
                 <button 
                  onClick={handleCreateRequest}
                  className="flex-1 bg-blue-600 text-white py-5 rounded-[2rem] font-black text-lg shadow-xl shadow-blue-200 active:scale-95 transition-all flex items-center justify-center gap-3"
                 >
                    {/* Fix: Added missing icon Send */}
                    <Send size={24} /> إرسال طلب التوريد
                 </button>
                 <button onClick={() => setShowRequestModal(false)} className="flex-1 bg-slate-100 text-slate-600 py-5 rounded-[2rem] font-black text-lg active:scale-95 transition-all">إلغاء</button>
              </div>
           </div>
        </div>
      )}
    </div>
  );
};

const StatCard = ({ title, value, icon, color, bg }: any) => (
  <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm flex items-center justify-between group hover:shadow-xl transition-all">
     <div>
        <p className="text-slate-400 text-[10px] font-black mb-1 uppercase tracking-widest">{title}</p>
        <h4 className="text-2xl font-black text-slate-800 tracking-tight">{value}</h4>
     </div>
     <div className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-110 duration-500 ${bg} ${color}`}>
        {/* Fix: Fixed type error in React.cloneElement by removing unnecessary cast on 'any' variable */}
        {React.cloneElement(icon, { size: 28 })}
     </div>
  </div>
);

const TabButton = ({ active, onClick, icon, label }: any) => (
  <button 
    onClick={onClick} 
    className={`px-8 py-3.5 rounded-2xl font-black text-xs flex items-center gap-2 transition-all ${
      active 
      ? 'bg-[#0F172A] text-white shadow-lg shadow-slate-200' 
      : 'text-slate-400 hover:bg-slate-50'
    }`}
  >
    {icon} {label}
  </button>
);

export default BranchesView;
