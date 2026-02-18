
import React, { useState } from 'react';
import { UsersRound, Plus, Search, Wallet, Calendar, Landmark, BadgeCheck, MoreVertical, MinusCircle, PlusCircle, X, Check, Save, UserPlus, Briefcase, DollarSign, ChevronDown, Edit } from 'lucide-react';
import { Employee, AppUser, Branch } from '../types';
import { createEmployee, updateEmployee } from '../api';

interface Props {
  user: AppUser;
  sharedBranches: Branch[];
  sharedEmployees: Employee[];
  setSharedEmployees: React.Dispatch<React.SetStateAction<Employee[]>>;
}

const EmployeesView: React.FC<Props> = ({ user, sharedBranches, sharedEmployees, setSharedEmployees }) => {
  const isAdmin = user.role === 'admin';
  const currentUserBranchId = typeof user.branchId === 'number' ? user.branchId : 1;
  
  // Use sharedBranches from props
  const branchesToUse = sharedBranches && sharedBranches.length > 0 ? sharedBranches : [];
  
  const employees = isAdmin ? sharedEmployees : sharedEmployees.filter(e => e.branchId === currentUserBranchId);
  
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'add' | 'edit'>('add');
  
  const [formData, setFormData] = useState<Partial<Employee>>({
    name: '',
    role: 'ويتر',
    branchId: currentUserBranchId,
    baseSalary: 0,
    isActive: true,
    workDays: 26,
    advances: 0
  });

  const filteredEmployees = employees.filter(e => e.name.includes(searchTerm));

  const handleOpenAdd = () => {
    setModalMode('add');
    setFormData({
      name: '',
      role: 'ويتر',
      branchId: currentUserBranchId,
      baseSalary: 0,
      isActive: true,
      workDays: 26,
      advances: 0
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (emp: Employee) => {
    setModalMode('edit');
    setFormData(emp);
    setIsModalOpen(true);
  };

  const handleSave = () => {
    if (!formData.name || !formData.baseSalary) {
        alert("يرجى إكمال البيانات الأساسية");
        return;
    }

    if (modalMode === 'add') {
      createEmployee({
        name: formData.name as string,
        role: formData.role as string,
        branchId: Number(formData.branchId),
        baseSalary: Number(formData.baseSalary),
        advances: Number(formData.advances || 0),
        workDays: Number(formData.workDays || 26),
        isActive: Boolean(formData.isActive ?? true),
      }).then((emp) => {
        setSharedEmployees(prev => [emp, ...prev]);
        setIsModalOpen(false);
      }).catch((err) => alert(err instanceof Error ? err.message : 'Failed to create employee'));
    } else if (formData.id) {
      updateEmployee(formData.id, formData).then((emp) => {
        setSharedEmployees(prev => prev.map(e => e.id === emp.id ? emp : e));
        setIsModalOpen(false);
      }).catch((err) => alert(err instanceof Error ? err.message : 'Failed to update employee'));
    }
  };

  const getBranchName = (id: number) => branchesToUse.find(b => b.id === id)?.name || 'غير معروف';

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="flex items-center gap-4">
           <div className="bg-blue-600 p-4 rounded-2xl text-white shadow-xl shadow-blue-600/20">
              <UsersRound size={32} />
           </div>
           <div>
              <h2 className="text-3xl font-black text-slate-800 tracking-tight">شؤون الموظفين</h2>
              <p className="text-slate-400 text-sm font-medium mt-1">إدارة الكادر البشري وربط الموظفين بالفروع</p>
           </div>
        </div>
        <button 
          onClick={handleOpenAdd}
          className="bg-blue-600 text-white px-8 py-4 rounded-2xl font-black flex items-center gap-3 shadow-xl shadow-blue-600/20 hover:bg-blue-700 transition-all active:scale-95"
        >
          <Plus size={20} /> إضافة موظف جديد
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
         <EmployeeStat label="إجمالي المرتبات" value={`${employees.reduce((a,b)=>a+b.baseSalary, 0).toLocaleString()} ج.م`} icon={<Wallet className="text-blue-500"/>} color="bg-blue-50" />
         <EmployeeStat label="إجمالي السلف" value={`${employees.reduce((a,b)=>a+b.advances, 0).toLocaleString()} ج.م`} icon={<MinusCircle className="text-rose-500"/>} color="bg-rose-50" />
         <EmployeeStat label="موظفين نشطين" value={employees.length.toString()} icon={<BadgeCheck className="text-emerald-500"/>} color="bg-emerald-50" />
         <EmployeeStat label="الربط بالفروع" value={isAdmin ? `${branchesToUse.length} فروع` : getBranchName(currentUserBranchId)} icon={<Landmark className="text-amber-500"/>} color="bg-amber-50" />
      </div>

      <div className="bg-white rounded-[3rem] shadow-sm border border-gray-100 overflow-hidden flex flex-col">
          <div className="p-8 border-b flex gap-4 bg-gray-50/30">
             <div className="flex-1 relative">
                <Search className="absolute right-5 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                <input 
                   type="text" placeholder={`ابحث في موظفي ${isAdmin ? 'المؤسسة' : getBranchName(currentUserBranchId)}...`}
                   className="w-full pr-14 py-4 bg-white border border-gray-200 rounded-2xl focus:ring-4 focus:ring-blue-500/10 font-black text-sm shadow-sm transition-all"
                   value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
                />
             </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">
                  <th className="px-10 py-6">الموظف / الدور</th>
                  <th className="px-10 py-6 text-center">الفرع التابع له</th>
                  <th className="px-10 py-6 text-center">الراتب الأساسي</th>
                  <th className="px-10 py-6 text-center text-rose-500">السلف المسحوبة</th>
                  <th className="px-10 py-6 text-center text-emerald-600">صافي الاستحقاق</th>
                  <th className="px-10 py-6 text-center">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filteredEmployees.map(emp => (
                  <tr key={emp.id} className="hover:bg-slate-50/50 transition-colors group">
                    <td className="px-10 py-6">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-white border-2 border-slate-100 rounded-2xl flex items-center justify-center text-blue-600 font-black shadow-sm group-hover:bg-blue-600 group-hover:text-white transition-all">
                          {emp.name.charAt(0)}
                        </div>
                        <div>
                          <p className="font-black text-slate-800 text-base">{emp.name}</p>
                          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{emp.role}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-10 py-6 text-center">
                       <span className="inline-flex items-center gap-2 text-xs font-black text-slate-600 bg-slate-50 px-4 py-2 rounded-full border border-slate-100">
                          <Landmark size={14} className="text-blue-500" />
                          {getBranchName(emp.branchId)}
                       </span>
                    </td>
                    <td className="px-10 py-6 text-center font-black text-slate-700">{emp.baseSalary.toLocaleString()} ج.م</td>
                    <td className="px-10 py-6 text-center font-black text-rose-500">-{emp.advances.toLocaleString()} ج.م</td>
                    <td className="px-10 py-6 text-center">
                      <span className="font-black text-emerald-600 bg-emerald-50 px-4 py-2 rounded-xl border border-emerald-100">
                         {(emp.baseSalary - emp.advances).toLocaleString()} ج.م
                      </span>
                    </td>
                    <td className="px-10 py-6 text-center">
                      <div className="flex items-center justify-center gap-2">
                         <button onClick={() => handleOpenEdit(emp)} className="p-2 text-slate-300 hover:text-blue-600 transition-colors" title="تعديل البيانات"><Edit size={18}/></button>
                         <button className="p-2 text-slate-300 hover:text-rose-600 transition-colors" title="سلف/خصومات"><MinusCircle size={18}/></button>
                         <button className="p-2 text-slate-300 hover:text-slate-600 transition-colors"><MoreVertical size={18}/></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[150] flex items-center justify-center p-6 animate-in fade-in">
           <div className="bg-white rounded-[3.5rem] w-full max-w-2xl p-12 shadow-2xl animate-in zoom-in duration-300 relative overflow-hidden">
              <div className="flex justify-between items-center mb-10">
                 <div className="flex items-center gap-5">
                    <div className="w-16 h-16 bg-blue-50 rounded-[1.8rem] flex items-center justify-center text-blue-600 shadow-inner">
                       {modalMode === 'add' ? <UserPlus size={36} /> : <Edit size={36} />}
                    </div>
                    <div>
                       <h3 className="text-2xl font-black text-slate-800">
                          {modalMode === 'add' ? 'إضافة موظف جديد' : `تعديل بيانات: ${formData.name}`}
                       </h3>
                       <p className="text-slate-400 text-sm font-bold mt-1">
                          {isAdmin ? 'إدارة بيانات الموظف عبر فروع المؤسسة' : `إدارة موظفي ${getBranchName(currentUserBranchId)}`}
                       </p>
                    </div>
                 </div>
                 <button onClick={() => setIsModalOpen(false)} className="p-3 bg-slate-50 text-slate-400 rounded-2xl hover:text-rose-600 transition-all"><X size={24} /></button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-10">
                 <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-2">اسم الموظف الثلاثي</label>
                    <input 
                      type="text" 
                      className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-black text-slate-800 focus:ring-4 focus:ring-blue-500/10 shadow-inner" 
                      placeholder="مثال: محمد أحمد علي"
                      value={formData.name}
                      onChange={e => setFormData({...formData, name: e.target.value})}
                    />
                 </div>
                 <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-2">المسمى الوظيفي</label>
                    <div className="relative">
                      <select 
                        className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-black text-slate-800 focus:ring-4 focus:ring-blue-500/10 shadow-inner appearance-none"
                        value={formData.role}
                        onChange={e => setFormData({...formData, role: e.target.value})}
                      >
                         <option value="شيف">شيف</option>
                         <option value="كاشير">كاشير</option>
                         <option value="ويتر">ويتر</option>
                         <option value="طيار">طيار توصيل</option>
                         <option value="عامل نظافة">عامل نظافة</option>
                      </select>
                      <ChevronDown className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-300 pointer-events-none" size={18} />
                    </div>
                 </div>
                 <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-2">الفرع التابع له</label>
                    <div className="relative">
                       <select 
                         disabled={!isAdmin}
                         className={`w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-black text-slate-800 focus:ring-4 focus:ring-blue-500/10 shadow-inner appearance-none ${!isAdmin ? 'opacity-70 cursor-not-allowed text-slate-500 bg-slate-100' : ''}`}
                         value={formData.branchId}
                         onChange={e => isAdmin && setFormData({...formData, branchId: Number(e.target.value)})}
                       >
                          {branchesToUse.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                       </select>
                       <ChevronDown className={`absolute left-5 top-1/2 -translate-y-1/2 text-slate-300 pointer-events-none ${!isAdmin ? 'hidden' : ''}`} size={18} />
                       <Landmark className={`absolute left-5 top-1/2 -translate-y-1/2 text-slate-300 ${isAdmin ? 'hidden' : ''}`} size={18} />
                    </div>
                    {!isAdmin && (
                       <p className="text-[9px] text-blue-500 px-2 font-bold tracking-tight flex items-center gap-1 mt-1">
                          <BadgeCheck size={10} /> هذا الموظف مثبت على فرعك الحالي
                       </p>
                    )}
                 </div>
                 <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-2 text-blue-600">الراتب الأساسي (ج.م)</label>
                    <div className="relative">
                       <input 
                         type="number" 
                         className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-black text-slate-800 focus:ring-4 focus:ring-blue-500/10 shadow-inner text-center text-xl" 
                         placeholder="0.00"
                         value={formData.baseSalary === 0 ? '' : formData.baseSalary}
                         onChange={e => setFormData({...formData, baseSalary: Number(e.target.value)})}
                       />
                       <DollarSign className="absolute left-5 top-1/2 -translate-y-1/2 text-emerald-500" size={24} />
                    </div>
                 </div>
              </div>

              <div className="flex gap-4">
                 <button 
                  onClick={handleSave}
                  className="flex-1 bg-blue-600 text-white py-5 rounded-[2rem] font-black text-lg flex items-center justify-center gap-3 shadow-xl shadow-blue-600/20 active:scale-95 transition-all"
                 >
                    <Save size={24} /> {modalMode === 'add' ? 'إتمام الحفظ والتعيين' : 'حفظ التعديلات'}
                 </button>
                 <button onClick={() => setIsModalOpen(false)} className="flex-1 bg-slate-100 text-slate-600 py-5 rounded-[2rem] font-black text-lg active:scale-95 transition-all">إلغاء</button>
              </div>
           </div>
        </div>
      )}
    </div>
  );
};

const EmployeeStat = ({label, value, icon, color}: any) => (
  <div className={`bg-white p-8 rounded-[2.5rem] border border-gray-100 flex items-center justify-between shadow-sm hover:shadow-xl transition-all group`}>
     <div>
        <p className="text-slate-400 text-[10px] font-black mb-1 uppercase tracking-[0.2em]">{label}</p>
        <h4 className="text-2xl font-black text-slate-800 tracking-tight">{value}</h4>
     </div>
     <div className={`w-16 h-16 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-110 duration-500 ${color}`}>
        {React.cloneElement(icon as React.ReactElement<any>, { size: 32 })}
     </div>
  </div>
);

export default EmployeesView;
