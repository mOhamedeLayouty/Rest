import React, { useMemo } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { Wallet, Target, ShoppingBag, Flame, ShieldCheck, ShieldAlert } from 'lucide-react';
import { Branch, Order, Yawmia } from '../types';

interface GovernanceStatus {
  threshold: number;
  branchId?: number;
  lastReviewedId: number;
  unreviewedCount: number;
  openHighSeverityCount: number;
  openBlockingSeverityCount: number;
  blockSeverityAtOrAbove: 'none' | 'low' | 'medium' | 'high';
  blockShiftClose: boolean;
}

interface Props {
  sharedYawmia: Yawmia[];
  sharedOrders: Order[];
  sharedBranches: Branch[];
  auditGovernance?: GovernanceStatus | null;
}

const Dashboard: React.FC<Props> = ({ sharedYawmia, sharedOrders, sharedBranches, auditGovernance }) => {
  const metrics = useMemo(() => {
    const sales = sharedYawmia.filter(e => e.inout === 'in').reduce((sum, e) => sum + e.value, 0);
    const expenses = sharedYawmia.filter(e => e.inout === 'out').reduce((sum, e) => sum + e.value, 0);
    const net = sales - expenses;

    const paidOrders = sharedOrders.filter(o => o.deliveryStatus === 'paid');
    const aov = paidOrders.length ? paidOrders.reduce((sum, o) => sum + o.total, 0) / paidOrders.length : 0;
    const deliveryCount = paidOrders.filter(o => o.orderType === 'delivery').length;

    const branchData = sharedBranches.map(branch => {
      const branchSales = sharedYawmia
        .filter(y => y.branchId === branch.id && y.inout === 'in')
        .reduce((sum, y) => sum + y.value, 0);
      return { name: branch.name, sales: branchSales };
    });

    const daily = new Map<string, { day: string; sales: number; expenses: number; net: number }>();
    sharedYawmia.forEach((entry) => {
      const day = new Date(entry.yawmia_date).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit' });
      if (!daily.has(day)) daily.set(day, { day, sales: 0, expenses: 0, net: 0 });
      const row = daily.get(day)!;
      if (entry.inout === 'in') row.sales += entry.value;
      else row.expenses += entry.value;
      row.net = row.sales - row.expenses;
    });

    const cashFlow = Array.from(daily.values()).slice(-7);
    return { sales, expenses, net, aov, deliveryCount, branchData, cashFlow };
  }, [sharedYawmia, sharedOrders, sharedBranches]);

  const statClass = 'bg-white p-8 rounded-[2.5rem] shadow-sm border border-gray-100';
  const scopedBranchName = auditGovernance?.branchId
    ? sharedBranches.find((b) => b.id === auditGovernance.branchId)?.name || `Branch ${auditGovernance.branchId}`
    : 'All Branches';

  return (
    <div className="space-y-8 animate-in fade-in duration-700">
      {auditGovernance && (
        <div className={`p-6 rounded-[2rem] border flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 ${
          auditGovernance.blockShiftClose ? 'bg-rose-50 border-rose-200' : 'bg-emerald-50 border-emerald-200'
        }`}>
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-xl ${auditGovernance.blockShiftClose ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}`}>
              {auditGovernance.blockShiftClose ? <ShieldAlert size={20} /> : <ShieldCheck size={20} />}
            </div>
            <div>
              <p className={`font-black text-sm ${auditGovernance.blockShiftClose ? 'text-rose-700' : 'text-emerald-700'}`}>
                Governance Status: {auditGovernance.blockShiftClose ? 'Blocked' : 'Compliant'}
              </p>
              <p className="text-xs font-bold text-slate-500">Scope: {scopedBranchName}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-black">
            <span className="px-3 py-1 rounded-xl bg-white border border-slate-200 text-slate-600">
              Unreviewed: {auditGovernance.unreviewedCount}/{auditGovernance.threshold}
            </span>
            <span className="px-3 py-1 rounded-xl bg-white border border-slate-200 text-slate-600">
              Blocking Open Reviews: {auditGovernance.openBlockingSeverityCount}
            </span>
            <span className="px-3 py-1 rounded-xl bg-white border border-slate-200 text-slate-600">
              Blocking Rule: {auditGovernance.blockSeverityAtOrAbove.toUpperCase()}
            </span>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className={statClass}>
          <p className="text-[10px] font-black text-slate-400 uppercase">Net Profit</p>
          <h3 className="text-3xl font-black text-slate-800 mt-2">{metrics.net.toLocaleString()} ج.م</h3>
          <div className="mt-4 text-blue-600"><Wallet size={22} /></div>
        </div>
        <div className={statClass}>
          <p className="text-[10px] font-black text-slate-400 uppercase">AOV</p>
          <h3 className="text-3xl font-black text-slate-800 mt-2">{metrics.aov.toFixed(2)} ج.م</h3>
          <div className="mt-4 text-emerald-600"><Target size={22} /></div>
        </div>
        <div className={statClass}>
          <p className="text-[10px] font-black text-slate-400 uppercase">Delivery Orders</p>
          <h3 className="text-3xl font-black text-slate-800 mt-2">{metrics.deliveryCount}</h3>
          <div className="mt-4 text-amber-600"><ShoppingBag size={22} /></div>
        </div>
        <div className={statClass}>
          <p className="text-[10px] font-black text-slate-400 uppercase">Waste Ratio</p>
          <h3 className="text-3xl font-black text-slate-800 mt-2">
            {metrics.sales > 0 ? ((metrics.expenses / metrics.sales) * 100).toFixed(2) : '0.00'}%
          </h3>
          <div className="mt-4 text-rose-600"><Flame size={22} /></div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white p-8 rounded-[3rem] shadow-sm border border-gray-100">
          <h3 className="text-xl font-black text-slate-800 mb-6">Cash Flow (Last 7 Entries)</h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.cashFlow}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis dataKey="day" axisLine={false} tickLine={false} />
                <YAxis axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="sales" fill="#3B82F6" radius={[8, 8, 0, 0]} />
                <Bar dataKey="expenses" fill="#F43F5E" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-8 rounded-[3rem] shadow-sm border border-gray-100">
          <h3 className="text-xl font-black text-slate-800 mb-6">Branch Performance</h3>
          <div className="space-y-4">
            {metrics.branchData.map((branch) => (
              <div key={branch.name} className="p-5 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                <span className="font-black text-slate-800">{branch.name}</span>
                <span className="font-black text-blue-600">{branch.sales.toLocaleString()} ج.م</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
