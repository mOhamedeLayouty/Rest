
import React, { useState, useMemo } from 'react';
import { 
  Users, Phone, MapPin, Search, Plus, 
  UserPlus, Star, ShoppingBag, Calendar, 
  ChevronLeft, MoreHorizontal, Edit, Trash2,
  PhoneCall, MapPinned, History, Sparkles, X, Save, StickyNote, PlusCircle, MessageSquare, Eye, ChevronRight, UserCircle,
  ReceiptText, Clock, CreditCard
} from 'lucide-react';
import { Customer } from '../types';
import { createCustomer } from '../api';

const INITIAL_CUSTOMERS: Customer[] = [
  { 
    cust_id: 1, 
    cust_name: 'أحمد محمود العلي', 
    phones: ['0123456789', '01099887766'], 
    addresses: ['الدقي، شارع النيل، عمارة ٢، الدور الثالث'], 
    zoneName: 'حي الدقي',
    zoneCost: 15,
    totalSpent: 4500, 
    orderCount: 12, 
    lastVisit: '2024-05-15',
    notes: ['يفضل الطعام حار قليلاً', 'طلب توصيل دائم لباب الشقة'],
    orderHistory: [
      { id: 501, date: '2024-05-15', total: 185, itemsSummary: '٢ برجر دجاج كلاسيك، ١ بيبسي' },
      { id: 482, date: '2024-05-02', total: 120, itemsSummary: '١ برجر لحم مشوي، ١ بطاطس' },
      { id: 450, date: '2024-04-20', total: 95, itemsSummary: '١ برجر دجاج كلاسيك، ١ بيبسي' }
    ]
  },
  { 
    cust_id: 2, 
    cust_name: 'سارة خالد', 
    phones: ['01122334455'], 
    addresses: ['حي النرجس، التجمع الخامس'], 
    zoneName: 'حي النرجس',
    zoneCost: 25,
    totalSpent: 1250, 
    orderCount: 4, 
    lastVisit: '2024-05-10',
    notes: ['حساسية من المكسرات'],
    orderHistory: [
      { id: 495, date: '2024-05-10', total: 320, itemsSummary: '٢ برجر لحم مشوي، ٢ بيبسي' },
      { id: 410, date: '2024-04-05', total: 150, itemsSummary: '١ برجر دجاج كلاسيك، ١ بطاطس كبير' }
    ]
  },
  { 
    cust_id: 3, 
    cust_name: 'عبدالله فهد', 
    phones: ['01277788899'], 
    addresses: ['شارع العشرين، فيصل'], 
    zoneName: 'فيصل وعشرين',
    zoneCost: 10,
    totalSpent: 8900, 
    orderCount: 28, 
    lastVisit: '2024-05-16',
    notes: ['عميل VIP - خصم دائم 10%', 'يفضل صصوص الشيدر زيادة'],
    orderHistory: [
      { id: 510, date: '2024-05-16', total: 95, itemsSummary: '١ برجر دجاج كلاسيك، ١ بيبسي' },
      { id: 488, date: '2024-05-08', total: 240, itemsSummary: '٢ برجر لحم مشوي، ١ بطاطس كبير' },
      { id: 460, date: '2024-04-28', total: 310, itemsSummary: '٣ برجر دجاج، ٢ بيبسي' }
    ]
  },
];

interface Props {
  sharedCustomers: Customer[];
  setSharedCustomers: React.Dispatch<React.SetStateAction<Customer[]>>;
}

