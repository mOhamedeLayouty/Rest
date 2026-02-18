
import React, { useState, useMemo } from 'react';
import { 
  Boxes, Search, AlertTriangle, Package, X, ShoppingCart, 
  Send, Truck, History, ArrowRightLeft, CheckCircle2, Ban, 
  ArrowLeftRight, Undo2, ClipboardCheck, Share2, Sparkles, Gauge, ShieldAlert,
  ChevronDown, CheckCircle, BarChart3, LayoutGrid, Layers, Landmark, 
  TrendingUp, Wallet, Receipt, AlertCircle, RefreshCcw, PlusCircle, Filter,
  Hammer, Factory, MoveRight, Beaker
} from 'lucide-react';
import { RawMaterial, Supplier, AppUser, SupplyOrder, MovementLog, Branch, ManufacturedItem, BranchRequest } from '../types';
import { approveTransferTransaction, logMovement } from '../api';

interface Props {
  user: AppUser;
  sharedMaterials: RawMaterial[];
  setSharedMaterials: React.Dispatch<React.SetStateAction<RawMaterial[]>>;
  sharedManufactured: ManufacturedItem[];
  setSharedManufactured: React.Dispatch<React.SetStateAction<ManufacturedItem[]>>;
  sharedRequests: BranchRequest[];
  setSharedRequests: React.Dispatch<React.SetStateAction<BranchRequest[]>>;
  sharedMovements: MovementLog[];
  setSharedMovements: React.Dispatch<React.SetStateAction<MovementLog[]>>;
  sharedSupplyOrders: SupplyOrder[];
  setSharedSupplyOrders: React.Dispatch<React.SetStateAction<SupplyOrder[]>>;
  sharedSuppliers: Supplier[];
  sharedBranches: Branch[];
}

// محاكاة لمخزون الفروع (تشمل الخامات والمصنعات)
const BRANCH_STOCK_MOCK = [
  { itemId: 1, branchId: 1, qty: 5 },
  { itemId: 100, branchId: 1, qty: 12 }, // مصنّع في فرع
  { itemId: 2, branchId: 2, qty: 8 },
];

