
import React, { useState, useMemo } from 'react';
import { Bike, CheckCircle, Clock, Navigation, MapPin, User, DollarSign, Search, Filter, History, ChevronRight, X, Check, Truck, UserCheck, ChevronLeft, Lock, Send, Trophy, LayoutGrid, Receipt, Phone, ListOrdered, ShoppingBag, MapPinned } from 'lucide-react';
import { Order, InvoiceDetail } from '../types';

const MOCK_DRIVERS = ['محمد الطيار', 'إبراهيم حسن', 'ياسر خالد', 'سيد ريتمو', 'أحمد فاست'];

interface Props {
  sharedOrders: Order[];
  setSharedOrders: React.Dispatch<React.SetStateAction<Order[]>>;
}

const DeliveryLog: React.FC<Props> = ({ sharedOrders, setSharedOrders }) => {
  const [viewMode, setViewMode] = useState<'active' | 'history'>('active');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDriverFilter, setSelectedDriverFilter] = useState<string | null>(null);
  const [selectedOrderForDriver, setSelectedOrderForDriver] = useState<number | null>(null);
  const [viewingOrder, setViewingOrder] = useState<Partial<Order> | null>(null);

  const deliveries = useMemo(
    () => sharedOrders.filter(order => order.orderType === 'delivery'),
    [sharedOrders]
  );

  const driverStats = useMemo(() => {
    return MOCK_DRIVERS.map(driver => {
      const orders = deliveries.filter(d => d.driverName === driver);
      return {
        name: driver,
        count: orders.length,
        totalCash: orders.reduce((sum, o) => sum + (o.total || 0), 0)
      };
    }).sort((a, b) => b.count - a.count);
  }, [deliveries]);

  const handleConfirmPayment = (id: number) => {
    setSharedOrders(prev => prev.map(order => 
      order.id === id ? { ...order, deliveryStatus: 'paid' } : order
    ));
    if (viewingOrder?.id === id) setViewingOrder(prev => prev ? { ...prev, deliveryStatus: 'paid' } : null);
  };

  const handleAssignDriver = (orderId: number, driver: string) => {
    setSharedOrders(prev => prev.map(order => 
      order.id === orderId ? { ...order, driverName: driver } : order
    ));
    setSelectedOrderForDriver(null);
    if (viewingOrder?.id === orderId) setViewingOrder(prev => prev ? { ...prev, driverName: driver } : null);
  };

  const handleStartDelivery = (id: number) => {
    setSharedOrders(prev => prev.map(order => 
      order.id === id ? { ...order, deliveryStatus: 'on_way' } : order
    ));
    if (viewingOrder?.id === id) setViewingOrder(prev => prev ? { ...prev, deliveryStatus: 'on_way' } : null);
  };

  const filteredDeliveries = deliveries.filter(order => {
    const matchesSearch = (order.driverName?.includes(searchTerm) || order.customer?.cust_name.includes(searchTerm) || order.id?.toString().includes(searchTerm));
    const matchesView = viewMode === 'active' 
      ? order.deliveryStatus !== 'paid' 
      : order.deliveryStatus === 'paid';
    const matchesDriver = !selectedDriverFilter || order.driverName === selectedDriverFilter;
    
    return matchesSearch && matchesView && matchesDriver;
  });

  const getStatusStyle = (status: string) => {
    switch (status) {
      case 'on_way': return 'bg-amber-50 text-amber-600 border-amber-100';
      case 'delivered': return 'bg-blue-50 text-blue-600 border-blue-100';
      case 'paid': return 'bg-emerald-50 text-emerald-600 border-emerald-100';
      case 'preparing': return 'bg-slate-50 text-slate-400 border-slate-100';
      default: return 'bg-slate-50 text-slate-600 border-slate-100';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'preparing': return 'جاري التجهيز';
      case 'on_way': return 'في الطريق للعميل';
      case 'delivered': return 'تم التوصيل (انتظار توريد)';
      case 'paid': return 'تم توريد النقدية';
      default: return 'غير معروف';
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-20">
      <div className="flex flex-col lg:flex-row items-center justify-between gap-6">
        <div>
          <h2 className="text-3xl font-black text-slate-800 tracking-tight">تتبع الطيارين واللوجستيات</h2>
          <p className="text-slate-400 text-sm font-medium mt-1">مراقبة أداء المندوبين وقفل التعديل فور خروج الطلب</p>
        </div>
        
        <div className="flex gap-2 p-1.5 bg-white border rounded-[1.8rem] shadow-sm">
           <button 
             onClick={() => setViewMode('active')} 
             className={`px-8 py-3 rounded-2xl font-black text-xs transition-all ${viewMode === 'active' ? 'bg-[#0F172A] text-white shadow-lg' : 'text-slate-400 hover:bg-slate-50'}`}
           >
             الطلبات النشطة
           </button>
           <button 
             onClick={() => setViewMode('history')} 
             className={`px-8 py-3 rounded-2xl font-black text-xs transition-all ${viewMode === 'history' ? 'bg-[#0F172A] text-white shadow-lg' : 'text-slate-400 hover:bg-slate-50'}`}
           >
             الأرشيف المورد
           </button>
        </div>
      </div>

      <div className="bg-white p-6 rounded-[2.5rem] shadow-sm border border-slate-100">
         <div className="flex items-center justify-between mb-6 px-4">
            <h4 className="font-black text-slate-800 flex items-center gap-2">
               <Trophy className="text-amber-500" size={20} /> أداء الطيارين اليوم
            </h4>
            {selectedDriverFilter && (
              <button 
                onClick={() => setSelectedDriverFilter(null)}
                className="text-[10px] font-black text-rose-500 hover:underline flex items-center gap-1"
              >
                <X size={12}/> عرض جميع الطيارين
              </button>
            )}
         </div>
         <div className="flex gap-4 overflow-x-auto pb-2 no-scrollbar px-2">
            {driverStats.map((stat, idx) => (
               <button 
                 key={stat.name}
                 onClick={() => setSelectedDriverFilter(stat.name === selectedDriverFilter ? null : stat.name)}
                 className={`flex-shrink-0 min-w-[180px] p-5 rounded-[2rem] border-2 transition-all relative group ${
                   selectedDriverFilter === stat.name 
                   ? 'bg-[#0F172A] border-[#0F172A] text-white shadow-xl' 
                   : 'bg-slate-50 border-transparent hover:border-blue-200 text-slate-700'
                 }`}
               >
                  {idx === 0 && stat.count > 0 && (
                    <div className="absolute -top-2 -right-2 bg-amber-500 text-white p-1.5 rounded-full shadow-lg">
                       <Trophy size={14} />
                    </div>
                  )}
                  <p className="font-black text-sm mb-1 text-right">{stat.name}</p>
                  <div className="flex items-center justify-between mt-3">
                     <div className="text-right">
                        <p className={`text-[9px] font-black uppercase ${selectedDriverFilter === stat.name ? 'text-slate-400' : 'text-slate-400'}`}>الطلبات</p>
                        <p className="font-black text-lg leading-none">{stat.count}</p>
                     </div>
                     <div className="text-left">
                        <p className={`text-[9px] font-black uppercase ${selectedDriverFilter === stat.name ? 'text-slate-400' : 'text-slate-400'}`}>التحصيل</p>
                        <p className="font-black text-sm leading-none">{stat.totalCash} <span className="text-[9px]">ج.م</span></p>
                     </div>
                  </div>
               </button>
            ))}
         </div>
      </div>

      <div className="bg-white rounded-[3rem] shadow-sm border border-slate-100 overflow-hidden min-h-[500px]">
         <div className="p-8 border-b bg-slate-50/30 flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="flex items-center gap-4 flex-1 w-full md:w-auto relative">
               <Search className="absolute right-0 text-slate-300" size={24} />
               <input 
                 type="text" 
                 placeholder="بحث برقم الطلب أو المندوب أو العميل..." 
                 className="bg-transparent border-none font-black text-slate-700 w-full pr-10 outline-none"
                 value={searchTerm}
                 onChange={e => setSearchTerm(e.target.value)}
               />
            </div>
            {selectedDriverFilter && (
               <div className="bg-blue-50 text-blue-600 px-4 py-2 rounded-xl text-[10px] font-black flex items-center gap-2">
                  <User size={14}/> تصفية حسب: {selectedDriverFilter}
                  <button onClick={() => setSelectedDriverFilter(null)} className="hover:text-rose-500 transition-colors"><X size={14}/></button>
               </div>
            )}
         </div>

         <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
               <thead>
                  <tr className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b">
                     <th className="px-10 py-6">الطلب</th>
                     <th className="px-10 py-6 text-center">المندوب</th>
                     <th className="px-10 py-6">العميل / العنوان</th>
                     <th className="px-10 py-6 text-center">المبلغ</th>
                     <th className="px-10 py-6 text-center">الحالة</th>
                     <th className="px-10 py-6 text-center">الإجراء</th>
               </tr>
               </thead>
               <tbody className="divide-y divide-slate-100">
                  {filteredDeliveries.map(order => (
                     <tr 
                      key={order.id} 
                      className="hover:bg-slate-50 transition-all group cursor-pointer"
                      onClick={() => setViewingOrder(order)}
                     >
                        <td className="px-10 py-6">
                           <div className="flex flex-col">
                              <span className="font-black text-slate-800">#{order.id}</span>
                              <span className="text-[10px] font-bold text-slate-400 tracking-tighter">{order.timestamp}</span>
                           </div>
                        </td>
                        <td className="px-10 py-6 text-center">
                           <div className="flex flex-col items-center">
                              <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all mb-1 ${order.deliveryStatus !== 'preparing' ? 'bg-blue-600 text-white shadow-lg' : 'bg-slate-100 text-slate-400'}`}>
                                 {order.deliveryStatus !== 'preparing' ? <Lock size={18} /> : <User size={18} />}
                              </div>
                              <div className="flex flex-col">
                                 {order.driverName ? (
                                   <>
                                      <span className="font-black text-slate-700 text-[11px]">{order.driverName}</span>
                                      {order.deliveryStatus === 'preparing' && (
                                        <button 
                                          onClick={(e) => { e.stopPropagation(); setSelectedOrderForDriver(order.id || null); }}
                                          className="text-[9px] font-black text-blue-500 hover:underline"
                                        >تغيير</button>
                                      )}
                                   </>
                                 ) : (
                                   <button 
                                     onClick={(e) => { e.stopPropagation(); setSelectedOrderForDriver(order.id || null); }}
                                     className="bg-amber-100 text-amber-700 px-3 py-1 rounded-lg text-[9px] font-black flex items-center gap-1"
                                   >
                                     <Bike size={10} /> تعيين
                                   </button>
                                 )}
                              </div>
                           </div>
                        </td>
                        <td className="px-10 py-6">
                           <div className="flex flex-col">
                              <span className="font-black text-slate-800 text-sm">{order.customer?.cust_name}</span>
                              <span className="text-[10px] font-bold text-slate-400 truncate max-w-[150px]"><MapPin size={10} className="inline"/> {order.customer?.addresses[0]}</span>
                           </div>
                        </td>
                        <td className="px-10 py-6 text-center">
                           <span className="font-black text-blue-600">{order.total} ج.م</span>
                        </td>
                        <td className="px-10 py-6 text-center">
                           <span className={`px-4 py-1.5 rounded-full text-[10px] font-black border ${getStatusStyle(order.deliveryStatus!)}`}>
                              {getStatusText(order.deliveryStatus!)}
                           </span>
                        </td>
                        <td className="px-10 py-6 text-center">
                           <div className="flex items-center justify-center gap-2" onClick={e => e.stopPropagation()}>
                              {order.deliveryStatus === 'preparing' && order.driverName && (
                                <button 
                                  onClick={() => handleStartDelivery(order.id!)}
                                  className="bg-blue-600 text-white px-5 py-2 rounded-xl text-[10px] font-black flex items-center gap-2 shadow-lg active:scale-95 transition-all"
                                >
                                   <Send size={14} /> خروج للعميل
                                </button>
                              )}
                              
                              {order.deliveryStatus === 'on_way' && (
                                <button 
                                  onClick={() => setSharedOrders(prev => prev.map(o => o.id === order.id ? {...o, deliveryStatus: 'delivered'} : o))}
                                  className="bg-amber-500 text-white px-5 py-2 rounded-xl text-[10px] font-black shadow-lg active:scale-95 transition-all"
                                >
                                   تأكيد الوصول
                                </button>
                              )}

                              {order.deliveryStatus === 'delivered' && (
                                <button 
                                  onClick={() => handleConfirmPayment(order.id!)}
                                  className="bg-emerald-600 text-white px-6 py-2.5 rounded-xl text-[10px] font-black hover:bg-emerald-700 shadow-lg transition-all active:scale-95 flex items-center gap-2"
                                >
                                   <Check size={14}/> تحصيل نقدي
                                </button>
                              )}

                              {order.deliveryStatus === 'paid' && (
                                <span className="text-emerald-500 font-black text-xs flex items-center gap-1 animate-in zoom-in"><CheckCircle size={16}/> تم التحصيل</span>
                              )}
                           </div>
                        </td>
                     </tr>
                  ))}
               </tbody>
            </table>
         </div>
         {filteredDeliveries.length === 0 && (
           <div className="p-20 text-center opacity-30 grayscale flex flex-col items-center gap-4">
              <LayoutGrid size={64} />
              <p className="font-black text-lg text-slate-800">لا توجد طلبات مطابقة للبحث</p>
           </div>
         )}
      </div>

      {/* MODAL: Order Details Panel */}
      {viewingOrder && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[250] flex items-center justify-end p-0 md:p-6 animate-in fade-in">
           <div className="bg-white h-full md:h-auto md:rounded-[3rem] w-full max-w-xl p-8 md:p-12 shadow-2xl animate-in slide-in-from-left duration-500 overflow-y-auto custom-scrollbar relative flex flex-col">
              <button 
                onClick={() => setViewingOrder(null)} 
                className="absolute top-8 left-8 p-3 bg-slate-50 text-slate-400 rounded-2xl hover:bg-rose-50 hover:text-rose-600 transition-all"
              >
                <X size={24} />
              </button>
              
              <div className="flex flex-col items-center text-center mb-10 mt-4">
                 <div className={`w-20 h-20 rounded-[2rem] flex items-center justify-center shadow-inner mb-6 ${getStatusStyle(viewingOrder.deliveryStatus!)}`}>
                    <ShoppingBag size={40} />
                 </div>
                 <h3 className="text-3xl font-black text-slate-800 tracking-tighter">تفاصيل طلب التوصيل #{viewingOrder.id}</h3>
                 <span className={`mt-3 px-6 py-1.5 rounded-full text-[10px] font-black border uppercase tracking-widest ${getStatusStyle(viewingOrder.deliveryStatus!)}`}>
                    {getStatusText(viewingOrder.deliveryStatus!)}
                 </span>
              </div>

              <div className="space-y-8 flex-1">
                 {/* Customer Info */}
                 <div className="bg-slate-50 p-6 rounded-[2.5rem] border border-slate-100">
                    <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                       <User size={14} className="text-blue-500"/> بيانات العميل
                    </h4>
                    <div className="space-y-4">
                       <div className="flex items-center justify-between">
                          <span className="text-slate-500 font-bold text-sm">الاسم:</span>
                          <span className="font-black text-slate-800">{viewingOrder.customer?.cust_name}</span>
                       </div>
                       <div className="flex items-center justify-between">
                          <span className="text-slate-500 font-bold text-sm">الهاتف:</span>
                          <span className="font-black text-blue-600 flex items-center gap-1">
                             <Phone size={14}/> {viewingOrder.customer?.phones[0]}
                          </span>
                       </div>
                       <div className="pt-4 border-t border-slate-200">
                          <span className="text-slate-500 font-bold text-sm block mb-2">عنوان التوصيل التفصيلي:</span>
                          <div className="bg-white p-4 rounded-xl border border-slate-100 flex items-start gap-3">
                             <MapPinned size={18} className="text-amber-500 mt-1 shrink-0" />
                             <span className="font-bold text-slate-700 text-sm leading-relaxed">{viewingOrder.customer?.addresses[0]}</span>
                          </div>
                       </div>
                    </div>
                 </div>

                 {/* Order Items */}
                 <div>
                    <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                       <ListOrdered size={14} className="text-indigo-500"/> قائمة المشتريات
                    </h4>
                    <div className="space-y-3">
                       {viewingOrder.items?.map((item: InvoiceDetail) => (
                          <div key={item.id} className="flex items-center justify-between p-4 bg-white rounded-2xl border border-slate-100 hover:border-indigo-100 transition-colors">
                             <div className="flex items-center gap-4">
                                <div className="w-10 h-10 bg-slate-50 rounded-xl flex items-center justify-center text-slate-400 font-black text-xs">
                                   {item.quantity}×
                                </div>
                                <span className="font-black text-slate-800 text-sm">{item.name}</span>
                             </div>
                             <span className="font-black text-indigo-600 text-sm">{item.selling_price * item.quantity} ج.م</span>
                          </div>
                       ))}
                    </div>
                    <div className="mt-6 pt-6 border-t border-slate-100 flex justify-between items-center">
                       <span className="font-black text-slate-400 text-sm uppercase">الإجمالي النهائي</span>
                       <span className="text-3xl font-black text-blue-600">{viewingOrder.total} ج.م</span>
                    </div>
                 </div>

                 {/* Driver Info */}
                 {viewingOrder.driverName && (
                   <div className="flex items-center gap-4 p-5 bg-blue-50/50 rounded-3xl border border-blue-100">
                      <div className="w-12 h-12 bg-blue-600 text-white rounded-2xl flex items-center justify-center shadow-lg">
                         <Bike size={24} />
                      </div>
                      <div>
                         <p className="text-[10px] font-black text-blue-400 uppercase tracking-widest">الطيار المسؤول</p>
                         <p className="text-lg font-black text-slate-800">{viewingOrder.driverName}</p>
                      </div>
                   </div>
                 )}
              </div>

              <div className="mt-10 flex gap-4 pt-6 border-t border-slate-100" onClick={e => e.stopPropagation()}>
                 {viewingOrder.deliveryStatus === 'preparing' && (
                    <button 
                      onClick={() => handleStartDelivery(viewingOrder.id!)}
                      className="flex-1 bg-blue-600 text-white py-5 rounded-[2rem] font-black text-lg flex items-center justify-center gap-3 shadow-xl active:scale-95 transition-all"
                    >
                       <Send size={24} /> إطلاق الطلب
                    </button>
                 )}
                 {viewingOrder.deliveryStatus === 'delivered' && (
                    <button 
                      onClick={() => handleConfirmPayment(viewingOrder.id!)}
                      className="flex-1 bg-emerald-600 text-white py-5 rounded-[2rem] font-black text-lg flex items-center justify-center gap-3 shadow-xl active:scale-95 transition-all"
                    >
                       <Check size={24} /> تأكيد تحصيل المبلغ
                    </button>
                 )}
                 <button 
                    onClick={() => setViewingOrder(null)}
                    className="flex-1 bg-slate-100 text-slate-600 py-5 rounded-[2rem] font-black text-lg active:scale-95 transition-all"
                 >إغلاق</button>
              </div>
           </div>
        </div>
      )}

      {selectedOrderForDriver && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[300] flex items-center justify-center p-6 animate-in fade-in">
          <div className="bg-white rounded-[3rem] w-full max-md p-10 shadow-2xl animate-in zoom-in duration-300 text-right">
            <div className="flex justify-between items-center mb-8">
               <h3 className="text-2xl font-black text-slate-800">اختيار طيار التوصيل</h3>
               <button onClick={() => setSelectedOrderForDriver(null)} className="p-2 bg-slate-50 rounded-xl text-slate-400 hover:text-rose-600 transition-all"><X size={20}/></button>
            </div>
            <div className="space-y-3">
               {MOCK_DRIVERS.map(driver => (
                 <button 
                   key={driver}
                   onClick={() => handleAssignDriver(selectedOrderForDriver, driver)}
                   className="w-full flex items-center justify-between p-5 bg-slate-50 rounded-2xl hover:bg-blue-600 hover:text-white transition-all group border border-slate-100"
                 >
                    <div className="flex items-center gap-4">
                       <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-slate-300 group-hover:bg-white/20 group-hover:text-white transition-all">
                          <User size={20} />
                       </div>
                       <span className="font-black text-sm">{driver}</span>
                    </div>
                    <UserCheck className="opacity-0 group-hover:opacity-100 transition-opacity" size={20} />
                 </button>
               ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DeliveryLog;
