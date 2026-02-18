
import React, { useState, useEffect, useMemo } from 'react';
import { 
  LayoutDashboard, ShoppingCart, Users, Receipt, LogOut, 
  Menu, X, Landmark, FileBarChart, Settings as SettingsIcon, 
  Bell, User, ChefHat, Boxes, UsersRound, AlertTriangle, ArrowRight, Bike,
  PackageSearch, ArrowLeft, RefreshCw, ShoppingBasket
} from 'lucide-react';
import Dashboard from './components/Dashboard';
import POS from './components/POS';
import Inventory from './components/Inventory';
import Accounting from './components/Accounting';
import Customers from './components/Customers';
import BranchesView from './components/Branches';
import ReportsView from './components/Reports';
import SettingsView from './components/Settings';
import RecipesView from './components/Recipes';
import EmployeesView from './components/Employees';
import DeliveryLog from './components/DeliveryLog';
import Login from './components/Login';
import { AuditGovernancePolicy, fetchAuditGovernancePolicy, fetchAuditGovernanceStatus, fetchCustomers, fetchEmployees, fetchProducts, loadSessionUser, logout, updateAuditGovernancePolicy } from './api';
import { ViewState, AppUser, RawMaterial, MovementLog, SupplyOrder, Yawmia, AdvanceRequest, Shift, Product, Branch, Supplier, DeliveryZone, ManufacturedItem, BranchRequest, UserPermissions, Order, Customer, Employee } from './types';

const INITIAL_RAW: RawMaterial[] = [
  { id: 1, name: 'لحم بقري مفروم', unit: 'كيلو', currentQty: 15, minQty: 40, costPerUnit: 280, scope: 'MAIN_ONLY' },
  { id: 2, name: 'خبز برجر صابح', unit: 'قطعة', currentQty: 450, minQty: 100, costPerUnit: 2.5, scope: 'ALL_BRANCHES' },
  { id: 3, name: 'زيت قلي نباتي', unit: 'لتر', currentQty: 5, minQty: 25, costPerUnit: 65, scope: 'MAIN_ONLY' },
  { id: 4, name: 'صوص شيدر', unit: 'لتر', currentQty: 12, minQty: 10, costPerUnit: 120, scope: 'ALL_BRANCHES' },
  { id: 5, name: 'بهارات سرية', unit: 'جرام', currentQty: 1000, minQty: 200, costPerUnit: 0.5, scope: 'MAIN_ONLY' },
];

const INITIAL_MANUFACTURED: ManufacturedItem[] = [
  { 
    id: 100, 
    name: 'أقراص برجر متبلة', 
    unit: 'قطعة', 
    currentQty: 20,
    minQty: 50,
    recipe: [
      { materialId: 1, materialName: 'لحم بقري مفروم', qtyPerUnit: 0.15 },
      { materialId: 5, materialName: 'بهارات سرية', qtyPerUnit: 10 }
    ]
  }
];

const INITIAL_BRANCHES: Branch[] = [
  { id: 1, name: 'فرع العشرين', address: 'فيصل، شارع العشرين الرئيسي', phone: '01011223344', isActive: true, status: 'نشط' },
  { id: 2, name: 'فرع الدقي', address: 'شارع التحرير، أمام سينما التحرير', phone: '01155667788', isActive: true, status: 'نشط' },
];

const INITIAL_SUPPLIERS: Supplier[] = [
  { ID: 1, name: 'شركة النور للدواجن', tel: '01022334455', address: 'مزارع كفر الشيخ', prev: 'نشط' },
];

const INITIAL_ZONES: DeliveryZone[] = [
  { id: 1, name: 'حي الدقي', cost: 15 },
  { id: 2, name: 'حي المهندسين', cost: 25 },
  { id: 3, name: 'فيصل وعشرين', cost: 10 },
];

const ROLE_PERMISSIONS: Record<AppUser['role'], UserPermissions> = {
  admin: {
    canOpenCloseShift: true,
    canFinalizeOrder: true,
    canCreateExpense: true,
    canCreateAdvance: true,
    canApproveBranchRequest: true,
    canConfirmBranchReceipt: true,
    canManageUsers: true,
    canManageInventory: true,
    canViewReports: true,
  },
  manager: {
    canOpenCloseShift: true,
    canFinalizeOrder: true,
    canCreateExpense: true,
    canCreateAdvance: true,
    canApproveBranchRequest: false,
    canConfirmBranchReceipt: true,
    canManageUsers: false,
    canManageInventory: false,
    canViewReports: true,
  },
  cashier: {
    canOpenCloseShift: true,
    canFinalizeOrder: true,
    canCreateExpense: true,
    canCreateAdvance: false,
    canApproveBranchRequest: false,
    canConfirmBranchReceipt: false,
    canManageUsers: false,
    canManageInventory: false,
    canViewReports: false,
  },
};

