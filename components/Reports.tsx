
import React, { useState, useMemo, useEffect } from 'react';
import { FileBarChart, TrendingUp, Wallet, ArrowUpRight, ArrowDownRight, Search, BarChart3, ChevronDown, Download, Landmark, X } from 'lucide-react';
import { AppUser, AdvanceRequest, Yawmia, Order, MovementLog } from '../types';
import { AuditReview, createAuditReview, fetchAuditReviews, fetchAuditTrail, fetchAuditVerify, fetchMovementAudit, fetchYawmiaAudit, resolveAuditReview } from '../api';

interface Props {
  user: AppUser;
  sharedAdvances: AdvanceRequest[];
  sharedYawmia: Yawmia[];
  sharedOrders: Order[];
}

const ALL_BRANCHES_NAMES = ['فرع العشرين', 'فرع الدقي', 'فرع البروست'];

const ReportsView: React.FC<Props> = ({ user, sharedAdvances, sharedYawmia, sharedOrders }) => {
  const isAdmin = user.role === 'admin';
  const [activeTab, setActiveTab] = useState<'SALES' | 'ADVANCES' | 'AUDIT'>('SALES');
  const [searchTerm, setSearchTerm] = useState('');
  const [auditDateFrom, setAuditDateFrom] = useState('');
  const [auditDateTo, setAuditDateTo] = useState('');
  const [auditBranchId, setAuditBranchId] = useState<number | undefined>(undefined);
  const [auditUser, setAuditUser] = useState('');
  const [auditItem, setAuditItem] = useState('');
  const [auditYawmia, setAuditYawmia] = useState<Yawmia[]>([]);
  const [auditMoves, setAuditMoves] = useState<MovementLog[]>([]);
  const [auditTrail, setAuditTrail] = useState<Array<{
    id: number;
    timestamp: string;
    prevHash: string;
    hash: string;
    actorUserId: number;
    actorUsername: string;
    action: string;
    resourceType: string;
    resourceId: number;
    data: unknown;
  }>>([]);
  const [auditChain, setAuditChain] = useState<{ valid: boolean; brokenAtId?: number }>({ valid: true });
  const [serverAuditChain, setServerAuditChain] = useState<{ valid: boolean; brokenAtId?: number; reason?: string; count?: number }>({ valid: true });
  const [auditReviews, setAuditReviews] = useState<AuditReview[]>([]);
  const [reviewNote, setReviewNote] = useState('');
  const [reviewSeverity, setReviewSeverity] = useState<'low' | 'medium' | 'high'>('medium');

  const sha256Hex = async (text: string): Promise<string> => {
    const bytes = new TextEncoder().encode(text);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
  };

  const verifyTrail = async (rows: Array<{
    id: number;
    timestamp: string;
    prevHash: string;
    hash: string;
    actorUserId: number;
    actorUsername: string;
    action: string;
    resourceType: string;
    resourceId: number;
    data: unknown;
  }>) => {
    const sorted = [...rows].sort((a, b) => a.id - b.id);
    let prevHash = 'GENESIS';
    for (const row of sorted) {
      if (row.prevHash !== prevHash) {
        return { valid: false, brokenAtId: row.id };
      }
      const payload = JSON.stringify({
        id: row.id,
        timestamp: row.timestamp,
        prevHash: row.prevHash,
        actorUserId: row.actorUserId,
        actorUsername: row.actorUsername,
        action: row.action,
        resourceType: row.resourceType,
        resourceId: row.resourceId,
        data: row.data,
      });
      const computed = await sha256Hex(payload);
      if (computed !== row.hash) {
        return { valid: false, brokenAtId: row.id };
      }
      prevHash = row.hash;
    }
    return { valid: true as const };
  };

  // تصفية السلف حسب الفرع للمستخدم غير المدير
  const filteredAdvances = useMemo(() => {
    return sharedAdvances.filter(a => {
      const matchesSearch = a.employeeName.includes(searchTerm);
      const matchesBranch = isAdmin || a.branchId === user.branchId;
      return matchesSearch && matchesBranch;
    });
  }, [sharedAdvances, searchTerm, isAdmin, user.branchId]);

  // تصفية المصاريف حسب الفرع
  const filteredExpenses = useMemo(() => {
    return sharedYawmia.filter(y => {
      const matchesType = y.type === 'مصروفات تشغيل' || y.type === 'سلف موظفين';
      const matchesBranch = isAdmin || y.branchId === user.branchId;
      return matchesType && matchesBranch;
    });
  }, [sharedYawmia, isAdmin, user.branchId]);

  const salesEntries = useMemo(() => {
    return sharedYawmia.filter(y => {
      const isSales = y.inout === 'in' && y.type === 'مبيعات';
      const matchesBranch = isAdmin || y.branchId === user.branchId;
      return isSales && matchesBranch;
    });
  }, [sharedYawmia, isAdmin, user.branchId]);

  const paidOrders = useMemo(() => {
    return sharedOrders.filter(o => {
      const isPaid = o.deliveryStatus === 'paid';
      if (isAdmin || user.branchId === 'all') return isPaid;
      return isPaid;
    });
  }, [sharedOrders, isAdmin, user.branchId]);

  useEffect(() => {
    if (activeTab !== 'AUDIT') return;
    fetchYawmiaAudit({
      branchId: auditBranchId,
      username: auditUser || undefined,
      dateFrom: auditDateFrom || undefined,
      dateTo: auditDateTo || undefined,
    }).then(setAuditYawmia).catch(() => setAuditYawmia([]));
    fetchMovementAudit({
      branchId: auditBranchId,
      item: auditItem || undefined,
      dateFrom: auditDateFrom || undefined,
      dateTo: auditDateTo || undefined,
    }).then(setAuditMoves).catch(() => setAuditMoves([]));
    fetchAuditTrail({
      actor: auditUser || undefined,
      dateFrom: auditDateFrom || undefined,
      dateTo: auditDateTo || undefined,
    }).then(async (items) => {
      setAuditTrail(items);
      setAuditChain(await verifyTrail(items));
    }).catch(() => {
      setAuditTrail([]);
      setAuditChain({ valid: false });
    });
    fetchAuditVerify().then(setServerAuditChain).catch(() => setServerAuditChain({ valid: false }));
    fetchAuditReviews().then(setAuditReviews).catch(() => setAuditReviews([]));
  }, [activeTab, auditBranchId, auditDateFrom, auditDateTo, auditUser, auditItem]);

  const auditInsights = useMemo(() => {
    const byActor = new Map<string, number>();
    const byAction = new Map<string, number>();
    let offHoursCount = 0;
    for (const row of auditTrail) {
      byActor.set(row.actorUsername, (byActor.get(row.actorUsername) || 0) + 1);
      byAction.set(row.action, (byAction.get(row.action) || 0) + 1);
      const hour = new Date(row.timestamp).getHours();
      if (hour < 6 || hour >= 23) offHoursCount += 1;
    }
    const topActor = [...byActor.entries()].sort((a, b) => b[1] - a[1])[0];
    const topAction = [...byAction.entries()].sort((a, b) => b[1] - a[1])[0];
    const lastReviewedId = auditReviews.length > 0 ? Math.max(...auditReviews.map(r => r.reviewedThroughId)) : 0;
    const unreviewed = auditTrail.filter(r => r.id > lastReviewedId).length;
    return {
      topActor: topActor ? `${topActor[0]} (${topActor[1]})` : 'N/A',
      topAction: topAction ? `${topAction[0]} (${topAction[1]})` : 'N/A',
      offHoursCount,
      unreviewed,
      lastReviewedId,
    };
  }, [auditTrail, auditReviews]);

  const handleCreateReview = async () => {
    const latest = [...auditTrail].sort((a, b) => b.id - a.id)[0];
    if (!latest) return;
    if (!reviewNote.trim()) return;
    try {
      const item = await createAuditReview({
        note: reviewNote.trim(),
        severity: reviewSeverity,
        reviewedThroughId: latest.id,
        trailHash: latest.hash,
        branchId: auditBranchId,
      });
      setAuditReviews(prev => [item, ...prev]);
      setReviewNote('');
      setReviewSeverity('medium');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to submit review');
    }
  };

  const handleResolveReview = async (id: number) => {
    try {
      const updated = await resolveAuditReview(id);
      setAuditReviews(prev => prev.map(r => r.id === id ? updated : r));
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to resolve review');
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100">
        <div>
          <h2 className="text-3xl font-black text-slate-800 tracking-tight">تقارير {isAdmin ? 'المؤسسة' : 'الفرع'}</h2>
          <p className="text-slate-400 text-sm font-medium mt-1">تحليل المصاريف، السلف، وحركة النقدية</p>
        </div>
        <button className="bg-emerald-600 text-white px-8 py-3 rounded-2xl font-black text-xs shadow-lg flex items-center gap-2">
           <Download size={18} /> تصدير التقرير PDF
        </button>
      </div>

      <div className="flex gap-4 bg-white p-1.5 rounded-[2rem] w-fit shadow-sm border border-slate-100 mx-auto">
        <button onClick={() => setActiveTab('SALES')} className={`px-10 py-4 rounded-[1.8rem] font-black text-sm transition-all ${activeTab === 'SALES' ? 'bg-slate-900 text-white' : 'text-slate-400'}`}>ملخص المبيعات</button>
        <button onClick={() => setActiveTab('ADVANCES')} className={`px-10 py-4 rounded-[1.8rem] font-black text-sm transition-all ${activeTab === 'ADVANCES' ? 'bg-slate-900 text-white' : 'text-slate-400'}`}>السلف والمصاريف</button>
        <button onClick={() => setActiveTab('AUDIT')} className={`px-10 py-4 rounded-[1.8rem] font-black text-sm transition-all ${activeTab === 'AUDIT' ? 'bg-slate-900 text-white' : 'text-slate-400'}`}>سجل المراجعة</button>
      </div>

      {activeTab === 'AUDIT' ? (
        <div className="space-y-6">
          <div className={`p-5 rounded-[1.5rem] border ${auditChain.valid ? 'bg-emerald-50 border-emerald-100' : 'bg-rose-50 border-rose-100'}`}>
            <div className="flex items-center justify-between gap-3">
              <p className={`font-black ${auditChain.valid ? 'text-emerald-700' : 'text-rose-700'}`}>
                {auditChain.valid ? 'Audit Integrity: VERIFIED' : `Audit Integrity: FAILED${auditChain.brokenAtId ? ` at record #${auditChain.brokenAtId}` : ''}`}
              </p>
              <p className="text-xs font-black text-slate-500">Records: {auditTrail.length}</p>
            </div>
          </div>
          <div className={`p-5 rounded-[1.5rem] border ${serverAuditChain.valid ? 'bg-emerald-50 border-emerald-100' : 'bg-rose-50 border-rose-100'}`}>
            <div className="flex items-center justify-between gap-3">
              <p className={`font-black ${serverAuditChain.valid ? 'text-emerald-700' : 'text-rose-700'}`}>
                {serverAuditChain.valid
                  ? 'Server Integrity: VERIFIED'
                  : `Server Integrity: FAILED${serverAuditChain.brokenAtId ? ` at record #${serverAuditChain.brokenAtId}` : ''}${serverAuditChain.reason ? ` (${serverAuditChain.reason})` : ''}`}
              </p>
              <p className="text-xs font-black text-slate-500">Server Count: {serverAuditChain.count ?? 0}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-100 rounded-2xl p-4">
              <p className="text-[10px] font-black text-slate-400 uppercase">Top Actor</p>
              <p className="font-black text-slate-800 text-sm mt-1">{auditInsights.topActor}</p>
            </div>
            <div className="bg-white border border-slate-100 rounded-2xl p-4">
              <p className="text-[10px] font-black text-slate-400 uppercase">Top Action</p>
              <p className="font-black text-slate-800 text-sm mt-1">{auditInsights.topAction}</p>
            </div>
            <div className="bg-white border border-slate-100 rounded-2xl p-4">
              <p className="text-[10px] font-black text-slate-400 uppercase">Off-Hours Events</p>
              <p className={`font-black text-sm mt-1 ${auditInsights.offHoursCount > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>{auditInsights.offHoursCount}</p>
            </div>
            <div className="bg-white border border-slate-100 rounded-2xl p-4">
              <p className="text-[10px] font-black text-slate-400 uppercase">Unreviewed Events</p>
              <p className={`font-black text-sm mt-1 ${auditInsights.unreviewed > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>{auditInsights.unreviewed}</p>
            </div>
          </div>

          <div className="bg-white p-6 rounded-[2rem] border border-slate-100 grid grid-cols-1 md:grid-cols-5 gap-3">
            <input type="date" value={auditDateFrom} onChange={e => setAuditDateFrom(e.target.value)} className="bg-slate-50 rounded-xl px-3 py-2 text-sm font-black" />
            <input type="date" value={auditDateTo} onChange={e => setAuditDateTo(e.target.value)} className="bg-slate-50 rounded-xl px-3 py-2 text-sm font-black" />
            <input type="number" placeholder="Branch ID" value={auditBranchId ?? ''} onChange={e => setAuditBranchId(e.target.value ? Number(e.target.value) : undefined)} className="bg-slate-50 rounded-xl px-3 py-2 text-sm font-black" />
            <input type="text" placeholder="Username filter" value={auditUser} onChange={e => setAuditUser(e.target.value)} className="bg-slate-50 rounded-xl px-3 py-2 text-sm font-black" />
            <input type="text" placeholder="Item filter" value={auditItem} onChange={e => setAuditItem(e.target.value)} className="bg-slate-50 rounded-xl px-3 py-2 text-sm font-black" />
          </div>

          <div className="bg-white p-6 rounded-[2rem] border border-slate-100 space-y-4">
            <p className="font-black text-slate-800">Audit Review Note (Governance)</p>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
              <select value={reviewSeverity} onChange={e => setReviewSeverity(e.target.value as 'low' | 'medium' | 'high')} className="bg-slate-50 rounded-xl px-3 py-2 text-sm font-black">
                <option value="low">low</option>
                <option value="medium">medium</option>
                <option value="high">high</option>
              </select>
              <input className="md:col-span-3 bg-slate-50 rounded-xl px-3 py-2 text-sm font-black" placeholder="Write your review decision or anomaly note..." value={reviewNote} onChange={e => setReviewNote(e.target.value)} />
              <button onClick={handleCreateReview} className="bg-blue-600 text-white rounded-xl px-3 py-2 text-sm font-black">Submit Review</button>
            </div>
            <div className="max-h-52 overflow-auto border border-slate-100 rounded-xl">
              <table className="w-full text-right">
                <thead><tr className="text-[10px] text-slate-400 bg-slate-50"><th className="px-3 py-2">Severity</th><th className="px-3 py-2">Note</th><th className="px-3 py-2">Reviewed Through</th><th className="px-3 py-2">Reviewer</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {auditReviews.map(r => (
                    <tr key={r.id}>
                      <td className="px-3 py-2 text-xs font-black">
                        {r.severity} {r.resolved ? '(resolved)' : ''}
                      </td>
                      <td className="px-3 py-2 text-xs">{r.note}</td>
                      <td className="px-3 py-2 text-xs font-black">#{r.reviewedThroughId}</td>
                      <td className="px-3 py-2 text-xs">
                        {r.reviewerUsername}
                        {r.severity === 'high' && !r.resolved && (
                          <button onClick={() => handleResolveReview(r.id)} className="ml-2 text-[10px] font-black text-blue-600 hover:underline">Resolve</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-[2rem] border border-slate-100 overflow-hidden">
              <div className="p-4 border-b font-black text-slate-700">Yawmia Audit ({auditYawmia.length})</div>
              <div className="max-h-[420px] overflow-auto">
                <table className="w-full text-right">
                  <thead><tr className="text-[10px] text-slate-400"><th className="px-4 py-3">Text</th><th className="px-4 py-3">Value</th><th className="px-4 py-3">Date</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {auditYawmia.map(row => (
                      <tr key={row.ID}><td className="px-4 py-3 text-xs font-black">{row.text}</td><td className="px-4 py-3 text-xs font-black">{row.value}</td><td className="px-4 py-3 text-xs">{row.yawmia_date}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white rounded-[2rem] border border-slate-100 overflow-hidden">
              <div className="p-4 border-b font-black text-slate-700">Movement Audit ({auditMoves.length})</div>
              <div className="max-h-[420px] overflow-auto">
                <table className="w-full text-right">
                  <thead><tr className="text-[10px] text-slate-400"><th className="px-4 py-3">Type</th><th className="px-4 py-3">Item</th><th className="px-4 py-3">Qty</th><th className="px-4 py-3">Date</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {auditMoves.map((row) => (
                      <tr key={row.id}><td className="px-4 py-3 text-xs font-black">{row.type}</td><td className="px-4 py-3 text-xs">{row.itemName}</td><td className="px-4 py-3 text-xs font-black">{row.qty}</td><td className="px-4 py-3 text-xs">{row.date}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      ) : activeTab === 'ADVANCES' ? (
        <div className="space-y-6">
           <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100">
                 <p className="text-[10px] font-black text-slate-400 uppercase mb-1">إجمالي المصاريف</p>
                 <h4 className="text-3xl font-black text-rose-600">
                    {filteredExpenses.filter(e => e.type === 'مصروفات تشغيل').reduce((a,b)=>a+b.value, 0).toLocaleString()} ج.م
                 </h4>
              </div>
              <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100">
                 <p className="text-[10px] font-black text-slate-400 uppercase mb-1">إجمالي السلف</p>
                 <h4 className="text-3xl font-black text-blue-600">
                    {filteredAdvances.reduce((a,b)=>a+b.amount, 0).toLocaleString()} ج.م
                 </h4>
              </div>
           </div>

           <div className="bg-white rounded-[2.5rem] border border-slate-100 overflow-hidden shadow-sm">
              <div className="p-8 border-b bg-slate-50/50 flex justify-between items-center">
                 <h4 className="font-black text-slate-800">تفاصيل السلف المسحوبة</h4>
                 <input 
                    type="text" placeholder="بحث باسم الموظف..." 
                    className="px-4 py-2 bg-white border rounded-xl text-xs font-black outline-none"
                    value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
                 />
              </div>
              <div className="overflow-x-auto">
                 <table className="w-full text-right">
                    <thead>
                       <tr className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase border-b">
                          <th className="px-10 py-6">الموظف</th>
                          <th className="px-10 py-6 text-center">الفرع</th>
                          <th className="px-10 py-6 text-center">المبلغ</th>
                          <th className="px-10 py-6 text-center">التاريخ</th>
                       </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                       {filteredAdvances.map(a => (
                         <tr key={a.id} className="hover:bg-slate-50">
                            <td className="px-10 py-6 font-black text-slate-800">{a.employeeName}</td>
                            <td className="px-10 py-6 text-center font-bold text-slate-400">{ALL_BRANCHES_NAMES[a.branchId-1]}</td>
                            <td className="px-10 py-6 text-center font-black text-rose-600">{a.amount} ج.م</td>
                            <td className="px-10 py-6 text-center font-bold text-slate-500 text-xs">{a.date}</td>
                         </tr>
                       ))}
                    </tbody>
                 </table>
              </div>
           </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100">
              <p className="text-[10px] font-black text-slate-400 uppercase mb-1">إجمالي المبيعات</p>
              <h4 className="text-3xl font-black text-emerald-600">
                {salesEntries.reduce((a, b) => a + b.value, 0).toLocaleString()} ج.م
              </h4>
            </div>
            <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100">
              <p className="text-[10px] font-black text-slate-400 uppercase mb-1">عدد الفواتير المدفوعة</p>
              <h4 className="text-3xl font-black text-blue-600">{paidOrders.length}</h4>
            </div>
            <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100">
              <p className="text-[10px] font-black text-slate-400 uppercase mb-1">متوسط الفاتورة</p>
              <h4 className="text-3xl font-black text-slate-800">
                {paidOrders.length ? (paidOrders.reduce((a, b) => a + b.total, 0) / paidOrders.length).toFixed(2) : '0.00'} ج.م
              </h4>
            </div>
          </div>

          <div className="bg-white rounded-[2.5rem] border border-slate-100 overflow-hidden shadow-sm">
            <div className="p-8 border-b bg-slate-50/50">
              <h4 className="font-black text-slate-800">حركات مبيعات اليومية</h4>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-right">
                <thead>
                  <tr className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase border-b">
                    <th className="px-10 py-6">البيان</th>
                    <th className="px-10 py-6 text-center">الفرع</th>
                    <th className="px-10 py-6 text-center">القيمة</th>
                    <th className="px-10 py-6 text-center">التاريخ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {salesEntries.map(s => (
                    <tr key={s.ID} className="hover:bg-slate-50">
                      <td className="px-10 py-6 font-black text-slate-800">{s.text}</td>
                      <td className="px-10 py-6 text-center font-bold text-slate-400">{ALL_BRANCHES_NAMES[s.branchId - 1] || `فرع ${s.branchId}`}</td>
                      <td className="px-10 py-6 text-center font-black text-emerald-600">{s.value.toLocaleString()} ج.م</td>
                      <td className="px-10 py-6 text-center font-bold text-slate-500 text-xs">{s.yawmia_date}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ReportsView;
