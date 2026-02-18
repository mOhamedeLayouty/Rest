
export interface Branch {
  id: number;
  name: string;
  address: string;
  phone: string;
  isActive: boolean;
  status: 'نشط' | 'مغلق';
}

export interface RawMaterial {
  id: number;
  name: string;
  unit: 'كيلو' | 'جرام' | 'لتر' | 'قطعة';
  currentQty: number;
  minQty: number;
  costPerUnit: number;
  scope: 'MAIN_ONLY' | 'ALL_BRANCHES';
}

export interface ManufacturedItem {
  id: number;
  name: string;
  unit: string;
  currentQty: number; // الرصيد الحالي في المخزن الرئيسي
  minQty: number;     // الحد الأدنى للتنبيه في المخزن الرئيسي
  recipe: {
    materialId: number;
    materialName: string;
    qtyPerUnit: number;
  }[];
}

export interface RecipeItem {
  materialId: number;
  quantity: number;
  minQtyOverride?: number;
}

export interface Product {
  id: number;
  barcode: string;
  name: string;
  buy_price: number;
  saleprice: number;
  quantity: number;
  category?: string;
  recipe?: RecipeItem[];
}

export interface Employee {
  id: number;
  name: string;
  role: string;
  branchId: number;
  baseSalary: number;
  advances: number;
  workDays: number;
  isActive: boolean;
}

export interface AppUser {
  id: number;
  username: string;
  role: 'admin' | 'manager' | 'cashier';
  branchId: number | 'all';
  fullName: string;
  pin?: string;
  permissions?: UserPermissions;
}

export interface UserPermissions {
  canOpenCloseShift: boolean;
  canFinalizeOrder: boolean;
  canCreateExpense: boolean;
  canCreateAdvance: boolean;
  canApproveBranchRequest: boolean;
  canConfirmBranchReceipt: boolean;
  canManageUsers: boolean;
  canManageInventory: boolean;
  canViewReports: boolean;
}

export interface Shift {
  id: number;
  userId: number;
  userName: string;
  startTime: string;
  endTime?: string;
  initialCash: number;
  actualCashInDrawer?: number;
  totalSales: number;
  totalExpenses: number;
  status: 'open' | 'closed' | 'verified';
  notes?: string;
  branchId: number;
}

export interface AdvanceRequest {
  id: number;
  employeeId: number;
  employeeName: string;
  amount: number;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  date: string;
  branchId: number;
}

export interface OrderHistoryItem {
  id: number;
  date: string;
  total: number;
  itemsSummary: string;
}

export interface Customer {
  cust_id: number;
  cust_name: string;
  phones: string[];
  addresses: string[];
  zoneName?: string;
  zoneCost?: number;
  totalSpent: number;
  orderCount: number;
  lastVisit: string;
  lastOrderSummary?: string;
  notes?: string[];
  orderHistory?: OrderHistoryItem[];
}

export interface Order {
  id: number;
  customer?: Customer;
  selectedPhone?: string;
  selectedAddress?: string;
  items: InvoiceDetail[];
  total: number;
  paymentMethod: 'cash' | 'transfer';
  orderType: 'takeaway' | 'delivery' | 'dinein';
  deliveryStatus?: 'preparing' | 'on_way' | 'delivered' | 'paid';
  driverName?: string;
  timestamp: string;
}

export interface InvoiceDetail {
  id: number;
  inv_no: number;
  barcode: string;
  name: string;
  selling_price: number;
  quantity: number;
  specs: unknown[];
}

export interface Supplier {
  ID: number;
  name: string;
  tel: string;
  address: string;
  prev: string;
}

export interface SupplyOrder {
  id: number;
  materialId: number;
  materialName: string;
  supplierId: number;
  supplierName: string;
  qty: number;
  status: 'pending' | 'received' | 'cancelled';
  orderDate: string;
}

export interface Table {
  id: number;
  number: string;
  capacity: number;
  status: 'available' | 'occupied';
}

export interface Yawmia {
  ID: number;
  yawmia_date: string;
  username: string;
  inout: 'in' | 'out';
  text: string;
  value: number;
  type: string;
  branchId: number;
  status?: 'pending' | 'verified';
}

export interface MovementLog {
  id: number;
  type: string;
  branchId: number;
  itemName: string;
  qty: number;
  value: number;
  date: string;
  toBranchId?: number;
}

export interface BranchRequest {
  id: number;
  branchName: string;
  branchId: number;
  materialName: string;
  qty: number;
  unit: string;
  timestamp: string;
  status: 'pending' | 'approved' | 'received';
}

export interface DeliveryZone {
  id: number;
  name: string;
  cost: number;
}

export type ViewState = 'DASHBOARD' | 'POS' | 'INVENTORY' | 'CUSTOMERS' | 'ACCOUNTING' | 'REPORTS' | 'BRANCHES' | 'SETTINGS' | 'RECIPES' | 'EMPLOYEES' | 'DELIVERY_LOG';