const withPermissions = (user: AppUser): AppUser => ({
  ...user,
  permissions: user.permissions || ROLE_PERMISSIONS[user.role],
});

const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [isSessionLoading, setIsSessionLoading] = useState(true);
  const [currentView, setCurrentView] = useState<ViewState>('DASHBOARD');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [showNotifications, setShowNotifications] = useState(false);
  
  const [materials, setMaterials] = useState<RawMaterial[]>(INITIAL_RAW);
  const [manufacturedItems, setManufacturedItems] = useState<ManufacturedItem[]>(INITIAL_MANUFACTURED);
  const [branches, setBranches] = useState<Branch[]>(INITIAL_BRANCHES);
  const [suppliers, setSuppliers] = useState<Supplier[]>(INITIAL_SUPPLIERS);
  const [zones, setZones] = useState<DeliveryZone[]>(INITIAL_ZONES);
  const [systemUsers, setSystemUsers] = useState<AppUser[]>([
    { id: 1, username: 'admin', fullName: 'المدير العام', role: 'admin', branchId: 'all' },
  ]);

  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [movements, setMovements] = useState<MovementLog[]>([]);
  const [supplyOrders, setSupplyOrders] = useState<SupplyOrder[]>([]);
  const [yawmia, setYawmia] = useState<Yawmia[]>([]);
  const [advances, setAdvances] = useState<AdvanceRequest[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [branchRequests, setBranchRequests] = useState<BranchRequest[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [auditGovernance, setAuditGovernance] = useState<{
    threshold: number;
    branchId?: number;
    lastReviewedId: number;
    unreviewedCount: number;
    openHighSeverityCount: number;
    openBlockingSeverityCount: number;
    blockSeverityAtOrAbove: 'none' | 'low' | 'medium' | 'high';
    blockShiftClose: boolean;
  } | null>(null);
  const [auditGovernancePolicy, setAuditGovernancePolicy] = useState<AuditGovernancePolicy | null>(null);

  useEffect(() => {
    loadSessionUser()
      .then((user) => setCurrentUser(user ? withPermissions(user) : null))
      .finally(() => setIsSessionLoading(false));
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    fetchProducts().then(setProducts).catch(() => setProducts([]));
    fetchCustomers().then(setCustomers).catch(() => setCustomers([]));
    fetchEmployees().then(setEmployees).catch(() => setEmployees([]));
    fetchAuditGovernancePolicy().then(setAuditGovernancePolicy).catch(() => setAuditGovernancePolicy(null));
    const branchScope = typeof currentUser.branchId === 'number' ? currentUser.branchId : undefined;
    const refresh = () => fetchAuditGovernanceStatus(branchScope).then(setAuditGovernance).catch(() => setAuditGovernance(null));
    refresh();
    const t = setInterval(refresh, 30000);
    return () => clearInterval(t);
  }, [currentUser]);

  const lowStockCount = useMemo(() => {
    const lowRaw = materials.filter(m => m.currentQty < m.minQty).length;
    const lowMan = manufacturedItems.filter(m => m.currentQty < m.minQty).length;
    return lowRaw + lowMan;
  }, [materials, manufacturedItems]);

  const navItems = [
    { id: 'POS', label: 'نقطة البيع (POS)', icon: <ShoppingCart size={20} />, roles: ['admin', 'manager', 'cashier'] },
    { id: 'DELIVERY_LOG', label: 'تتبع الطيارين', icon: <Bike size={20} />, roles: ['admin', 'manager', 'cashier'] },
    { id: 'BRANCHES', label: 'بيانات الفرع والمخزن', icon: <Landmark size={20} />, roles: ['admin', 'manager', 'cashier'] },
    { id: 'EMPLOYEES', label: 'شؤون الموظفين', icon: <UsersRound size={20} />, roles: ['admin', 'manager'] },
    { id: 'INVENTORY', label: 'المخزن الرئيسي', icon: <Boxes size={20} />, roles: ['admin'] },
    { id: 'RECIPES', label: 'الأصناف والتكاليف', icon: <ChefHat size={20} />, roles: ['admin'] },
    { id: 'REPORTS', label: 'التقارير الحية', icon: <FileBarChart size={20} />, roles: ['admin', 'manager'] },
    { id: 'DASHBOARD', label: 'الإحصائيات', icon: <LayoutDashboard size={20} />, roles: ['admin'] },
    { id: 'CUSTOMERS', label: 'قاعدة العملاء', icon: <Users size={20} />, roles: ['admin', 'manager'] },
    { id: 'ACCOUNTING', label: 'اليومية والسلف', icon: <Receipt size={20} />, roles: ['admin', 'manager', 'cashier'] },
    { id: 'SETTINGS', label: 'الإعدادات', icon: <SettingsIcon size={20} />, roles: ['admin'] },
  ];

  if (isSessionLoading) {
    return <div className="min-h-screen bg-[#F0F2F5] font-['Cairo'] flex items-center justify-center text-slate-500 font-bold">Loading secure session...</div>;
  }

  if (!currentUser) {
    return <Login onLogin={(u) => setCurrentUser(withPermissions(u))} />;
  }

  const renderView = () => {
    switch (currentView) {
      case 'POS': return <POS user={currentUser} sharedShifts={shifts} setSharedShifts={setShifts} sharedYawmia={yawmia} setSharedYawmia={setYawmia} sharedZones={zones} sharedOrders={orders} setSharedOrders={setOrders} sharedProducts={products} sharedCustomers={customers} governanceBlockShiftClose={Boolean(auditGovernance?.blockShiftClose)} />;
      case 'INVENTORY': return (
        <Inventory 
          user={currentUser} 
          sharedMaterials={materials} 
          setSharedMaterials={setMaterials}
          sharedManufactured={manufacturedItems}
          setSharedManufactured={setManufacturedItems}
          sharedRequests={branchRequests}
          setSharedRequests={setBranchRequests}
          sharedMovements={movements}
          setSharedMovements={setMovements}
          sharedSupplyOrders={supplyOrders}
          setSharedSupplyOrders={setSupplyOrders}
          sharedSuppliers={suppliers}
          sharedBranches={branches}
        />
      );
      case 'SETTINGS': return (
        <SettingsView 
          user={currentUser}
          sharedBranches={branches} setSharedBranches={setBranches}
          sharedUsers={systemUsers} setSharedUsers={setSystemUsers}
          sharedSuppliers={suppliers} setSharedSuppliers={setSuppliers}
          sharedZones={zones} setSharedZones={setZones}
          auditGovernancePolicy={auditGovernancePolicy}
          onSaveAuditGovernancePolicy={async (policy) => {
            const saved = await updateAuditGovernancePolicy(policy);
            setAuditGovernancePolicy(saved);
            const branchScope = typeof currentUser.branchId === 'number' ? currentUser.branchId : undefined;
            const status = await fetchAuditGovernanceStatus(branchScope);
            setAuditGovernance(status);
          }}
        />
      );
      case 'EMPLOYEES': return <EmployeesView user={currentUser} sharedBranches={branches} sharedEmployees={employees} setSharedEmployees={setEmployees} />;
      case 'DASHBOARD': return <Dashboard sharedYawmia={yawmia} sharedOrders={orders} sharedBranches={branches} auditGovernance={auditGovernance} />;
      case 'CUSTOMERS': return <Customers sharedCustomers={customers} setSharedCustomers={setCustomers} />;
      case 'ACCOUNTING': return <Accounting user={currentUser} sharedYawmia={yawmia} setSharedYawmia={setYawmia} sharedAdvances={advances} setSharedAdvances={setAdvances} sharedShifts={shifts} setSharedShifts={setShifts} />;
      case 'BRANCHES': return (
        <BranchesView 
          user={currentUser} 
          onNavigate={setCurrentView} 
          sharedMovements={movements} 
          setSharedMovements={setMovements} 
          sharedMaterials={materials} 
          setSharedMaterials={setMaterials} 
          sharedManufactured={manufacturedItems}
          setSharedManufactured={setManufacturedItems}
          sharedRequests={branchRequests} 
          setSharedRequests={setBranchRequests} 
          sharedYawmia={yawmia} 
          setSharedYawmia={setYawmia} 
        />
      );
      case 'REPORTS': return <ReportsView user={currentUser} sharedAdvances={advances} sharedYawmia={yawmia} sharedOrders={orders} />;
      case 'RECIPES': return <RecipesView />;
      case 'DELIVERY_LOG': return <DeliveryLog sharedOrders={orders} setSharedOrders={setOrders} />;
      default: return <Dashboard sharedYawmia={yawmia} sharedOrders={orders} sharedBranches={branches} auditGovernance={auditGovernance} />;
    }
  };

  return (
    <div className="min-h-screen bg-[#F0F2F5] flex overflow-hidden font-['Cairo'] relative" onClick={() => setShowNotifications(false)}>
      <aside className={`bg-[#0F172A] text-gray-400 transition-all duration-300 flex flex-col ${isSidebarOpen ? 'w-[260px]' : 'w-20'}`}>
        <div className="p-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-blue-600 p-2 rounded-lg text-white shadow-lg shadow-blue-600/20">
              <Landmark size={24} />
            </div>
            {isSidebarOpen && (
              <div>
                <h1 className="text-white font-bold text-lg leading-tight">خالد Pro</h1>
                <p className="text-[10px] text-blue-400 font-medium">نظام الإدارة الموحد</p>
              </div>
            )}
          </div>
        </div>

        <nav className="flex-1 mt-6 px-3 space-y-2 overflow-y-auto custom-scrollbar">
          {navItems.filter(item => item.roles.includes(currentUser.role)).map((item) => (
            <button
              key={item.id}
              onClick={() => setCurrentView(item.id as ViewState)}
              className={`w-full flex items-center p-3.5 rounded-xl transition-all duration-200 group ${
                currentView === item.id 
                ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30' 
                : 'hover:bg-slate-800 hover:text-white'
              }`}
            >
              <span className={`flex-shrink-0 ${currentView === item.id ? 'text-white' : 'group-hover:text-blue-400'}`}>
                {item.icon}
              </span>
              {isSidebarOpen && (
                <span className="mr-3 text-sm font-semibold tracking-wide flex-1 text-right">
                  {item.label}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-800">
          <button
            onClick={() => {
              logout().finally(() => setCurrentUser(null));
            }}
            className="w-full flex items-center p-3 text-red-400 hover:bg-red-500/10 rounded-xl transition-colors"
          >
            <LogOut size={20} />
            {isSidebarOpen && <span className="mr-3 text-sm font-semibold">خروج</span>}
          </button>
        </div>
      </aside>

      <main className="flex-1 flex flex-col overflow-hidden relative">
        {auditGovernance?.blockShiftClose && (
          <div className="bg-rose-600 text-white text-xs font-black px-8 py-2 flex items-center justify-between">
            <span>
              Audit Governance Alert: Unreviewed events ({auditGovernance.unreviewedCount}/{auditGovernance.threshold}) or open high-severity reviews ({auditGovernance.openHighSeverityCount}) detected.
            </span>
            <span>Shift close is blocked until reviewed.</span>
          </div>
        )}
        <header className="bg-white/80 backdrop-blur-md h-20 flex items-center justify-between px-8 z-20 border-b border-gray-100">
          <div className="flex items-center gap-4">
            <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="p-2 text-gray-500 hover:bg-gray-100 rounded-lg">
              {isSidebarOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            <h2 className="text-xl font-black text-slate-800">
               {navItems.find(i => i.id === currentView)?.label}
            </h2>
          </div>

          <div className="flex items-center gap-6 relative">
             <div className="flex items-center gap-3 pl-4 border-l">
               <div 
                  className="relative cursor-pointer hover:scale-110 active:scale-95 transition-all p-2 bg-slate-50 rounded-xl"
                  onClick={(e) => { e.stopPropagation(); setShowNotifications(!showNotifications); }}
               >
                 <Bell size={20} className={lowStockCount > 0 ? 'text-amber-500 animate-bounce-short' : 'text-gray-400'} />
                 {lowStockCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-5 h-5 bg-rose-500 text-white text-[9px] font-black rounded-full border-2 border-white flex items-center justify-center animate-pulse">
                      {lowStockCount}
                    </span>
                 )}
               </div>
               <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-blue-500/20">
                 <User size={22} />
               </div>
             </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-8 custom-scrollbar relative">
          {renderView()}
        </div>
      </main>
    </div>
  );
};

export default App;
