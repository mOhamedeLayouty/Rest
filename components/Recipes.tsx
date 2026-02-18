
import React, { useState, useMemo } from 'react';
import { 
  ChefHat, Plus, Info, Scale, ShoppingBag, ShoppingCart, Calculator, 
  ChevronRight, Save, Search, Filter, ArrowUpDown, 
  Trash2, X, Check, DollarSign, Package, PlusCircle, Barcode, Tag,
  TrendingUp, Layers, ArrowRight, Eye, AlertTriangle, ShieldCheck
} from 'lucide-react';
import { Product, RawMaterial, RecipeItem } from '../types';

const MOCK_PRODUCTS: Product[] = [
  { id: 1, barcode: '101', name: 'برجر دجاج كلاسيك', buy_price: 45, saleprice: 85, quantity: 100, category: 'وجبات', recipe: [
    { materialId: 1, quantity: 0.15, minQtyOverride: 20 },
    { materialId: 2, quantity: 1, minQtyOverride: 50 },
  ]},
  { id: 2, barcode: '102', name: 'بطاطس مقلية', buy_price: 12, saleprice: 35, quantity: 100, category: 'مقبلات', recipe: [] },
];

// Added missing 'scope' property to RawMaterial items to match interface definition
const RAW_LIST: RawMaterial[] = [
  { id: 1, name: 'لحم بقري', unit: 'كيلو', currentQty: 10, minQty: 5, costPerUnit: 280, scope: 'MAIN_ONLY' },
  { id: 2, name: 'خبز برجر', unit: 'قطعة', currentQty: 100, minQty: 20, costPerUnit: 3, scope: 'ALL_BRANCHES' },
  { id: 3, name: 'زيت قلي نباتي', unit: 'لتر', currentQty: 50, minQty: 10, costPerUnit: 65, scope: 'MAIN_ONLY' },
  { id: 4, name: 'طماطم طازجة', unit: 'كيلو', currentQty: 30, minQty: 5, costPerUnit: 25, scope: 'ALL_BRANCHES' },
  { id: 5, name: 'بصل أحمر', unit: 'كيلو', currentQty: 20, minQty: 5, costPerUnit: 15, scope: 'ALL_BRANCHES' },
  { id: 6, name: 'جبنة شيدر', unit: 'جرام', currentQty: 5000, minQty: 1000, costPerUnit: 0.45, scope: 'ALL_BRANCHES' },
];

