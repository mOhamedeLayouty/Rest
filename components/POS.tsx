
import React, { useState, useEffect, useMemo } from 'react';
import { 
  Search, Plus, Minus, Trash2, ShoppingCart, X, 
  MapPin, Bike, Store, Lock, 
  Receipt, DollarSign, LayoutGrid, UserPlus, Phone, MapPinned, UserCheck, AlertCircle, ShoppingBag, UserCircle, Printer, MessageCircle, CheckCircle,
  Star, Trophy, Sparkles, History, Clock, ShoppingBasket, PlusCircle, Check, PauseCircle, CreditCard, ListOrdered, ChevronLeft, StickyNote, PlusSquare, 
  CalendarDays, ExternalLink, MinusCircle, ChevronDown, CheckSquare, Home, Building, LogOut
} from 'lucide-react';
import { Product, InvoiceDetail, Customer, AppUser, Shift, DeliveryZone, Order } from '../types';
import { Yawmia } from '../types';
import { finalizeOrderTransaction } from '../api';

interface Props {
  user: AppUser;
  sharedShifts: Shift[];
  setSharedShifts: React.Dispatch<React.SetStateAction<Shift[]>>;
  sharedYawmia: Yawmia[];
  setSharedYawmia: React.Dispatch<React.SetStateAction<Yawmia[]>>;
  sharedZones: DeliveryZone[];
  sharedOrders: Order[];
  setSharedOrders: React.Dispatch<React.SetStateAction<Order[]>>;
  sharedProducts: Product[];
  sharedCustomers: Customer[];
  governanceBlockShiftClose?: boolean;
}

const MOCK_ZONES_FALLBACK: DeliveryZone[] = [
  { id: 1, name: 'حي الدقي', cost: 15 },
  { id: 2, name: 'حي المهندسين', cost: 25 },
  { id: 3, name: 'فيصل وعشرين', cost: 10 },
  { id: 4, name: 'حدائق الأهرام', cost: 20 },
];

const INITIAL_CUSTOMERS: Customer[] = [
  { 
    cust_id: 1, 
    cust_name: 'أحمد محمود العلي', 
    phones: ['0123456789'], 
    addresses: ['حي الدقي: شارع النيل، عمارة ٢', 'فيصل وعشرين: شارع الطالبية الرئيسي'], 
    zoneName: 'حي الدقي',
    zoneCost: 15,
    totalSpent: 4500, 
    orderCount: 12, 
    lastVisit: '2024-05-15',
    lastOrderSummary: '٢ برجر دجاج كلاسيك، ١ بطاطس كبير، ١ بيبسي',
    orderHistory: [
      { id: 501, date: '2024-05-15', total: 185, itemsSummary: '٢ برجر دجاج كلاسيك، ١ بطاطس كبير، ١ بيبسي' },
      { id: 480, date: '2024-04-10', total: 120, itemsSummary: '١ برجر لحم مشوي، ١ بيبسي' }
    ]
  },
];

const INITIAL_PRODUCTS: Product[] = [
  { id: 1, barcode: '101', name: 'برجر دجاج كلاسيك', buy_price: 12, saleprice: 85, quantity: 100, category: 'وجبات' },
  { id: 2, barcode: '102', name: 'برجر لحم مشوي', buy_price: 15, saleprice: 120, quantity: 80, category: 'وجبات' },
  { id: 3, barcode: '103', name: 'بطاطس مقلية كبير', buy_price: 3, saleprice: 35, quantity: 200, category: 'مقبلات' },
  { id: 4, barcode: '104', name: 'بيبسي بارد', buy_price: 1, saleprice: 15, quantity: 500, category: 'مشروبات' },
  { id: 5, barcode: '105', name: 'ساندوتش فاهيتا', buy_price: 20, saleprice: 95, quantity: 50, category: 'وجبات' },
  { id: 6, barcode: '106', name: 'تشيز كيك', buy_price: 15, saleprice: 45, quantity: 30, category: 'حلويات' },
];

const CATEGORIES = ['الكل', 'وجبات', 'مقبلات', 'مشروبات', 'حلويات'];