const Customers: React.FC<Props> = ({ sharedCustomers, setSharedCustomers }) => {
  const customers = sharedCustomers && sharedCustomers.length > 0 ? sharedCustomers : INITIAL_CUSTOMERS;
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [viewingCustomer, setViewingCustomer] = useState<Customer | null>(null);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newZone, setNewZone] = useState('');

  // ميزة البحث اللحظي المتطور (Instant Search)
  const filteredCustomers = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return customers;
    
    return customers.filter(c => 
      c.cust_name.toLowerCase().includes(term) || 
      c.phones.some(p => p.includes(term)) ||
      c.addresses.some(a => a.toLowerCase().includes(term)) ||
      (c.zoneName && c.zoneName.toLowerCase().includes(term))
    );
  }, [customers, searchTerm]);

  const getRank = (spent: number) => {
    if (spent >= 7000) return { label: 'ماسي', color: 'bg-indigo-50 text-indigo-600', icon: <Sparkles size={12}/> };
    if (spent >= 3000) return { label: 'ذهبي', color: 'bg-amber-50 text-amber-600', icon: <Star size={12} fill="currentColor"/> };
    return { label: 'فضي', color: 'bg-slate-50 text-slate-500', icon: <Star size={12}/> };
  };

  const handleAddCustomer = async () => {
    if (!newName.trim() || !newPhone.trim()) return;
    try {
      const created = await createCustomer({
        cust_name: newName.trim(),
        phones: [newPhone.trim()],
        addresses: newAddress.trim() ? [newAddress.trim()] : [],
        zoneName: newZone.trim() || undefined,
      });
      setSharedCustomers(prev => [created, ...prev]);
      setShowAddModal(false);
      setNewName('');
      setNewPhone('');
      setNewAddress('');
      setNewZone('');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to create customer');
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
           <div className="flex items-center gap-4">
              <div className="bg-blue-600 p-3 rounded-2xl text-white shadow-xl shadow-blue-600/20">
                 <Users size={28} />
              </div>
              <div>
                 <h2 className="text-3xl font-black text-slate-800 tracking-tight">إدارة قاعدة العملاء</h2>
                 <p className="text-slate-400 text-sm font-medium">سجل المبيعات، العناوين، وتفضيلات العملاء</p>
              </div>
           </div>
        </div>
        <button 
          onClick={() => setShowAddModal(true)}
          className="bg-[#0F172A] text-white px-8 py-4 rounded-2xl font-black flex items-center gap-3 hover:bg-slate-800 transition-all shadow-xl active:scale-95"
        >
          <UserPlus size={20} /> إضافة عميل جديد
        </button>
      </div>

      {/* حقل البحث اللحظي */}
      <div className="relative group">
        <Search className={`absolute right-6 top-1/2 -translate-y-1/2 transition-colors duration-300 ${searchTerm ? 'text-blue-500' : 'text-slate-300'}`} size={20} />
        <input
          type="text"
          placeholder="بحث فوري بالاسم، رقم الهاتف أو العنوان..."
          className="w-full pr-16 pl-6 py-4 bg-white border border-slate-100 rounded-[1.5rem] shadow-sm outline-none focus:ring-4 focus:ring-blue-500/10 font-black text-slate-700 transition-all"
          value={searchTerm}
          onChange={e => setSearchTerm(e.target.value)}
        />
        {searchTerm && (
           <button 
              onClick={() => setSearchTerm('')}
              className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-300 hover:text-rose-500 transition-colors"
           >
              <X size={18} />
           </button>
        )}
      </div>

      <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden overflow-x-auto">
         <table className="w-full text-right border-collapse min-w-[900px]">
            <thead>
               <tr className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b">
                  <th className="px-8 py-6">الاسم والدرجة</th>
                  <th className="px-8 py-6">رقم الهاتف</th>
                  <th className="px-8 py-6">المنطقة</th>
                  <th className="px-8 py-6 text-center">إجمالي المشتريات</th>
                  <th className="px-8 py-6 text-center">الطلبات</th>
                  <th className="px-8 py-6 text-center">آخر زيارة</th>
                  <th className="px-8 py-6 text-center">الإجراءات</th>
               </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
               {filteredCustomers.map(c => {
                  const rank = getRank(c.totalSpent);
                  return (
                    <tr key={c.cust_id} className="hover:bg-slate-50 transition-colors group cursor-pointer" onClick={() => setViewingCustomer(c)}>
                       <td className="px-8 py-5">
                          <div className="flex items-center gap-4">
                             <div className="w-10 h-10 bg-slate-100 rounded-xl flex items-center justify-center text-slate-400 group-hover:bg-blue-600 group-hover:text-white transition-all">
                                <UserCircle size={22} />
                             </div>
                             <div>
                                <p className="font-black text-slate-800 text-sm">{c.cust_name}</p>
                                <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[9px] font-black mt-1 ${rank.color}`}>
                                   {rank.icon} {rank.label}
                                </span>
                             </div>
                          </div>
                       </td>
                       <td className="px-8 py-5 font-bold text-slate-600 text-sm">{c.phones[0]}</td>
                       <td className="px-8 py-5 font-black text-slate-500 text-xs">{c.zoneName || 'غير محدد'}</td>
                       <td className="px-8 py-5 text-center font-black text-blue-600">{c.totalSpent.toLocaleString()} ج.م</td>
                       <td className="px-8 py-5 text-center font-black text-slate-800">{c.orderCount}</td>
                       <td className="px-8 py-5 text-center font-bold text-slate-400 text-xs">{c.lastVisit}</td>
                       <td className="px-8 py-5 text-center">
                          <button className="p-2 bg-slate-50 text-slate-400 rounded-lg group-hover:bg-blue-50 group-hover:text-blue-600 transition-all">
                             <Eye size={18} />
                          </button>
                       </td>
                    </tr>
                  );
               })}
            </tbody>
         </table>
         {filteredCustomers.length === 0 && (
            <div className="p-20 text-center opacity-30 grayscale flex flex-col items-center">
               <Search size={64} className="mb-4 text-slate-200" />
               <p className="font-black text-lg text-slate-800">لم يتم العثور على أي عملاء تطابق بحثك</p>
               <p className="text-xs font-bold text-slate-500 mt-1">جرب البحث برقم هاتف أو اسم مختلف</p>
            </div>
         )}
      </div>

      {/* MODAL: View Customer Profile */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[210] flex items-center justify-center p-6 animate-in fade-in">
          <div className="bg-white rounded-[2.5rem] w-full max-w-xl p-8 shadow-2xl">
            <h3 className="text-2xl font-black text-slate-800 mb-6">إضافة عميل جديد</h3>
            <div className="space-y-4">
              <input className="w-full bg-slate-50 rounded-2xl p-4 font-black" placeholder="اسم العميل" value={newName} onChange={e => setNewName(e.target.value)} />
              <input className="w-full bg-slate-50 rounded-2xl p-4 font-black" placeholder="رقم الهاتف" value={newPhone} onChange={e => setNewPhone(e.target.value)} />
              <input className="w-full bg-slate-50 rounded-2xl p-4 font-black" placeholder="العنوان" value={newAddress} onChange={e => setNewAddress(e.target.value)} />
              <input className="w-full bg-slate-50 rounded-2xl p-4 font-black" placeholder="المنطقة" value={newZone} onChange={e => setNewZone(e.target.value)} />
            </div>
            <div className="flex gap-3 mt-8">
              <button onClick={handleAddCustomer} className="flex-1 bg-blue-600 text-white py-4 rounded-2xl font-black">حفظ</button>
              <button onClick={() => setShowAddModal(false)} className="flex-1 bg-slate-100 py-4 rounded-2xl font-black text-slate-600">إلغاء</button>
            </div>
          </div>
        </div>
      )}

      {viewingCustomer && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[200] flex items-center justify-end p-0 md:p-6 animate-in fade-in">
           <div className="bg-white h-full md:h-auto md:rounded-[3rem] w-full max-w-2xl p-8 md:p-12 shadow-2xl animate-in slide-in-from-left duration-500 overflow-y-auto custom-scrollbar relative flex flex-col">
              <button onClick={() => setViewingCustomer(null)} className="absolute top-8 left-8 p-3 bg-slate-50 text-slate-400 rounded-2xl hover:bg-rose-50 hover:text-rose-600 transition-all z-10"><X size={24} /></button>
              
              <div className="flex flex-col items-center text-center mb-10 pt-4">
                 <div className="w-24 h-24 bg-blue-50 rounded-[2.5rem] flex items-center justify-center text-blue-600 shadow-inner mb-6">
                    <Users size={48} />
                 </div>
                 <h3 className="text-3xl font-black text-slate-800">{viewingCustomer.cust_name}</h3>
                 <div className="flex gap-2 mt-2">
                    <span className="bg-slate-50 text-slate-500 px-4 py-1.5 rounded-full text-xs font-black border border-slate-100">عميل رقم: #{viewingCustomer.cust_id}</span>
                 </div>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-8">
                 <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">إجمالي المبيعات</p>
                    <p className="text-xl font-black text-blue-600">{viewingCustomer.totalSpent.toLocaleString()} ج.م</p>
                 </div>
                 <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">عدد الطلبات</p>
                    <p className="text-xl font-black text-slate-800">{viewingCustomer.orderCount} طلب</p>
                 </div>
              </div>

              <div className="space-y-8 flex-1">
                 {/* أرقام الهواتف */}
                 <div>
                    <h4 className="font-black text-slate-800 flex items-center gap-3 mb-4"><Phone size={18} className="text-blue-500"/> أرقام التواصل</h4>
                    <div className="flex flex-wrap gap-2">
                       {viewingCustomer.phones.map(p => (
                         <span key={p} className="bg-blue-50 text-blue-600 px-5 py-2.5 rounded-2xl font-black text-sm border border-blue-100">{p}</span>
                       ))}
                    </div>
                 </div>

                 {/* العناوين */}
                 <div>
                    <h4 className="font-black text-slate-800 flex items-center gap-3 mb-4"><MapPin size={18} className="text-amber-500"/> العناوين والمنطقة</h4>
                    <div className="space-y-3">
                       {viewingCustomer.addresses.map((a, i) => (
                         <div key={i} className="p-5 bg-amber-50/30 rounded-2xl border border-amber-100/50 flex flex-col gap-1">
                            <p className="font-bold text-slate-700 text-sm leading-relaxed">{a}</p>
                            <span className="text-[10px] font-black text-amber-600 uppercase">المنطقة المسجلة: {viewingCustomer.zoneName || 'غير محددة'}</span>
                         </div>
                       ))}
                    </div>
                 </div>

                 {/* سجل الطلبات السابقة */}
                 <div>
                    <h4 className="font-black text-slate-800 flex items-center gap-3 mb-4">
                       <History size={18} className="text-indigo-500"/> سجل الطلبات السابقة
                    </h4>
                    <div className="space-y-3">
                       {viewingCustomer.orderHistory && viewingCustomer.orderHistory.length > 0 ? (
                          viewingCustomer.orderHistory.map(order => (
                             <div key={order.id} className="bg-white border border-slate-100 rounded-[2rem] p-5 hover:border-indigo-100 hover:shadow-lg transition-all group">
                                <div className="flex justify-between items-start mb-3">
                                   <div className="flex items-center gap-3">
                                      <div className="w-10 h-10 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center">
                                         <ReceiptText size={20} />
                                      </div>
                                      <div>
                                         <p className="font-black text-slate-800 text-xs">طلب رقم #{order.id}</p>
                                         <p className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                                            <Clock size={10} /> {order.date}
                                         </p>
                                      </div>
                                   </div>
                                   <div className="text-left">
                                      <p className="font-black text-indigo-600 text-sm">{order.total} ج.م</p>
                                   </div>
                                </div>
                                <div className="bg-slate-50 p-3 rounded-xl">
                                   <p className="text-[11px] font-bold text-slate-600 leading-relaxed italic">
                                      "{order.itemsSummary}"
                                   </p>
                                </div>
                             </div>
                          ))
                       ) : (
                          <div className="text-center py-10 opacity-30 grayscale flex flex-col items-center">
                             <History size={48} className="mb-2" />
                             <p className="font-black text-xs">لا يوجد سجل طلبات سابق</p>
                          </div>
                       )}
                    </div>
                 </div>

                 {/* ملاحظات */}
                 {viewingCustomer.notes && viewingCustomer.notes.length > 0 && (
                   <div>
                      <h4 className="font-black text-slate-800 flex items-center gap-3 mb-4"><StickyNote size={18} className="text-emerald-500"/> تفضيلات وم ملاحظات</h4>
                      <div className="space-y-2">
                         {viewingCustomer.notes.map((n, i) => (
                           <div key={i} className="p-4 bg-emerald-50/30 rounded-2xl border border-emerald-100/50 text-xs font-bold text-slate-600">{n}</div>
                         ))}
                      </div>
                   </div>
                 )}
              </div>

              <div className="mt-12 flex gap-4 pt-6 border-t border-slate-100">
                 <button className="flex-1 bg-[#0F172A] text-white py-5 rounded-[2rem] font-black text-lg flex items-center justify-center gap-3 shadow-xl active:scale-95 transition-all">
                    <History size={24} /> عرض السجل المالي
                 </button>
                 <button className="p-5 bg-slate-100 text-slate-600 rounded-[2rem] hover:bg-slate-200 transition-all"><Edit size={24} /></button>
              </div>
           </div>
        </div>
      )}
    </div>
  );
};

export default Customers;