const RecipesView: React.FC = () => {
  const [products, setProducts] = useState<Product[]>(MOCK_PRODUCTS);
  const [selectedProductId, setSelectedProductId] = useState<number>(MOCK_PRODUCTS[0].id);
  const [isAddingIngredient, setIsAddingIngredient] = useState(false);
  const [isAddingProduct, setIsAddingProduct] = useState(false);
  
  const [newProduct, setNewProduct] = useState<Partial<Product>>({
    name: '',
    barcode: '',
    category: 'وجبات',
    saleprice: 0,
    quantity: 0,
    buy_price: 0,
    recipe: []
  });

  const [rawSearchTerm, setRawSearchTerm] = useState('');
  const [rawUnitFilter, setRawUnitFilter] = useState<'all' | string>('all');
  const [rawSortOrder, setRawSortOrder] = useState<'asc' | 'desc' | 'none'>('none');

  const selectedProduct = products.find(p => p.id === selectedProductId);

  const filteredRawMaterials = useMemo(() => {
    let result = RAW_LIST.filter(m => {
      const matchesSearch = m.name.includes(rawSearchTerm);
      const matchesUnit = rawUnitFilter === 'all' || m.unit === rawUnitFilter;
      const alreadyAdded = selectedProduct?.recipe?.some(r => r.materialId === m.id);
      return matchesSearch && matchesUnit && !alreadyAdded;
    });

    if (rawSortOrder !== 'none') {
      result.sort((a, b) => {
        return rawSortOrder === 'asc' 
          ? a.costPerUnit - b.costPerUnit 
          : b.costPerUnit - a.costPerUnit;
      });
    }

    return result;
  }, [rawSearchTerm, rawUnitFilter, rawSortOrder, selectedProduct?.recipe]);

  const handleAddNewProduct = () => {
    if (!newProduct.name || !newProduct.saleprice) {
        alert("يرجى إدخال اسم الصنف وسعر البيع على الأقل");
        return;
    }
    const id = Date.now();
    const productToAdd: Product = {
        ...newProduct as Product,
        id: id,
        barcode: newProduct.barcode || id.toString(),
        recipe: []
    };
    setProducts(prev => [productToAdd, ...prev]);
    setSelectedProductId(id);
    setIsAddingProduct(false);
    setNewProduct({ name: '', barcode: '', category: 'وجبات', saleprice: 0, quantity: 0, buy_price: 0, recipe: [] });
  };

  const addIngredientToRecipe = (material: RawMaterial) => {
    const newRecipeItem: RecipeItem = { materialId: material.id, quantity: 1, minQtyOverride: material.minQty };
    setProducts(prev => prev.map(p => {
      if (p.id === selectedProductId) {
        return { ...p, recipe: [...(p.recipe || []), newRecipeItem] };
      }
      return p;
    }));
    setIsAddingIngredient(false);
    setRawSearchTerm('');
  };

  const removeIngredient = (materialId: number) => {
    setProducts(prev => prev.map(p => {
      if (p.id === selectedProductId) {
        return { ...p, recipe: p.recipe?.filter(r => r.materialId !== materialId) };
      }
      return p;
    }));
  };

  const updateIngredientQuantity = (materialId: number, qty: number) => {
    setProducts(prev => prev.map(p => {
      if (p.id === selectedProductId) {
        return {
          ...p,
          recipe: p.recipe?.map(r => r.materialId === materialId ? { ...r, quantity: qty } : r)
        };
      }
      return p;
    }));
  };

  const updateIngredientMinQty = (materialId: number, minQty: number) => {
    setProducts(prev => prev.map(p => {
      if (p.id === selectedProductId) {
        return {
          ...p,
          recipe: p.recipe?.map(r => r.materialId === materialId ? { ...r, minQtyOverride: minQty } : r)
        };
      }
      return p;
    }));
  };

  const totalCost = useMemo(() => {
    return selectedProduct?.recipe?.reduce((sum, item) => {
      const material = RAW_LIST.find(r => r.id === item.materialId);
      return sum + (item.quantity * (material?.costPerUnit || 0));
    }, 0) || 0;
  }, [selectedProduct?.recipe]);

  const profitMargin = selectedProduct ? (selectedProduct.saleprice - totalCost) : 0;
  const profitPercentage = selectedProduct ? (profitMargin / selectedProduct.saleprice) * 100 : 0;

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
           <div className="bg-blue-600 p-4 rounded-2xl text-white shadow-xl shadow-blue-600/20">
              <ChefHat size={32} />
           </div>
           <div>
              <h2 className="text-3xl font-black text-slate-800 tracking-tight">إدارة الأصناف والرسبي</h2>
              <p className="text-slate-400 text-sm font-medium">هندسة المنيو، حساب التكاليف، وتحليل الربحية لكل صنف</p>
           </div>
        </div>
        <div className="flex gap-4">
           <button 
             onClick={() => setIsAddingProduct(true)}
             className="bg-[#0F172A] text-white px-8 py-4 rounded-2xl font-black flex items-center gap-3 shadow-xl shadow-slate-200 active:scale-95 transition-all"
           >
              <PlusCircle size={20} /> إضافة صنف للمنيو
           </button>
           <button className="bg-emerald-600 text-white px-8 py-4 rounded-2xl font-black flex items-center gap-3 shadow-xl shadow-emerald-600/20 active:scale-95 transition-all">
             <Save size={20} /> حفظ التغييرات
           </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 h-[750px]">
        <div className="lg:col-span-1 bg-white rounded-[3rem] border border-slate-100 shadow-sm overflow-hidden flex flex-col">
          <div className="p-8 border-b bg-slate-50/50">
             <div className="flex justify-between items-center mb-4">
                <span className="font-black text-slate-500 text-[10px] uppercase tracking-[0.2em]">قائمة المنيو</span>
                <span className="bg-blue-100 text-blue-600 px-3 py-1 rounded-full text-[10px] font-black">{products.length}</span>
             </div>
             <div className="relative">
                <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-300" size={16} />
                <input 
                   type="text" 
                   placeholder="بحث في الأصناف..." 
                   className="w-full pr-11 py-3 bg-white border border-slate-100 rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                />
             </div>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
            {products.map(p => (
              <div 
                key={p.id} 
                onClick={() => setSelectedProductId(p.id)}
                className={`p-5 rounded-[2rem] cursor-pointer transition-all border-2 flex items-center justify-between relative overflow-hidden group ${
                  selectedProductId === p.id 
                  ? 'bg-blue-600 border-blue-600 text-white shadow-xl shadow-blue-600/20' 
                  : 'bg-white border-transparent hover:border-slate-50 shadow-sm hover:shadow-md'
                }`}
              >
                <div className="relative z-10">
                   <h5 className="font-black text-sm truncate max-w-[120px]">{p.name}</h5>
                   <p className={`text-[10px] font-bold ${selectedProductId === p.id ? 'text-blue-100' : 'text-slate-400'}`}>{p.category}</p>
                </div>
                <div className="flex items-center gap-2 relative z-10">
                   <span className={`text-[10px] font-black px-2 py-1 rounded-lg ${selectedProductId === p.id ? 'bg-white/20 text-white' : 'bg-slate-50 text-slate-400'}`}>
                      {p.saleprice} ج.م
                   </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-3 bg-white rounded-[3rem] border border-slate-100 shadow-sm p-10 flex flex-col overflow-hidden relative">
           {!selectedProduct ? (
             <div className="flex-1 flex flex-col items-center justify-center text-center p-20 opacity-30">
                <ChefHat size={120} strokeWidth={0.5} className="mb-8" />
                <h3 className="text-3xl font-black text-slate-800">اختر صنفاً للمعاينة</h3>
                <p className="text-slate-500 font-bold max-w-xs mt-2">يرجى اختيار صنف من القائمة الجانبية لعرض تفاصيله وبناء الرسبي الخاص به</p>
             </div>
           ) : (
             <>
               <div className="flex flex-col md:flex-row items-start justify-between gap-8 mb-10 pb-10 border-b border-slate-100">
                  <div className="flex items-center gap-6">
                     <div className="w-24 h-24 bg-blue-50 rounded-[2.5rem] flex items-center justify-center text-blue-600 shadow-inner group-hover:rotate-12 transition-transform duration-500">
                        <ChefHat size={48} />
                     </div>
                     <div>
                        <div className="flex items-center gap-3 mb-1">
                           <h3 className="text-4xl font-black text-slate-800 tracking-tighter">{selectedProduct.name}</h3>
                           <span className="bg-emerald-50 text-emerald-600 px-3 py-1 rounded-full text-[10px] font-black border border-emerald-100">نشط بالمنيو</span>
                        </div>
                        <div className="flex items-center gap-6 mt-3">
                           <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
                              <Barcode size={14} className="text-blue-500" />
                              الباركود: <span className="text-slate-700 font-black">{selectedProduct.barcode}</span>
                           </div>
                           <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
                              <Tag size={14} className="text-blue-500" />
                              القسم: <span className="text-slate-700 font-black">{selectedProduct.category}</span>
                           </div>
                           <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
                              <DollarSign size={14} className="text-blue-500" />
                              سعر البيع: <span className="text-blue-600 font-black text-lg">{selectedProduct.saleprice} ج.م</span>
                           </div>
                        </div>
                     </div>
                  </div>

                  <div className="bg-[#0F172A] p-6 rounded-[2.5rem] text-white shadow-2xl border border-slate-800 flex items-center gap-10 min-w-[320px]">
                     <div className="flex-1">
                        <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">هامش الربح المتوقع</p>
                        <div className="flex items-end gap-2">
                           <h4 className={`text-3xl font-black tracking-tighter ${profitMargin > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                             {profitMargin.toFixed(2)} <span className="text-xs">ج.م</span>
                           </h4>
                           <span className={`text-xs font-black mb-1.5 ${profitMargin > 0 ? 'text-emerald-500/50' : 'text-rose-500/50'}`}>
                              ({profitPercentage.toFixed(1)}%)
                           </span>
                        </div>
                     </div>
                     <div className="text-left border-r border-slate-800 pr-8">
                        <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">إجمالي التكلفة</p>
                        <p className="text-2xl font-black text-blue-400 tracking-tighter">{totalCost.toFixed(2)} ج.م</p>
                     </div>
                  </div>
               </div>

               <div className="flex items-center justify-between mb-6">
                  <h4 className="text-xl font-black text-slate-800 flex items-center gap-3">
                     <Layers className="text-blue-600" /> تفاصيل المكونات (Recipe)
                  </h4>
                  <button 
                    onClick={() => setIsAddingIngredient(true)}
                    className="flex items-center gap-2 text-blue-600 font-black text-xs hover:bg-blue-50 px-4 py-2 rounded-xl transition-all"
                  >
                     <PlusCircle size={16} /> إضافة مادة خام جديدة
                  </button>
               </div>

               <div className="flex-1 overflow-y-auto space-y-4 pr-2 custom-scrollbar">
                  {selectedProduct.recipe && selectedProduct.recipe.length > 0 ? (
                    <div className="grid grid-cols-1 gap-3">
                       {selectedProduct.recipe.map((item, idx) => {
                          const material = RAW_LIST.find(r => r.id === item.materialId);
                          const itemTotalCost = item.quantity * (material?.costPerUnit || 0);
                          
                          return (
                             <div key={idx} className="flex flex-col md:flex-row items-center gap-6 bg-slate-50/50 p-6 rounded-[2.2rem] border border-slate-100 group transition-all hover:bg-white hover:shadow-xl hover:border-blue-100">
                                <div className="w-14 h-14 bg-white rounded-2xl flex items-center justify-center text-slate-300 shadow-sm group-hover:bg-blue-600 group-hover:text-white transition-all duration-500">
                                   <Scale size={28} />
                                </div>
                                <div className="flex-1">
                                   <div className="flex items-center gap-2 mb-1">
                                      <h5 className="font-black text-slate-800 text-lg">{material?.name}</h5>
                                      <span className="text-[10px] font-black bg-slate-200/50 text-slate-500 px-2 py-0.5 rounded-md uppercase tracking-widest">خامة أساسية</span>
                                   </div>
                                   <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">سعر الوحدة الحالي: {material?.costPerUnit} ج.م / {material?.unit}</p>
                                </div>
                                
                                <div className="flex flex-wrap items-center justify-end gap-6">
                                   <div className="flex flex-col items-center">
                                      <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1.5">الكمية المطلوبة</p>
                                      <div className="flex items-center gap-3 bg-white p-1 rounded-2xl border border-slate-100 shadow-sm">
                                         <button 
                                            onClick={() => updateIngredientQuantity(item.materialId, Math.max(0, item.quantity - 0.1))}
                                            className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-all"
                                         ><MinusCircle size={18}/></button>
                                         <div className="flex items-baseline gap-1">
                                            <input 
                                               type="number" 
                                               className="w-16 bg-transparent border-none font-black text-center text-lg outline-none"
                                               value={item.quantity}
                                               onChange={(e) => updateIngredientQuantity(item.materialId, Number(e.target.value))}
                                            />
                                            <span className="text-[10px] font-black text-slate-400">{material?.unit}</span>
                                         </div>
                                         <button 
                                            onClick={() => updateIngredientQuantity(item.materialId, item.quantity + 0.1)}
                                            className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:bg-emerald-50 hover:text-emerald-600 transition-all"
                                         ><PlusCircle size={18}/></button>
                                      </div>
                                   </div>

                                   {/* New Min Stock Override Field */}
                                   <div className="flex flex-col items-center border-r border-slate-100 pr-6">
                                      <p className="text-[9px] font-black text-rose-500 uppercase tracking-widest mb-1.5 flex items-center gap-1">
                                         <AlertTriangle size={10} /> تنبيه الحد الأدنى
                                      </p>
                                      <div className="flex items-center gap-3 bg-white p-1 rounded-2xl border border-rose-100 shadow-sm">
                                         <button 
                                            onClick={() => updateIngredientMinQty(item.materialId, Math.max(0, (item.minQtyOverride || 0) - 1))}
                                            className="w-8 h-8 rounded-xl flex items-center justify-center text-rose-300 hover:bg-rose-50 hover:text-rose-600 transition-all"
                                         ><MinusCircle size={18}/></button>
                                         <div className="flex items-baseline gap-1">
                                            <input 
                                               type="number" 
                                               className="w-16 bg-transparent border-none font-black text-center text-lg outline-none text-rose-600"
                                               value={item.minQtyOverride || 0}
                                               onChange={(e) => updateIngredientMinQty(item.materialId, Number(e.target.value))}
                                            />
                                         </div>
                                         <button 
                                            onClick={() => updateIngredientMinQty(item.materialId, (item.minQtyOverride || 0) + 1)}
                                            className="w-8 h-8 rounded-xl flex items-center justify-center text-rose-300 hover:bg-rose-50 hover:text-rose-600 transition-all"
                                         ><PlusCircle size={18}/></button>
                                      </div>
                                   </div>
                                   
                                   <div className="w-32 text-center border-r px-6 border-slate-100">
                                      <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">تكلفة الصنف</p>
                                      <p className="text-xl font-black text-blue-600 tracking-tighter">{itemTotalCost.toFixed(2)} <span className="text-[10px]">ج.م</span></p>
                                   </div>

                                   <button 
                                      onClick={() => removeIngredient(item.materialId)}
                                      className="p-4 text-slate-200 hover:text-rose-500 hover:bg-rose-50 rounded-[1.5rem] transition-all"
                                   >
                                      <Trash2 size={24} />
                                   </button>
                                </div>
                             </div>
                          );
                       })}
                    </div>
                  ) : (
                    <div className="flex-1 flex flex-col items-center justify-center p-20 bg-slate-50/50 border-2 border-dashed border-slate-100 rounded-[3rem] opacity-30 grayscale group hover:opacity-50 transition-all">
                       <ShoppingCart size={80} strokeWidth={1} className="mb-6" />
                       <div className="text-center">
                          <h4 className="font-black text-2xl text-slate-800">الوصفة فارغة تماماً</h4>
                          <p className="text-slate-500 font-bold max-w-xs mt-2">لا يمكن حساب تكلفة الصنف الحقيقية دون إضافة المواد الخام المستخدمة في تحضيره</p>
                       </div>
                       <button 
                         onClick={() => setIsAddingIngredient(true)}
                         className="mt-8 bg-blue-600 text-white px-8 py-3 rounded-2xl font-black text-sm shadow-lg group-hover:scale-110 transition-transform"
                       >
                          إضافة أول مادة خام
                       </button>
                    </div>
                  )}
               </div>

               <div className="mt-8 pt-8 border-t border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-4 text-slate-400 text-sm font-bold">
                     <Info size={18} />
                     تنبيه: الحد الأدنى المخصص (Override) يسمح ببدء التنبيهات مبكراً لهذا الصنف تحديداً.
                  </div>
                  <div className="flex gap-4">
                     <button className="bg-slate-100 text-slate-600 px-8 py-4 rounded-[1.8rem] font-black flex items-center gap-2 hover:bg-slate-200 transition-all active:scale-95">
                        <TrendingUp size={20} /> تحليل الربحية التفصيلي
                     </button>
                  </div>
               </div>
             </>
           )}
        </div>
      </div>

      {isAddingIngredient && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[200] flex items-center justify-center p-6 animate-in fade-in">
           <div className="bg-white rounded-[3.5rem] w-full max-w-3xl p-12 shadow-2xl animate-in zoom-in duration-300 relative overflow-hidden flex flex-col max-h-[90vh]">
              <div className="flex justify-between items-center mb-10">
                 <div className="flex items-center gap-5">
                    <div className="w-16 h-16 bg-blue-600 text-white rounded-2xl flex items-center justify-center shadow-lg shadow-blue-200">
                       <Package size={32} />
                    </div>
                    <div>
                       <h3 className="text-2xl font-black text-slate-800 tracking-tight">إضافة مادة خام للوصفة</h3>
                       <p className="text-slate-400 text-sm font-bold">اختر المادة الخام من القائمة لبدء حساب تكلفتها</p>
                    </div>
                 </div>
                 <button onClick={() => setIsAddingIngredient(false)} className="p-3 bg-slate-50 text-slate-400 rounded-2xl hover:text-rose-50 hover:text-rose-600 transition-all"><X size={24} /></button>
              </div>

              <div className="flex flex-col md:flex-row gap-4 mb-8">
                 <div className="flex-1 relative group">
                    <Search className="absolute right-5 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-blue-500 transition-colors" size={20} />
                    <input 
                       type="text" 
                       placeholder="ابحث باسم المادة الخام..." 
                       className="w-full pr-14 py-4 bg-slate-50 border border-slate-100 rounded-2xl font-black shadow-inner outline-none focus:ring-4 focus:ring-blue-500/10 transition-all"
                       value={rawSearchTerm}
                       onChange={e => setRawSearchTerm(e.target.value)}
                    />
                 </div>
                 <div className="flex items-center gap-2 px-2">
                    <button 
                       onClick={() => setRawSortOrder(prev => prev === 'asc' ? 'desc' : prev === 'desc' ? 'none' : 'asc')}
                       className={`flex items-center gap-2 px-6 py-4 rounded-2xl font-black text-xs border transition-all ${
                          rawSortOrder !== 'none' ? 'bg-[#0F172A] text-white border-slate-900 shadow-xl shadow-slate-200' : 'bg-white text-slate-600 border-slate-100 hover:bg-slate-50'
                       }`}
                    >
                       <DollarSign size={16} />
                       تكلفة الوحدة
                       {rawSortOrder !== 'none' && (rawSortOrder === 'asc' ? <ArrowUpDown size={14} className="rotate-180" /> : <ArrowUpDown size={14} />)}
                    </button>
                 </div>
              </div>

              <div className="flex-1 overflow-y-auto space-y-3 pr-2 custom-scrollbar pb-4">
                 {filteredRawMaterials.length > 0 ? (
                    filteredRawMaterials.map(m => (
                       <div 
                          key={m.id} 
                          onClick={() => addIngredientToRecipe(m)}
                          className="flex items-center justify-between p-6 bg-slate-50 border border-slate-100 rounded-3xl cursor-pointer hover:bg-white hover:shadow-xl hover:border-blue-100 transition-all group"
                       >
                          <div className="flex items-center gap-5">
                             <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center text-slate-400 shadow-sm group-hover:bg-blue-600 group-hover:text-white transition-all">
                                <Scale size={24} />
                             </div>
                             <div>
                                <h5 className="font-black text-slate-800 text-lg">{m.name}</h5>
                                <p className="text-[10px] font-black text-blue-500 bg-blue-50 px-3 py-1 rounded-full border border-blue-100 inline-block mt-1 uppercase tracking-widest">{m.unit}</p>
                             </div>
                          </div>
                          <div className="text-right flex items-center gap-6">
                             <div className="border-l pl-8 border-slate-200">
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">السعر / التكلفة</p>
                                <p className="text-xl font-black text-slate-800">{m.costPerUnit} ج.م</p>
                             </div>
                             <div className="w-10 h-10 rounded-full bg-white border border-slate-100 flex items-center justify-center text-blue-600 shadow-sm group-hover:bg-blue-600 group-hover:text-white transition-all">
                                <Plus size={20} />
                             </div>
                          </div>
                       </div>
                    ))
                 ) : (
                    <div className="p-20 text-center flex flex-col items-center justify-center gap-4 opacity-40">
                       <Search size={48} />
                       <p className="font-black text-lg">لم يتم العثور على خامات مطابقة</p>
                    </div>
                 )}
              </div>
           </div>
        </div>
      )}

      {isAddingProduct && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[210] flex items-center justify-center p-6 animate-in fade-in">
           <div className="bg-white rounded-[3.5rem] w-full max-w-xl p-12 shadow-2xl animate-in zoom-in duration-300 relative overflow-hidden">
              <div className="flex justify-between items-center mb-10">
                 <div className="flex items-center gap-5">
                    <div className="w-16 h-16 bg-blue-600 text-white rounded-2xl flex items-center justify-center shadow-lg">
                       <PlusCircle size={32} />
                    </div>
                    <div>
                       <h3 className="text-2xl font-black text-slate-800 tracking-tight">إضافة صنف منيو جديد</h3>
                       <p className="text-slate-400 text-sm font-bold mt-1">إنشاء سجل الصنف الأساسي قبل بناء الوصفة</p>
                    </div>
                 </div>
                 <button onClick={() => setIsAddingProduct(false)} className="p-3 bg-slate-50 text-slate-400 rounded-2xl hover:text-rose-600 transition-all"><X size={24} /></button>
              </div>

              <div className="space-y-6 mb-10">
                 <div className="space-y-2">
                    <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest px-2">اسم الوجبة / الصنف</label>
                    <input 
                       type="text" 
                       className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-black text-slate-800 focus:ring-4 focus:ring-blue-500/10 shadow-inner"
                       value={newProduct.name}
                       onChange={e => setNewProduct({...newProduct, name: e.target.value})}
                       placeholder="مثال: تشيكن رانش برجر"
                    />
                 </div>

                 <div className="grid grid-cols-2 gap-6">
                    <div className="space-y-2">
                       <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest px-2">الباركود</label>
                       <input 
                          type="text" 
                          className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-black text-slate-800 focus:ring-4 focus:ring-blue-500/10 shadow-inner"
                          value={newProduct.barcode}
                          onChange={e => setNewProduct({...newProduct, barcode: e.target.value})}
                          placeholder="الباركود أو الكود المختصر"
                       />
                    </div>
                    <div className="space-y-2">
                       <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest px-2">القسم الرئيسي</label>
                       <select 
                          className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-black text-slate-800 focus:ring-4 focus:ring-blue-500/10 shadow-inner appearance-none"
                          value={newProduct.category}
                          onChange={e => setNewProduct({...newProduct, category: e.target.value})}
                       >
                          <option value="وجبات">وجبات رئيسية</option>
                          <option value="مقبلات">مقبلات وجوانب</option>
                          <option value="مشروبات">مشروبات غازية/عصائر</option>
                          <option value="حلويات">حلويات</option>
                       </select>
                    </div>
                 </div>

                 <div className="space-y-2">
                    <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest px-2 text-blue-600">سعر البيع النهائي (ج.م)</label>
                    <input 
                       type="number" 
                       className="w-full bg-slate-50 border-none rounded-2xl px-6 py-5 font-black text-center text-4xl text-blue-600 focus:ring-4 focus:ring-blue-500/10 shadow-inner"
                       value={newProduct.saleprice}
                       onChange={e => setNewProduct({...newProduct, saleprice: Number(e.target.value)})}
                       placeholder="0.00"
                    />
                 </div>
              </div>

              <div className="flex gap-4">
                 <button 
                    onClick={handleAddNewProduct}
                    className="flex-1 bg-blue-600 text-white py-5 rounded-[2rem] font-black text-lg flex items-center justify-center gap-3 shadow-xl shadow-blue-600/20 active:scale-95 transition-all"
                 >
                    <Check size={24} /> حفظ الصنف والبدء
                 </button>
                 <button onClick={() => setIsAddingProduct(false)} className="flex-1 bg-slate-100 text-slate-600 py-5 rounded-[2rem] font-black text-lg active:scale-95 transition-all">إلغاء</button>
              </div>
           </div>
        </div>
      )}
    </div>
  );
};

const MinusCircle = ({size, className}: any) => (
   <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M8 12h8"/></svg>
);

export default RecipesView;