const POS: React.FC<Props> = ({ user, sharedShifts, setSharedShifts, sharedYawmia, setSharedYawmia, sharedZones, sharedOrders, setSharedOrders, sharedProducts, sharedCustomers, governanceBlockShiftClose }) => {
  const zonesToUse = sharedZones && sharedZones.length > 0 ? sharedZones : MOCK_ZONES_FALLBACK;
  const productsToUse = sharedProducts && sharedProducts.length > 0 ? sharedProducts : INITIAL_PRODUCTS;
  const customersToUse = sharedCustomers && sharedCustomers.length > 0 ? sharedCustomers : INITIAL_CUSTOMERS;
  
  const [activeTab, setActiveTab] = useState<'MENU' | 'ACTIVE_ORDERS' | 'HISTORY'>('MENU');
  const [cart, setCart] = useState<InvoiceDetail[]>([]);
  const [orderType, setOrderType] = useState<'takeaway' | 'delivery' | 'dinein'>('takeaway');
  const [activeCategory, setActiveCategory] = useState('الكل');
  const [productSearch, setProductSearch] = useState('');
  const [specialRequest, setSpecialRequest] = useState('');
  
  const [editingOrderId, setEditingOrderId] = useState<number | null>(null);

  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [showCloseShiftModal, setShowCloseShiftModal] = useState(false);
  const [lastFinishedOrder, setLastFinishedOrder] = useState<(Order & { notes?: string }) | null>(null);
  const openOrders = useMemo(
    () => sharedOrders.filter(o => o.deliveryStatus !== 'paid'),
    [sharedOrders]
  );
  const dailyOrders = useMemo(
    () => sharedOrders.filter(o => o.deliveryStatus === 'paid'),
    [sharedOrders]
  );

  const [searchPhone, setSearchPhone] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [selectedAddress, setSelectedAddress] = useState('');
  const [selectedZone, setSelectedZone] = useState<DeliveryZone | null>(zonesToUse[0]);

  const [newPhone, setNewPhone] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newAddressZoneId, setNewAddressZoneId] = useState<number>(zonesToUse[0]?.id || 0);
  const [showAddPhoneInput, setShowAddPhoneInput] = useState(false);
  const [showAddAddressInput, setShowAddAddressInput] = useState(false);

  const filteredProducts = useMemo(() => {
    return productsToUse.filter(p => {
      const matchesCat = activeCategory === 'الكل' || p.category === activeCategory;
      const matchesSearch = p.name.includes(productSearch) || p.barcode.includes(productSearch);
      return matchesCat && matchesSearch;
    });
  }, [activeCategory, productSearch, productsToUse]);

  const addToCart = (product: Product) => {
    setCart(prev => {
      const existing = prev.find(item => item.barcode === product.barcode);
      if (existing) return prev.map(item => item.barcode === product.barcode ? { ...item, quantity: item.quantity + 1 } : item);
      return [...prev, { id: Date.now(), inv_no: 0, barcode: product.barcode, name: product.name, selling_price: product.saleprice, quantity: 1, specs: [] }];
    });
  };

  const updateCartQty = (barcode: string, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.barcode === barcode) {
        const newQty = Math.max(1, item.quantity + delta);
        return { ...item, quantity: newQty };
      }
      return item;
    }));
  };

  const cartSubtotal = cart.reduce((sum, item) => sum + (item.selling_price * item.quantity), 0);
  const deliveryCost = (orderType === 'delivery' && selectedCustomer) ? (selectedZone?.cost || 0) : 0;
  const grandTotal = cartSubtotal + deliveryCost;

  const resetPOS = () => {
    setCart([]);
    setSelectedCustomer(null);
    setSearchPhone('');
    setSelectedAddress('');
    setNewPhone('');
    setNewAddress('');
    setShowAddPhoneInput(false);
    setShowAddAddressInput(false);
    setOrderType('takeaway');
    setEditingOrderId(null);
    setSpecialRequest('');
    setProductSearch('');
    setActiveCategory('الكل');
    setActiveTab('MENU');
    setSelectedZone(zonesToUse[0]);
  };

  const handleSuspendOrder = () => {
    if (cart.length === 0) return;
    const newOrder: Order = {
      id: editingOrderId || Date.now(),
      customer: selectedCustomer || undefined,
      selectedAddress: selectedAddress,
      items: [...cart],
      total: grandTotal,
      paymentMethod: 'cash',
      orderType: orderType,
      timestamp: new Date().toLocaleTimeString('ar-EG'),
      deliveryStatus: 'preparing',
    };
    if (editingOrderId) {
      setSharedOrders(prev => prev.map(o => o.id === editingOrderId ? newOrder : o));
    } else {
      setSharedOrders(prev => [newOrder, ...prev]);
    }
    resetPOS();
    setActiveTab('ACTIVE_ORDERS');
  };

  const handleFinalizeOrder = async () => {
    if (cart.length === 0) return;
    if (user.permissions && !user.permissions.canFinalizeOrder) {
      alert("ليس لديك صلاحية إتمام الدفع");
      return;
    }
    if (orderType === 'delivery' && !selectedAddress) {
       alert("يرجى اختيار عنوان التوصيل أولاً");
       return;
    }
    const branchId = typeof user.branchId === 'number' ? user.branchId : 1;
    let tx;
    try {
      tx = await finalizeOrderTransaction({
        customerId: selectedCustomer?.cust_id,
        selectedAddress,
        items: cart,
        total: grandTotal,
        paymentMethod: 'cash',
        orderType,
        notes: specialRequest || undefined,
        branchId,
      });
    } catch (err) {
      alert(err instanceof Error ? err.message : 'فشل ترحيل عملية البيع');
      return;
    }

    const finishedOrder: Order & { notes?: string } = {
      id: tx.order.id,
      customer: selectedCustomer || undefined,
      selectedAddress: tx.order.selectedAddress || selectedAddress,
      items: [...cart],
      total: tx.order.total,
      paymentMethod: tx.order.paymentMethod,
      orderType: tx.order.orderType,
      timestamp: tx.order.timestamp,
      deliveryStatus: tx.order.deliveryStatus,
      notes: tx.order.notes || specialRequest || undefined,
    };
    setSharedOrders(prev => {
      const withoutCurrent = prev.filter(o => o.id !== finishedOrder.id);
      return [finishedOrder, ...withoutCurrent];
    });

    const yawmiaEntry: Yawmia = {
      ID: tx.yawmia.id,
      yawmia_date: tx.yawmia.yawmia_date,
      username: tx.yawmia.username,
      inout: tx.yawmia.inout,
      text: tx.yawmia.text,
      value: tx.yawmia.value,
      type: tx.yawmia.type,
      branchId: tx.yawmia.branchId,
      status: tx.yawmia.status,
    };
    setSharedYawmia(prev => [yawmiaEntry, ...prev.filter(y => y.ID !== yawmiaEntry.ID)]);

    setLastFinishedOrder(finishedOrder);
    setShowReceiptModal(true);
    resetPOS();
  };

  const handleCloseShift = () => {
    if (user.permissions && !user.permissions.canOpenCloseShift) {
      alert("ليس لديك صلاحية إغلاق الوردية");
      return;
    }
    if (governanceBlockShiftClose) {
      alert("لا يمكن إغلاق الوردية حالياً: توجد أحداث سجل غير مُراجعة أو ملاحظة عالية الخطورة غير محلولة.");
      return;
    }
    const currentBranchId = typeof user.branchId === 'number' ? user.branchId : 1;
    setSharedShifts(prev => prev.map(s => {
      if (s.userId === user.id && s.status === 'open' && s.branchId === currentBranchId) {
        return { 
          ...s, 
          status: 'closed', 
          endTime: new Date().toLocaleString('ar-EG') 
        };
      }
      return s;
    }));
    setShowCloseShiftModal(false);
    alert('تم إغلاق الوردية بنجاح.');
  };

  const generateWhatsAppLink = () => {
    if (!lastFinishedOrder) return '#';
    const phone = lastFinishedOrder.customer?.phones[0] || '';
    if (!phone) return '#';
    
    let msg = `*خالد Pro - فاتورة رقم: #${lastFinishedOrder.id.toString().slice(-6)}*\n`;
    msg += `العميل: ${lastFinishedOrder.customer?.cust_name || 'عميل نقدي'}\n`;
    if (lastFinishedOrder.orderType === 'delivery') {
      msg += `العنوان: ${lastFinishedOrder.selectedAddress}\n`;
    }
    msg += `--------------------------\n`;
    lastFinishedOrder.items.forEach(item => {
      msg += `- ${item.name} × ${item.quantity} (${item.selling_price * item.quantity} ج.م)\n`;
    });
    msg += `--------------------------\n`;
    if (lastFinishedOrder.notes) msg += `*ملاحظات:* ${lastFinishedOrder.notes}\n`;
    msg += `*الإجمالي النهائي:* ${lastFinishedOrder.total} ج.م\n`;
    msg += `شكراً لتعاملكم معنا!`;
    
    const cleanPhone = phone.replace(/\D/g, '');
    const finalPhone = cleanPhone.startsWith('0') ? '2' + cleanPhone : cleanPhone;
    return `https://wa.me/${finalPhone}?text=${encodeURIComponent(msg)}`;
  };

  const handleSearchCustomer = () => {
    const found = customersToUse.find(c => c.phones.includes(searchPhone));
    if (found) {
      setSelectedCustomer(found);
      const initialAddress = found.addresses[0] || '';
      handleSelectAddress(initialAddress);
    }
  };

  const handleSelectAddress = (address: string) => {
    setSelectedAddress(address);
    const zoneName = address.split(':')[0];
    const zone = zonesToUse.find(z => z.name === zoneName);
    if (zone) setSelectedZone(zone);
  };

  const addPhoneToCustomer = () => {
    if (!newPhone || !selectedCustomer) return;
    const updated = { ...selectedCustomer, phones: [...selectedCustomer.phones, newPhone] };
    setSelectedCustomer(updated);
    setNewPhone('');
    setShowAddPhoneInput(false);
  };

  const addAddressToCustomer = () => {
    if (!newAddress || !selectedCustomer) return;
    const zone = zonesToUse.find(z => z.id === newAddressZoneId);
    if (!zone) return;
    
    const fullAddress = `${zone.name}: ${newAddress}`;
    const updated = { ...selectedCustomer, addresses: [...selectedCustomer.addresses, fullAddress] };
    setSelectedCustomer(updated);
    handleSelectAddress(fullAddress);
    setNewAddress('');
    setShowAddAddressInput(false);
  };

  return (
    <div className="h-[calc(100vh-140px)] grid grid-cols-1 lg:grid-cols-2 gap-6 animate-in fade-in duration-500 overflow-hidden">
      
      {/* الجهة اليمنى: المنيو (50%) - الألوان أصبحت أعمق وأكثر تبايناً */}
      <div className="flex flex-col bg-white rounded-[2.5rem] shadow-xl border border-slate-100 overflow-hidden order-2 lg:order-2">
        <div className="p-6 border-b border-slate-100 bg-gradient-to-r from-slate-50 to-white flex items-center justify-between">
          <div className="flex-1"></div>
          <div className="flex gap-2 p-1.5 bg-slate-100/50 backdrop-blur-md rounded-[1.5rem] w-fit border border-slate-200">
            <button onClick={() => setActiveTab('MENU')} className={`px-6 py-2.5 rounded-xl font-black text-[10px] transition-all flex items-center gap-2 ${activeTab === 'MENU' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 hover:bg-white'}`}>
              <LayoutGrid size={14}/> المنيو
            </button>
            <button onClick={() => setActiveTab('ACTIVE_ORDERS')} className={`px-6 py-2.5 rounded-xl font-black text-[10px] transition-all flex items-center gap-2 relative ${activeTab === 'ACTIVE_ORDERS' ? 'bg-amber-500 text-white shadow-lg' : 'text-slate-500 hover:bg-white'}`}>
              <PauseCircle size={14}/> معلقة {openOrders.length > 0 && <span className="absolute -top-1 -right-1 w-4 h-4 bg-rose-500 text-white text-[8px] rounded-full flex items-center justify-center border-2 border-white">{openOrders.length}</span>}
            </button>
            <button onClick={() => setActiveTab('HISTORY')} className={`px-6 py-2.5 rounded-xl font-black text-[10px] transition-all flex items-center gap-2 ${activeTab === 'HISTORY' ? 'bg-slate-900 text-white shadow-lg' : 'text-slate-500 hover:bg-white'}`}>
              <History size={14}/> سجل اليوم
            </button>
          </div>
          <div className="flex-1 flex justify-end">
             <button 
               onClick={() => setShowCloseShiftModal(true)}
               className="px-4 py-2.5 rounded-xl font-black text-[10px] text-rose-600 hover:bg-rose-50 border border-rose-100 flex items-center gap-2 transition-all shadow-sm"
             >
                <LogOut size={14} /> إنهاء الوردية
             </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar bg-slate-50/20">
          {activeTab === 'MENU' ? (
            <div className="p-6 space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="text-2xl font-black text-slate-800 tracking-tighter">قائمة الطعام</h3>
                <div className="relative w-64 group">
                  <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-indigo-600 transition-colors" size={16} />
                  <input type="text" placeholder="بحث سريع..." className="w-full bg-white border border-slate-200 rounded-2xl pr-10 pl-4 py-2.5 font-black text-xs outline-none focus:ring-4 focus:ring-indigo-500/10 transition-all shadow-sm" value={productSearch} onChange={e => setProductSearch(e.target.value)} />
                </div>
              </div>
              <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                  {CATEGORIES.map(cat => (
                    <button key={cat} onClick={() => setActiveCategory(cat)} className={`px-6 py-2.5 rounded-full font-black text-[11px] transition-all whitespace-nowrap border-2 ${activeCategory === cat ? 'bg-indigo-600 border-indigo-600 text-white shadow-md' : 'bg-white border-slate-100 text-slate-500 hover:border-indigo-200'}`}>{cat}</button>
                  ))}
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-5">
                  {filteredProducts.map(p => (
                    <div key={p.id} onClick={() => addToCart(p)} className="bg-white border border-slate-100 hover:border-indigo-500 rounded-[2rem] p-4 cursor-pointer shadow-sm group transition-all hover:shadow-2xl hover:-translate-y-2 active:scale-95">
                      <div className="w-full aspect-square bg-slate-100 rounded-2xl mb-4 flex items-center justify-center text-4xl group-hover:scale-110 transition-transform duration-300 shadow-inner">🍔</div>
                      <h5 className="font-black text-slate-800 text-center text-xs truncate mb-2">{p.name}</h5>
                      <div className="flex items-center justify-center gap-1.5"><span className="text-indigo-600 font-black text-lg">{p.saleprice}</span><span className="text-[10px] font-black text-slate-400 uppercase">ج.م</span></div>
                    </div>
                  ))}
              </div>
            </div>
          ) : activeTab === 'ACTIVE_ORDERS' ? (
            <div className="p-8 space-y-4">
               {openOrders.map(order => (
                 <div key={order.id} onClick={() => {
                   setCart(order.items);
                   setSelectedCustomer(order.customer || null);
                   setOrderType(order.orderType);
                   setSelectedAddress(order.selectedAddress || '');
                   setEditingOrderId(order.id);
                   setActiveTab('MENU');
                 }} className="p-6 bg-white border-2 border-amber-100 rounded-[2.2rem] hover:border-amber-400 hover:bg-amber-50/30 transition-all cursor-pointer group shadow-sm">
                    <div className="flex justify-between items-start mb-4">
                       <div className="flex items-center gap-4">
                          <div className="w-12 h-12 bg-amber-100 rounded-2xl flex items-center justify-center text-amber-600 shadow-sm"><Clock size={24}/></div>
                          <div><h5 className="font-black text-slate-800 text-base">طلب #{order.id.toString().slice(-4)}</h5><p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{order.orderType === 'dinein' ? 'صالة' : 'سفري'}</p></div>
                       </div>
                       <span className="text-xl font-black text-amber-600 tracking-tighter">{order.total} ج.م</span>
                    </div>
                    <p className="text-[11px] font-bold text-slate-500 truncate mb-4 italic">"{order.items.map(i => i.name).join('، ')}"</p>
                 </div>
               ))}
            </div>
          ) : (
            <div className="p-8 space-y-4">
               {dailyOrders.map(order => (
                 <div key={order.id} className="p-5 bg-white border border-slate-100 rounded-[2rem] flex items-center justify-between group transition-all hover:border-indigo-300 shadow-sm">
                    <div className="flex items-center gap-4">
                       <div className="w-12 h-12 bg-slate-100 rounded-2xl flex items-center justify-center text-slate-400 group-hover:bg-indigo-600 group-hover:text-white transition-all shadow-inner"><Receipt size={24}/></div>
                       <div><h5 className="font-black text-slate-800 text-sm">فاتورة #{order.id.toString().slice(-4)}</h5><div className="flex items-center gap-3 mt-1 text-[9px] font-bold text-slate-400"><span className="flex items-center gap-1"><Clock size={10}/> {order.timestamp}</span></div></div>
                    </div>
                    <div className="text-left"><p className="text-xl font-black text-indigo-600 tracking-tighter">{order.total} ج.م</p><span className="text-[9px] font-black text-emerald-500 bg-emerald-50 px-2 py-0.5 rounded-full">مدفوع ومورد</span></div>
                 </div>
               ))}
            </div>
          )}
        </div>
      </div>

      {/* الجهة اليسرى: بيانات العميل والسلة (Side-by-Side 50%) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 overflow-hidden order-1 lg:order-1 h-full">
        
        {/* عمود بيانات العميل (Amber Hierarchy) - أصبح أكثر دفئاً وتميزاً */}
        <div className="bg-white rounded-[2.5rem] shadow-xl border border-amber-100/50 flex flex-col overflow-hidden">
           <div className="p-5 border-b border-amber-100 bg-gradient-to-r from-amber-50 to-white flex items-center justify-between">
              <h4 className="font-black text-amber-800 text-sm flex items-center gap-3"><UserCheck className="text-amber-500" size={20} /> بيانات العميل</h4>
              {selectedCustomer && <span className="bg-amber-100 text-amber-700 text-[8px] font-black px-2 py-1 rounded-lg uppercase tracking-widest animate-pulse">عميل مسجل</span>}
           </div>

           <div className="flex-1 overflow-y-auto p-5 space-y-5 custom-scrollbar bg-amber-50/10">
              <div className="flex gap-1.5 p-1.5 bg-amber-100/30 rounded-[1.5rem] border border-amber-100">
                 {(['takeaway', 'dinein', 'delivery'] as const).map(type => (
                   <button key={type} onClick={() => setOrderType(type)} className={`flex-1 py-3 rounded-xl transition-all flex flex-col items-center gap-1.5 ${orderType === type ? 'bg-white text-indigo-600 shadow-md border-amber-200' : 'text-slate-400 hover:text-amber-600'}`}>
                      {type === 'takeaway' ? <Store size={18}/> : type === 'dinein' ? <LayoutGrid size={18}/> : <Bike size={18}/>}
                      <span className="text-[9px] font-black uppercase tracking-tighter">{type === 'takeaway' ? 'سفري' : type === 'dinein' ? 'صالة' : 'توصيل'}</span>
                   </button>
                 ))}
              </div>

              <div className="relative group">
                 <Phone className="absolute right-4 top-1/2 -translate-y-1/2 text-amber-400 group-focus-within:text-indigo-600 transition-colors" size={18} />
                 <input type="text" className="w-full bg-white border border-amber-200 rounded-2xl pr-11 pl-4 py-3.5 font-black text-xs outline-none focus:ring-4 focus:ring-amber-500/10 shadow-sm" placeholder="رقم الهاتف للبحث..." value={searchPhone} onChange={e => setSearchPhone(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleSearchCustomer()} />
              </div>

              {selectedCustomer ? (
                <div className="space-y-4 animate-in slide-in-from-bottom duration-400">
                  <div className="bg-white p-6 rounded-[2.5rem] border-2 border-amber-200 shadow-lg space-y-5 relative overflow-hidden">
                    <div className="absolute -right-8 -top-8 w-24 h-24 bg-amber-50 rounded-full opacity-50"></div>
                    <div className="flex items-center justify-between relative z-10">
                        <div className="flex items-center gap-4">
                          <div className="w-14 h-14 bg-gradient-to-br from-amber-400 to-amber-600 rounded-2xl flex items-center justify-center text-white shadow-lg"><UserCircle size={32}/></div>
                          <div>
                            <h5 className="font-black text-slate-800 text-sm leading-tight">{selectedCustomer.cust_name}</h5>
                            <span className="text-[9px] font-black text-emerald-500 bg-emerald-50 px-2 py-0.5 rounded-md mt-1 inline-block">نشط دائم</span>
                          </div>
                        </div>
                        <button onClick={() => setSelectedCustomer(null)} className="p-2 bg-slate-50 text-slate-300 hover:text-rose-600 rounded-xl transition-all"><X size={16}/></button>
                    </div>
                    
                    <div className="flex gap-3 relative z-10">
                       <button onClick={() => setShowAddPhoneInput(!showAddPhoneInput)} className={`flex-1 border-2 py-2.5 rounded-2xl text-[10px] font-black flex items-center justify-center gap-2 transition-all ${showAddPhoneInput ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white border-amber-100 text-amber-700 hover:border-amber-400'}`}><PlusSquare size={14}/> هاتف</button>
                       <button onClick={() => setShowAddAddressInput(!showAddAddressInput)} className={`flex-1 border-2 py-2.5 rounded-2xl text-[10px] font-black flex items-center justify-center gap-2 transition-all ${showAddAddressInput ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white border-amber-100 text-amber-700 hover:border-amber-400'}`}><PlusSquare size={14}/> عنوان</button>
                    </div>

                    {showAddPhoneInput && (
                      <div className="flex gap-2 animate-in slide-in-from-top duration-300">
                        <input type="text" placeholder="رقم هاتف إضافي..." className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-black outline-none shadow-inner" value={newPhone} onChange={e => setNewPhone(e.target.value)} />
                        <button onClick={addPhoneToCustomer} className="bg-indigo-600 text-white p-2.5 rounded-xl shadow-md active:scale-90"><Check size={18}/></button>
                      </div>
                    )}

                    {showAddAddressInput && (
                      <div className="space-y-3 animate-in slide-in-from-top duration-300 p-5 bg-indigo-50/50 rounded-[2rem] border border-indigo-100 shadow-inner">
                        <div className="relative">
                           <select 
                            className="w-full bg-white border border-indigo-200 rounded-xl px-4 py-3 text-[11px] font-black text-slate-700 outline-none appearance-none shadow-sm"
                            value={newAddressZoneId}
                            onChange={e => setNewAddressZoneId(Number(e.target.value))}
                           >
                              {zonesToUse.map(z => <option key={z.id} value={z.id}>{z.name} (التوصيل: {z.cost} ج.م)</option>)}
                           </select>
                           <ChevronDown className="absolute left-4 top-1/2 -translate-y-1/2 text-indigo-400 pointer-events-none" size={16} />
                        </div>
                        <div className="flex gap-2">
                          <input 
                            type="text" 
                            placeholder="العنوان التفصيلي..." 
                            className="flex-1 bg-white border border-indigo-200 rounded-xl px-4 py-3 text-[11px] font-black outline-none shadow-sm" 
                            value={newAddress} 
                            onChange={e => setNewAddress(e.target.value)} 
                          />
                          <button onClick={addAddressToCustomer} className="bg-indigo-600 text-white p-3 rounded-xl shadow-lg active:scale-90 transition-all">
                             <Plus size={24}/>
                          </button>
                        </div>
                      </div>
                    )}

                    {orderType === 'delivery' && (
                      <div className="space-y-3 pt-4 border-t border-amber-100">
                         <p className="text-[10px] font-black text-amber-700 uppercase tracking-widest flex items-center gap-2 mb-2 px-1">
                            <MapPinned size={16} className="text-amber-500" /> اختر عنوان التوصيل:
                         </p>
                         <div className="grid grid-cols-1 gap-2.5">
                            {selectedCustomer.addresses.map((addr, idx) => {
                               const isActive = selectedAddress === addr;
                               const [zonePart, ...addrPart] = addr.split(':');
                               const actualAddr = addrPart.join(':').trim();
                               
                               return (
                                 <button 
                                   key={idx} 
                                   onClick={() => handleSelectAddress(addr)}
                                   className={`group p-4 rounded-[2rem] border-2 text-right transition-all flex items-start gap-4 relative overflow-hidden ${
                                     isActive 
                                     ? 'bg-indigo-600 border-indigo-600 shadow-xl shadow-indigo-200 text-white' 
                                     : 'bg-white border-slate-100 text-slate-600 hover:border-amber-300'
                                   }`}
                                 >
                                    <div className={`mt-1 shrink-0 ${isActive ? 'text-white' : 'text-amber-500'}`}>
                                       {isActive ? <CheckSquare size={20} /> : (actualAddr.includes('عمارة') ? <Building size={18}/> : <Home size={18}/>)}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                       <div className="flex items-center gap-2 mb-1.5">
                                          <span className={`text-[9px] font-black px-2 py-0.5 rounded-full ${isActive ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800'}`}>
                                             {zonePart}
                                          </span>
                                       </div>
                                       <p className="text-[12px] font-black leading-snug truncate">{actualAddr}</p>
                                    </div>
                                 </button>
                               );
                            })}
                         </div>
                         {!selectedAddress && (
                           <div className="p-4 bg-rose-50 border border-rose-100 rounded-[1.5rem] flex items-center gap-3 text-rose-600 animate-pulse">
                              <AlertCircle size={18}/>
                              <p className="text-[10px] font-black">يجب اختيار عنوان لتتمكن من الدفع</p>
                           </div>
                         )}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-3 pt-3 border-t border-amber-100">
                        <div className="bg-slate-50 p-3 rounded-2xl text-center border border-slate-100 shadow-inner"><p className="text-[9px] text-slate-400 font-bold mb-1">الطلبات</p><p className="font-black text-slate-800 text-sm">{selectedCustomer.orderCount}</p></div>
                        <div className="bg-slate-50 p-3 rounded-2xl text-center border border-slate-100 shadow-inner"><p className="text-[9px] text-slate-400 font-bold mb-1">المشتريات</p><p className="font-black text-indigo-600 text-sm">{selectedCustomer.totalSpent} <span className="text-[8px]">ج.م</span></p></div>
                    </div>
                  </div>

                  <button onClick={() => setShowHistoryModal(true)} className="w-full py-4 bg-white border-2 border-amber-200 text-amber-700 rounded-[2rem] font-black text-xs flex items-center justify-center gap-3 shadow-md hover:bg-amber-50 transition-all active:scale-95">
                    <CalendarDays size={18}/> السجل المالي للعميل
                  </button>
                </div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center py-16 opacity-30 grayscale space-y-4">
                   <div className="w-24 h-24 bg-amber-100 rounded-[3rem] flex items-center justify-center text-amber-600"><UserCheck size={48} /></div>
                   <p className="text-[12px] font-black px-8 leading-relaxed text-slate-800">أدخل رقم هاتف العميل لبدء الطلب وحساب التوصيل</p>
                </div>
              )}
           </div>
        </div>

        {/* عمود السلة (Indigo Hierarchy) - ألوان السلة أصبحت احترافية وقوية */}
        <div className="bg-white rounded-[2.5rem] shadow-xl border border-indigo-100 flex flex-col overflow-hidden">
           <div className="p-5 border-b border-indigo-100 bg-gradient-to-r from-indigo-600 to-indigo-800 flex items-center justify-between text-white shadow-md">
              <h4 className="font-black text-sm flex items-center gap-3"><ShoppingCart size={20} /> طلبات الزبون</h4>
              <span className="bg-white/20 backdrop-blur-md text-white px-3 py-1 rounded-lg text-[10px] font-black border border-white/30">{cart.length} أصناف</span>
           </div>

           <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar bg-indigo-50/20">
              {cart.map(item => (
                <div key={item.id} className="bg-white p-4 rounded-2xl border border-indigo-100 group transition-all hover:border-indigo-400 shadow-sm animate-in zoom-in duration-200">
                   <div className="flex justify-between items-start mb-3">
                      <div className="flex-1 min-w-0">
                         <span className="font-black text-slate-800 text-[11px] block truncate">{item.name}</span>
                         <span className="text-[9px] font-bold text-slate-400 uppercase">{item.selling_price} ج.م / وحدة</span>
                      </div>
                      <button onClick={() => setCart(cart.filter(i => i.barcode !== item.barcode))} className="text-slate-300 hover:text-rose-500 transition-colors"><X size={16}/></button>
                   </div>
                   <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3 bg-slate-100 p-1.5 rounded-xl border border-slate-200 shadow-inner">
                         <button onClick={() => updateCartQty(item.barcode, -1)} className="w-7 h-7 bg-white rounded-lg flex items-center justify-center text-indigo-600 hover:bg-rose-50 hover:text-rose-600 shadow-sm transition-all"><Minus size={14}/></button>
                         <span className="text-[12px] font-black w-8 text-center text-slate-700">{item.quantity}</span>
                         <button onClick={() => updateCartQty(item.barcode, 1)} className="w-7 h-7 bg-white rounded-lg flex items-center justify-center text-indigo-600 hover:bg-emerald-50 hover:text-emerald-600 shadow-sm transition-all"><Plus size={14}/></button>
                      </div>
                      <span className="font-black text-indigo-600 text-base tracking-tighter">{item.selling_price * item.quantity} <span className="text-[10px]">ج.م</span></span>
                   </div>
                </div>
              ))}
              {cart.length === 0 && (
                <div className="h-full flex flex-col items-center justify-center opacity-10 py-24 grayscale">
                   <ShoppingBasket size={80} strokeWidth={1} className="text-indigo-600" />
                   <p className="text-[14px] font-black text-slate-800 mt-4 tracking-widest">السلة فارغة</p>
                </div>
              )}
           </div>

           <div className="px-5 py-4 border-t border-indigo-100 bg-white shadow-inner">
              <div className="flex items-center gap-2 mb-2"><StickyNote size={16} className="text-indigo-400" /><span className="text-[10px] font-black text-indigo-400 uppercase tracking-widest">ملاحظات المطبخ</span></div>
              <textarea className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-[11px] font-bold text-slate-700 outline-none focus:border-indigo-400 transition-all resize-none h-20 shadow-inner" placeholder="تعليمات خاصة للتحضير..." value={specialRequest} onChange={e => setSpecialRequest(e.target.value)} />
           </div>

           <div className="p-6 bg-[#0F172A] text-white rounded-t-[3rem] shadow-2xl space-y-5 border-t border-slate-700">
              <div className="space-y-2">
                 <div className="flex justify-between text-[11px] font-black text-slate-400"><span>المجموع الفرعي:</span><span className="text-white">{cartSubtotal} ج.م</span></div>
                 {orderType === 'delivery' && (<div className="flex justify-between text-[11px] font-black text-amber-500 border-t border-slate-800 pt-2 animate-in slide-in-from-right duration-300"><span>رسوم التوصيل ({selectedZone?.name || '...'}):</span><span className="font-black">+{deliveryCost} ج.م</span></div>)}
                 <div className="flex justify-between items-center pt-3 border-t border-slate-700"><span className="text-sm font-black text-slate-300 uppercase tracking-widest">الإجمالي النهائي</span><span className="text-3xl font-black text-indigo-400 tracking-tighter leading-none">{grandTotal} <span className="text-xs">ج.م</span></span></div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                 <button onClick={handleSuspendOrder} disabled={cart.length === 0} className="py-4 rounded-2xl bg-amber-600 text-white font-black text-xs flex items-center justify-center gap-2 hover:bg-amber-700 transition-all disabled:opacity-20 active:scale-95 shadow-xl"><PauseCircle size={18} /> تعليق</button>
                 <button onClick={handleFinalizeOrder} disabled={cart.length === 0} className="py-4 rounded-2xl bg-indigo-600 text-white font-black text-xs flex items-center justify-center gap-2 hover:bg-indigo-700 transition-all disabled:opacity-20 active:scale-95 shadow-xl"><CreditCard size={18} /> دفع الآن</button>
              </div>
           </div>
        </div>
      </div>

      {/* باقي المودالات تبقى كما هي مع لمسات طفيفة */}
      {showHistoryModal && selectedCustomer && (
        <div className="fixed inset-0 bg-slate-900/90 backdrop-blur-md z-[400] flex items-center justify-center p-6 animate-in fade-in">
           <div className="bg-white rounded-[3rem] w-full max-w-xl p-10 shadow-2xl animate-in zoom-in duration-300 flex flex-col relative overflow-hidden border border-slate-100">
              <button onClick={() => setShowHistoryModal(false)} className="absolute top-8 left-8 text-slate-300 hover:text-rose-600 transition-all"><X size={28}/></button>
              <h3 className="text-2xl font-black text-slate-800 mb-8 flex items-center gap-4 border-b border-slate-50 pb-4"><History className="text-indigo-600" size={32} /> السجل المالي: {selectedCustomer.cust_name}</h3>
              <div className="space-y-4 max-h-[60vh] overflow-y-auto custom-scrollbar pr-3">
                 {selectedCustomer.orderHistory?.map(order => (
                    <div key={order.id} className="p-6 bg-slate-50 border border-slate-200 rounded-[2rem] hover:border-indigo-300 hover:bg-white hover:shadow-xl transition-all group">
                       <div className="flex justify-between mb-3 items-center"><span className="text-[11px] font-black text-slate-400 flex items-center gap-2"><Clock size={14} className="text-indigo-400"/> {order.date}</span><span className="text-lg font-black text-indigo-600 tracking-tighter">{order.total} ج.م</span></div>
                       <p className="text-[12px] font-bold text-slate-600 leading-relaxed italic border-t border-slate-100 pt-3 group-hover:text-slate-800 transition-colors">"{order.itemsSummary}"</p>
                    </div>
                 ))}
              </div>
              <button onClick={() => setShowHistoryModal(false)} className="mt-10 w-full bg-slate-900 text-white py-5 rounded-[2rem] font-black shadow-xl active:scale-95 transition-all">إغلاق النافذة</button>
           </div>
        </div>
      )}

      {showReceiptModal && lastFinishedOrder && (
        <div className="fixed inset-0 bg-slate-900/90 backdrop-blur-md z-[400] flex items-center justify-center p-6 animate-in fade-in">
           <div className="bg-white rounded-[3.5rem] w-full max-w-md p-10 shadow-2xl animate-in zoom-in duration-300 flex flex-col relative overflow-hidden border border-slate-100">
              <div className="text-center mb-8">
                 <div className="w-20 h-20 bg-emerald-50 text-emerald-500 rounded-[2.5rem] flex items-center justify-center mx-auto mb-6 shadow-inner border border-emerald-100"><CheckCircle size={48} className="animate-in zoom-in duration-500" /></div>
                 <h3 className="text-3xl font-black text-slate-800 tracking-tighter">تم الدفع بنجاح</h3>
                 <p className="text-slate-400 font-bold text-[11px] mt-2 uppercase tracking-widest">الفاتورة المسجلة: #{lastFinishedOrder.id.toString().slice(-6)}</p>
              </div>
              <div className="bg-slate-50 rounded-[2.5rem] p-8 border border-slate-200 mb-8 max-h-80 overflow-y-auto custom-scrollbar shadow-inner">
                 <div className="space-y-4">
                    {lastFinishedOrder.items.map((item, idx) => (
                      <div key={idx} className="flex justify-between items-center text-xs border-b border-slate-100 pb-2">
                         <span className="font-black text-slate-800">{item.name} × {item.quantity}</span>
                         <span className="font-bold text-slate-600">{item.selling_price * item.quantity} ج.م</span>
                      </div>
                    ))}
                 </div>
                 <div className="pt-5 mt-5 border-t-2 border-dashed border-slate-300 flex justify-between items-center font-black">
                    <span className="text-slate-800 text-sm">الإجمالي النهائي:</span><span className="text-indigo-600 text-2xl tracking-tighter">{lastFinishedOrder.total} ج.م</span>
                 </div>
              </div>

              <div className="flex flex-col gap-4">
                 {lastFinishedOrder.customer?.phones[0] && (
                   <a 
                    href={generateWhatsAppLink()} 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-5 rounded-[2rem] font-black text-lg flex items-center justify-center gap-4 shadow-xl shadow-emerald-200 active:scale-95 transition-all animate-bounce-short"
                   >
                     <MessageCircle size={28} /> الفاتورة عبر واتس آب
                   </a>
                 )}
                 <div className="grid grid-cols-2 gap-3">
                   <button onClick={() => window.print()} className="bg-indigo-600 text-white py-4 rounded-2xl font-black text-sm flex items-center justify-center gap-2 shadow-lg active:scale-95 transition-all hover:bg-indigo-700"><Printer size={18} /> طباعة</button>
                   <button onClick={() => setShowReceiptModal(false)} className="bg-slate-100 text-slate-600 py-4 rounded-2xl font-black text-sm flex items-center justify-center shadow-lg active:scale-95 transition-all hover:bg-slate-200">إغلاق</button>
                 </div>
              </div>
           </div>
        </div>
      )}

      {/* مودال تأكيد إغلاق الوردية */}
      {showCloseShiftModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[500] flex items-center justify-center p-6 animate-in fade-in">
           <div className="bg-white rounded-[3.5rem] w-full max-w-md p-10 shadow-2xl animate-in zoom-in duration-300 flex flex-col items-center text-center border border-slate-100">
              <div className="w-24 h-24 bg-rose-50 text-rose-500 rounded-[2.5rem] flex items-center justify-center mb-8 border-4 border-rose-100 shadow-inner">
                 <AlertCircle size={48} className="animate-pulse" />
              </div>
              <h3 className="text-3xl font-black text-slate-800 mb-3 tracking-tighter">إغلاق الوردية</h3>
              <p className="text-slate-500 font-bold mb-10 leading-relaxed text-sm">Are you sure you want to close this shift?<br/>This action cannot be undone and will freeze today's logs.</p>
              
              <div className="flex gap-4 w-full">
                 <button 
                   onClick={handleCloseShift}
                   className="flex-1 bg-rose-600 text-white py-5 rounded-[2rem] font-black text-lg shadow-xl shadow-rose-200 active:scale-95 transition-all hover:bg-rose-700"
                 >
                    Confirm
                 </button>
                 <button 
                   onClick={() => setShowCloseShiftModal(false)}
                   className="flex-1 bg-slate-100 text-slate-600 py-5 rounded-[2rem] font-black text-lg active:scale-95 transition-all hover:bg-slate-200"
                 >
                    Cancel
                 </button>
              </div>
           </div>
        </div>
      )}

      <style>{`
        @keyframes bounce-short {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-4px); }
        }
        .animate-bounce-short {
          animation: bounce-short 2s infinite;
        }
        .custom-scrollbar::-webkit-scrollbar {
          width: 5px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #e2e8f0;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #cbd5e1;
        }
      `}</style>
    </div>
  );
};

export default POS;