const Inventory: React.FC<Props> = ({ 
  user, 
  sharedMaterials, 
  setSharedMaterials, 
  sharedManufactured,
  setSharedManufactured,
  sharedRequests, 
  setSharedRequests,
  sharedMovements,
  setSharedMovements,
  sharedSupplyOrders,
  setSharedSupplyOrders,
  sharedSuppliers,
  sharedBranches
}) => {
  const [activeTab, setActiveTab] = useState<'STOCK' | 'MANUFACTURED' | 'BRANCH_COMPARE' | 'ORDERS' | 'REQUESTS'>('STOCK');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterLowStock, setFilterLowStock] = useState(false);
  
  // Modal states
  const [showAddMaterialModal, setShowAddMaterialModal] = useState(false);
  const [showManufactureModal, setShowManufactureModal] = useState(false);
  const [showOrderModal, setShowOrderModal] = useState(false);
  const [isConfirmingMan, setIsConfirmingMan] = useState(false);

  // Form states
  const [selectedMaterial, setSelectedMaterial] = useState<RawMaterial | null>(null);
  const [selectedManItem, setSelectedManItem] = useState<ManufacturedItem | null>(null);
  const [manQty, setManQty] = useState(0);
  const [orderQty, setOrderQty] = useState<number>(0);
  const [selectedSupplierId, setSelectedSupplierId] = useState<number>(sharedSuppliers[0]?.ID || 0);

  // New Material Form
  const [newMatName, setNewMatName] = useState('');
  const [newMatUnit, setNewMatUnit] = useState<'كيلو' | 'لتر' | 'قطعة'>('كيلو');
  const [newMatMin, setNewMatMin] = useState(0);
  const [newMatCost, setNewMatCost] = useState(0);
  const [newMatScope, setNewMatScope] = useState<'MAIN_ONLY' | 'ALL_BRANCHES'>('MAIN_ONLY');

  const inventoryReport = useMemo(() => {
    const rawVal = sharedMaterials.reduce((acc, m) => acc + (m.currentQty * m.costPerUnit), 0);
    const criticalRaw = sharedMaterials.filter(m => m.currentQty < m.minQty);
    const criticalMan = sharedManufactured.filter(m => m.currentQty < m.minQty);
    
    return {
      totalValue: rawVal,
      criticalCount: criticalRaw.length + criticalMan.length,
      totalItems: sharedMaterials.length + sharedManufactured.length
    };
  }, [sharedMaterials, sharedManufactured]);

  const handleStartManufacture = () => {
    if (!selectedManItem || manQty <= 0) return;

    // 1. التحقق من الخامات
    let canProduce = true;
    selectedManItem.recipe.forEach(ri => {
      const mat = sharedMaterials.find(m => m.id === ri.materialId);
      if (!mat || mat.currentQty < ri.qtyPerUnit * manQty) canProduce = false;
    });

    if (!canProduce) {
      alert("الخامات غير كافية للتصنيع");
      return;
    }

    setIsConfirmingMan(true);
  };

  const handleExecuteManufacture = () => {
    if (!selectedManItem || manQty <= 0) return;

    // 2. خصم الخامات
    setSharedMaterials(prev => prev.map(m => {
      const part = selectedManItem.recipe.find(ri => ri.materialId === m.id);
      return part ? { ...m, currentQty: m.currentQty - (part.qtyPerUnit * manQty) } : m;
    }));

    // 3. إضافة للمخزن الرئيسي كمادة مصنعة
    setSharedManufactured(prev => prev.map(mi => 
      mi.id === selectedManItem.id ? { ...mi, currentQty: mi.currentQty + manQty } : mi
    ));

    // 4. تسجيل حركة
    setSharedMovements(prev => [{
      id: Date.now(),
      type: 'تصنيع داخلي',
      branchId: 0,
      itemName: selectedManItem.name,
      qty: manQty,
      value: 0,
      date: new Date().toLocaleString('ar-EG')
    }, ...prev]);
    logMovement({
      type: 'تصنيع داخلي',
      branchId: 0,
      itemName: selectedManItem.name,
      qty: manQty,
      value: 0,
    }).catch(() => {
      // keep optimistic movement log in UI
    });

    setIsConfirmingMan(false);
    setShowManufactureModal(false);
    setManQty(0);
  };

  const handleApproveRequest = (request: BranchRequest) => {
    if (user.permissions && !user.permissions.canApproveBranchRequest) {
      alert("ليس لديك صلاحية اعتماد طلبات الفروع");
      return;
    }
    // الخصم قد يكون من الخامات أو المصنعات
    const isMan = sharedManufactured.find(mi => mi.name === request.materialName);
    if (isMan && isMan.currentQty < request.qty) {
      alert("لا يمكن اعتماد الطلب: الكمية غير كافية في المخزن الرئيسي");
      return;
    }
    if (!isMan) {
      const mat = sharedMaterials.find(m => m.name === request.materialName);
      if (!mat || mat.currentQty < request.qty) {
        alert("لا يمكن اعتماد الطلب: الكمية غير كافية في المخزن الرئيسي");
        return;
      }
    }
    
    if (isMan) {
      setSharedManufactured(prev => prev.map(mi => 
        mi.id === isMan.id ? { ...mi, currentQty: mi.currentQty - request.qty } : mi
      ));
    } else {
      setSharedMaterials(prev => prev.map(m => 
        m.name === request.materialName ? { ...m, currentQty: m.currentQty - request.qty } : m
      ));
    }

    const availableQty = isMan
      ? isMan.currentQty
      : (sharedMaterials.find(m => m.name === request.materialName)?.currentQty || 0);
    approveTransferTransaction({
      request,
      availableQty,
    }).then((tx) => {
      setSharedRequests(prev => prev.map(r => r.id === request.id ? { ...r, status: 'approved' } : r));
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
      alert(err instanceof Error ? err.message : 'فشل اعتماد التحويل');
    });
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-20">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <InventoryStatCard title="قيمة الخامات" value={`${inventoryReport.totalValue.toLocaleString()} ج.م`} icon={<Wallet className="text-blue-600"/>} bg="bg-blue-50" />
        <InventoryStatCard title="نواقص (شاملة)" value={inventoryReport.criticalCount.toString()} icon={<AlertCircle className="text-rose-600"/>} bg="bg-rose-50" isAlert={inventoryReport.criticalCount > 0} active={filterLowStock} onClick={() => setFilterLowStock(!filterLowStock)} />
        <InventoryStatCard title="أصناف المخزن" value={inventoryReport.totalItems.toString()} icon={<Layers className="text-indigo-600"/>} bg="bg-indigo-50" />
      </div>

      <div className="flex flex-wrap gap-4 p-1.5 bg-white border border-slate-100 rounded-[2rem] shadow-sm overflow-x-auto no-scrollbar w-fit mx-auto">
         <button onClick={() => setActiveTab('STOCK')} className={`px-8 py-3.5 rounded-2xl font-black text-xs flex items-center gap-2 transition-all ${activeTab === 'STOCK' ? 'bg-[#0F172A] text-white shadow-lg' : 'text-slate-400 hover:bg-slate-50'}`}>
            <Package size={18} /> الخامات الأساسية
         </button>
         <button onClick={() => setActiveTab('MANUFACTURED')} className={`px-8 py-3.5 rounded-2xl font-black text-xs flex items-center gap-2 transition-all ${activeTab === 'MANUFACTURED' ? 'bg-[#0F172A] text-white shadow-lg' : 'text-slate-400 hover:bg-slate-50'}`}>
            <Hammer size={18} /> قسم التصنيع
         </button>
         <button onClick={() => setActiveTab('BRANCH_COMPARE')} className={`px-8 py-3.5 rounded-2xl font-black text-xs flex items-center gap-2 transition-all ${activeTab === 'BRANCH_COMPARE' ? 'bg-[#0F172A] text-white shadow-lg' : 'text-slate-400 hover:bg-slate-50'}`}>
            <Landmark size={18} /> مقارنة الفروع
         </button>
         <button onClick={() => setActiveTab('REQUESTS')} className={`px-8 py-3.5 rounded-2xl font-black text-xs flex items-center gap-2 transition-all relative ${activeTab === 'REQUESTS' ? 'bg-[#0F172A] text-white shadow-lg' : 'text-slate-400 hover:bg-slate-50'}`}>
            <RefreshCcw size={18} /> طلبات الفروع
         </button>
      </div>

      <div className="bg-white rounded-[3rem] shadow-sm border border-gray-100 overflow-hidden min-h-[600px] flex flex-col">
          {activeTab === 'STOCK' && (
            <div className="animate-in slide-in-from-bottom duration-500">
               <div className="p-8 border-b bg-slate-50/30 flex flex-col md:flex-row items-center justify-between gap-4">
                  <div className="flex items-center gap-4 flex-1 w-full relative">
                     <Search className="absolute right-4 text-slate-300" size={20} />
                     <input type="text" placeholder="بحث في الخامات..." className="bg-transparent border-none font-black text-slate-700 w-full pr-12 outline-none" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
                  </div>
                  <button onClick={() => setShowAddMaterialModal(true)} className="bg-blue-600 text-white px-6 py-2 rounded-xl font-black text-[10px] flex items-center gap-2 shadow-lg"><PlusCircle size={14}/> إضافة مادة خام</button>
               </div>
               <div className="overflow-x-auto">
                  <table className="w-full text-right border-collapse">
                    <thead>
                      <tr className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b">
                        <th className="px-10 py-8">المادة / النطاق</th>
                        <th className="px-10 py-8 text-center">المتوفر بالمخزن</th>
                        <th className="px-10 py-8 text-center">الحالة</th>
                        <th className="px-10 py-8 text-center">إجراء</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {sharedMaterials.filter(m => m.name.includes(searchTerm)).map(m => {
                        const isLow = m.currentQty < m.minQty;
                        return (
                          <tr key={m.id} className={isLow ? 'bg-rose-50/20' : ''}>
                            <td className="px-10 py-7">
                               <p className="font-black text-slate-800 text-base">{m.name}</p>
                               <span className="text-[8px] font-black px-2 py-0.5 rounded-md bg-slate-100 text-slate-500">{m.scope}</span>
                            </td>
                            <td className="px-10 py-7 text-center font-black text-lg">{m.currentQty} {m.unit}</td>
                            <td className="px-10 py-7 text-center">
                               <span className={`text-[10px] font-black ${isLow ? 'text-rose-500' : 'text-emerald-500'}`}>{isLow ? 'نقص حاد' : 'مستقر'}</span>
                            </td>
                            <td className="px-10 py-7 text-center">
                               <button onClick={() => {setSelectedMaterial(m); setShowOrderModal(true);}} className="p-3 bg-slate-900 text-white rounded-xl hover:bg-blue-600 transition-all"><Truck size={18}/></button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
               </div>
            </div>
          )}

          {activeTab === 'MANUFACTURED' && (
            <div className="p-8 animate-in slide-in-from-bottom duration-500 space-y-6">
               <h3 className="text-2xl font-black text-slate-800">إدارة إنتاج المصنعات</h3>
               <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                  {sharedManufactured.map(item => (
                    <div key={item.id} className="bg-white border border-slate-100 rounded-[2.5rem] p-8 shadow-sm hover:shadow-xl transition-all border-b-4 border-b-blue-600">
                       <div className="flex items-center justify-between mb-6">
                          <div className="w-14 h-14 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center"><Beaker size={28}/></div>
                          <button onClick={() => {setSelectedManItem(item); setShowManufactureModal(true); setIsConfirmingMan(false);}} className="bg-blue-600 text-white px-5 py-2 rounded-xl text-[10px] font-black shadow-lg">بدء التصنيع</button>
                       </div>
                       <h4 className="text-xl font-black text-slate-800">{item.name}</h4>
                       <div className="mt-4 flex justify-between items-center text-sm font-bold bg-slate-50 p-4 rounded-2xl">
                          <span className="text-slate-400">الرصيد الجاهز حالياً:</span>
                          <span className={item.currentQty < item.minQty ? 'text-rose-500' : 'text-blue-600'}>{item.currentQty} {item.unit}</span>
                       </div>
                    </div>
                  ))}
               </div>
            </div>
          )}

          {activeTab === 'BRANCH_COMPARE' && (
            <div className="animate-in slide-in-from-bottom duration-500">
               <div className="p-8 border-b bg-indigo-50/30">
                  <h3 className="text-xl font-black text-slate-800">مقارنة الخامات والمصنعات عبر الشبكة</h3>
               </div>
               <div className="overflow-x-auto">
                  <table className="w-full text-right border-collapse">
                     <thead>
                        <tr className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b">
                           <th className="px-10 py-6">الصنف</th>
                           <th className="px-10 py-6 text-center text-blue-600 bg-blue-50/50">المخزن الرئيسي</th>
                           <th className="px-10 py-6 text-center">فرع العشرين</th>
                           <th className="px-10 py-6 text-center">فرع الدقي</th>
                        </tr>
                     </thead>
                     <tbody className="divide-y divide-slate-100">
                        {/* عرض الخامات */}
                        {sharedMaterials.map(m => (
                           <tr key={m.id}>
                              <td className="px-10 py-6 font-black text-slate-800">{m.name} <span className="text-[9px] text-slate-400 font-bold">(خامة)</span></td>
                              <td className="px-10 py-6 text-center font-black text-blue-600 bg-blue-50/30">{m.currentQty} {m.unit}</td>
                              <td className="px-10 py-6 text-center font-bold">{BRANCH_STOCK_MOCK.find(b => b.itemId === m.id && b.branchId === 1)?.qty || 0}</td>
                              <td className="px-10 py-6 text-center font-bold">{BRANCH_STOCK_MOCK.find(b => b.itemId === m.id && b.branchId === 2)?.qty || 0}</td>
                           </tr>
                        ))}
                        {/* عرض المصنعات */}
                        {sharedManufactured.map(mi => (
                           <tr key={mi.id} className="bg-slate-50/20">
                              <td className="px-10 py-6 font-black text-blue-800">{mi.name} <span className="text-[9px] text-blue-400 font-bold">(مصنع داخلي)</span></td>
                              <td className="px-10 py-6 text-center font-black text-blue-600 bg-blue-50/50">{mi.currentQty} {mi.unit}</td>
                              <td className="px-10 py-6 text-center font-bold">{BRANCH_STOCK_MOCK.find(b => b.itemId === mi.id && b.branchId === 1)?.qty || 0}</td>
                              <td className="px-10 py-6 text-center font-bold">{BRANCH_STOCK_MOCK.find(b => b.itemId === mi.id && b.branchId === 2)?.qty || 0}</td>
                           </tr>
                        ))}
                     </tbody>
                  </table>
               </div>
            </div>
          )}

          {activeTab === 'REQUESTS' && (
            <div className="p-8">
               <h3 className="text-xl font-black text-slate-800 mb-6 flex items-center gap-3"><RefreshCcw className="text-amber-600" /> طلبات توريد الفروع</h3>
               <div className="overflow-x-auto">
                  <table className="w-full text-right">
                     <thead>
                        <tr className="bg-slate-50 text-[10px] font-black text-slate-400 border-b uppercase">
                           <th className="px-10 py-6">الفرع</th>
                           <th className="px-10 py-6 text-center">الصنف المطلوب</th>
                           <th className="px-10 py-6 text-center">الكمية</th>
                           <th className="px-10 py-6 text-center">الحالة</th>
                           <th className="px-10 py-6 text-center">الإجراء</th>
                        </tr>
                     </thead>
                     <tbody className="divide-y divide-slate-100">
                        {sharedRequests.map(req => (
                           <tr key={req.id}>
                              <td className="px-10 py-6 font-black">{req.branchName}</td>
                              <td className="px-10 py-6 text-center font-black text-blue-600">{req.materialName}</td>
                              <td className="px-10 py-6 text-center font-black">{req.qty} {req.unit}</td>
                              <td className="px-10 py-6 text-center">
                                <span className="bg-amber-50 text-amber-600 px-3 py-1 rounded-full text-[9px] font-black">
                                  {req.status === 'pending' ? 'بانتظار الصرف' : req.status === 'approved' ? 'تم الصرف' : 'تم الاستلام'}
                                </span>
                              </td>
                              <td className="px-10 py-6 text-center">
                                 {req.status === 'pending' && <button onClick={() => handleApproveRequest(req)} className="bg-blue-600 text-white px-5 py-2 rounded-xl text-[10px] font-black flex items-center gap-2 shadow-lg"><CheckCircle size={14}/> تنفيذ الصرف</button>}
                              </td>
                           </tr>
                        ))}
                     </tbody>
                  </table>
               </div>
            </div>
          )}
      </div>

      {/* Modal: Manufacture Only */}
      {showManufactureModal && selectedManItem && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[200] flex items-center justify-center p-6 animate-in fade-in">
           <div className="bg-white rounded-[3.5rem] w-full max-w-xl p-10 shadow-2xl animate-in zoom-in duration-300">
              <div className="flex justify-between items-center mb-8">
                 <div className="flex items-center gap-4">
                    <div className="w-14 h-14 bg-blue-600 text-white rounded-2xl flex items-center justify-center shadow-lg"><Factory size={32} /></div>
                    <h3 className="text-2xl font-black text-slate-800">تصنيع داخلي للمخزن</h3>
                 </div>
                 <button onClick={() => {setShowManufactureModal(false); setIsConfirmingMan(false);}} className="p-3 bg-slate-50 text-slate-400 rounded-2xl hover:text-rose-600"><X size={24} /></button>
              </div>

              {!isConfirmingMan ? (
                <>
                  <div className="space-y-6 mb-10 text-right">
                    <p className="font-bold text-slate-500">جاري تصنيع: <span className="text-blue-600">{selectedManItem.name}</span></p>
                    <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">الكمية المراد إنتاجها</label>
                        <input type="number" className="w-full bg-slate-50 border-none rounded-2xl px-6 py-5 font-black text-center text-5xl text-blue-600 shadow-inner outline-none" value={manQty} onChange={e => setManQty(Number(e.target.value))} placeholder="0" />
                    </div>
                    <div className="bg-blue-50 p-6 rounded-[2rem] border border-blue-100 space-y-2">
                        <p className="text-[10px] font-black text-blue-600 uppercase tracking-widest mb-2">الاستهلاك المتوقع من الخامات:</p>
                        {selectedManItem.recipe.map((ri, i) => (
                          <div key={i} className="flex justify-between items-center text-xs font-bold text-slate-700">
                              <span>{ri.materialName}</span>
                              <span>{ri.qtyPerUnit * manQty}</span>
                          </div>
                        ))}
                    </div>
                  </div>
                  <button onClick={handleStartManufacture} className="w-full bg-blue-600 text-white py-5 rounded-[2rem] font-black text-lg shadow-xl shadow-blue-200">إتمام التصنيع وإضافة للمخزن</button>
                </>
              ) : (
                <div className="text-center py-10 space-y-8 animate-in zoom-in duration-300">
                   <div className="w-20 h-20 bg-amber-50 text-amber-500 rounded-full flex items-center justify-center mx-auto border-4 border-amber-100">
                      <AlertTriangle size={40} />
                   </div>
                   <div className="space-y-2">
                      <h4 className="text-xl font-black text-slate-800">تأكيد عملية الإنتاج</h4>
                      <p className="text-slate-500 font-bold">Are you sure you want to manufacture {manQty} of {selectedManItem.name}?</p>
                      <p className="text-[10px] text-slate-400 font-black uppercase mt-4 tracking-widest">سيتم خصم الخامات فوراً من رصيد المخزن الرئيسي</p>
                   </div>
                   <div className="flex gap-4">
                      <button onClick={handleExecuteManufacture} className="flex-1 bg-blue-600 text-white py-4 rounded-2xl font-black shadow-lg shadow-blue-200">نعم، تأكيد الإنتاج</button>
                      <button onClick={() => setIsConfirmingMan(false)} className="flex-1 bg-slate-100 text-slate-600 py-4 rounded-2xl font-black">تراجع</button>
                   </div>
                </div>
              )}
           </div>
        </div>
      )}
    </div>
  );
};

const InventoryStatCard = ({ title, value, icon, bg, isAlert, onClick, active }: any) => (
  <button onClick={onClick} className={`bg-white p-8 rounded-[2.5rem] border shadow-sm flex items-center justify-between group hover:shadow-xl transition-all w-full text-right ${active ? 'ring-2 ring-blue-600 border-blue-600' : isAlert ? 'ring-2 ring-rose-500 border-rose-500 ring-offset-2' : 'border-gray-100'}`}>
     <div>
        <p className="text-slate-400 text-[10px] font-black mb-1 uppercase tracking-widest">{title}</p>
        <h4 className="text-2xl font-black text-slate-800 tracking-tight">{value}</h4>
     </div>
     <div className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-110 duration-500 ${bg}`}>{icon}</div>
  </button>
);

export default Inventory;
