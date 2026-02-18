import React, { useEffect, useMemo, useState } from 'react';
import { Building2, Edit3, Navigation, Plus, Settings as SettingsIcon, ShieldCheck, Trash2, Truck, UserCircle, UserPlus, Users, X, ToggleLeft, ToggleRight } from 'lucide-react';
import { AuditGovernancePolicy } from '../api';
import { createUser } from '../api';
import { AppUser, Branch, DeliveryZone, Supplier } from '../types';

interface Props {
  user: AppUser;
  sharedBranches: Branch[];
  setSharedBranches: React.Dispatch<React.SetStateAction<Branch[]>>;
  sharedUsers: AppUser[];
  setSharedUsers: React.Dispatch<React.SetStateAction<AppUser[]>>;
  sharedSuppliers: Supplier[];
  setSharedSuppliers: React.Dispatch<React.SetStateAction<Supplier[]>>;
  sharedZones: DeliveryZone[];
  setSharedZones: React.Dispatch<React.SetStateAction<DeliveryZone[]>>;
  auditGovernancePolicy: AuditGovernancePolicy | null;
  onSaveAuditGovernancePolicy: (policy: AuditGovernancePolicy) => Promise<void>;
}

const ROLE_OPTIONS: Array<AppUser['role']> = ['admin', 'manager', 'cashier'];
const SEVERITY_OPTIONS: Array<AuditGovernancePolicy['blockSeverityAtOrAbove']> = ['none', 'low', 'medium', 'high'];

const SettingsView: React.FC<Props> = ({
  user,
  sharedBranches, setSharedBranches,
  sharedUsers, setSharedUsers,
  sharedSuppliers, setSharedSuppliers,
  sharedZones, setSharedZones,
  auditGovernancePolicy,
  onSaveAuditGovernancePolicy,
}) => {
  const [modalOpen, setModalOpen] = useState<'branch' | 'user' | 'supplier' | 'zone' | null>(null);
  const [editingZoneId, setEditingZoneId] = useState<number | null>(null);

  const [newBranch, setNewBranch] = useState<Partial<Branch>>({ name: '', address: '', phone: '', isActive: true });
  const [newUser, setNewUser] = useState<Partial<AppUser>>({ username: '', fullName: '', role: 'cashier', branchId: 1, pin: '' });
  const [newSupplier, setNewSupplier] = useState<Partial<Supplier>>({ name: '', tel: '', address: '' });
  const [newZone, setNewZone] = useState<Partial<DeliveryZone>>({ name: '', cost: 0 });

  const [editablePolicy, setEditablePolicy] = useState<AuditGovernancePolicy | null>(null);
  const [policyMessage, setPolicyMessage] = useState<string | null>(null);
  const [isSavingPolicy, setIsSavingPolicy] = useState(false);

  const canManageUsers = !(user.permissions && !user.permissions.canManageUsers);

  useEffect(() => {
    setEditablePolicy(auditGovernancePolicy);
  }, [auditGovernancePolicy]);

  const policyChanged = useMemo(() => {
    if (!editablePolicy || !auditGovernancePolicy) return false;
    return JSON.stringify(editablePolicy) !== JSON.stringify(auditGovernancePolicy);
  }, [editablePolicy, auditGovernancePolicy]);

  const updateBranchField = (id: number, field: keyof Branch, value: unknown) => {
    setSharedBranches((prev) => prev.map((b) => {
      if (b.id !== id) return b;
      const next = { ...b, [field]: value };
      if (field === 'isActive') {
        next.status = value ? 'نشط' : 'مغلق';
      }
      return next;
    }));
  };

  const saveBranch = () => {
    if (!newBranch.name) return;
    setSharedBranches((prev) => [...prev, { ...newBranch, id: Date.now(), status: 'نشط' } as Branch]);
    setModalOpen(null);
    setNewBranch({ name: '', address: '', phone: '', isActive: true });
  };

  const saveUser = async () => {
    if (!canManageUsers) return;
    if (!newUser.username || !newUser.fullName || !newUser.pin || !newUser.role) return;
    try {
      const id = await createUser({
        username: newUser.username,
        fullName: newUser.fullName,
        role: newUser.role,
        branchId: (newUser.branchId || 1) as number | 'all',
        pin: newUser.pin,
      });
      setSharedUsers((prev) => [...prev, {
        id,
        username: newUser.username as string,
        fullName: newUser.fullName as string,
        role: newUser.role as AppUser['role'],
        branchId: (newUser.branchId || 1) as number | 'all',
      }]);
      setModalOpen(null);
      setNewUser({ username: '', fullName: '', role: 'cashier', branchId: 1, pin: '' });
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to create user');
    }
  };

  const saveSupplier = () => {
    if (!newSupplier.name) return;
    setSharedSuppliers((prev) => [...prev, { ...newSupplier, ID: Date.now(), prev: 'نشط' } as Supplier]);
    setModalOpen(null);
    setNewSupplier({ name: '', tel: '', address: '' });
  };

  const saveZone = () => {
    if (!newZone.name || !newZone.cost) return;
    if (editingZoneId) {
      setSharedZones((prev) => prev.map((z) => z.id === editingZoneId ? { ...z, name: newZone.name as string, cost: newZone.cost as number } : z));
    } else {
      setSharedZones((prev) => [...prev, { ...newZone, id: Date.now() } as DeliveryZone]);
    }
    setModalOpen(null);
    setEditingZoneId(null);
    setNewZone({ name: '', cost: 0 });
  };

  const handleOpenEditZone = (zone: DeliveryZone) => {
    setEditingZoneId(zone.id);
    setNewZone({ name: zone.name, cost: zone.cost });
    setModalOpen('zone');
  };

  const deleteZone = (id: number) => setSharedZones((prev) => prev.filter((z) => z.id !== id));
  const deleteUser = (id: number) => setSharedUsers((prev) => prev.filter((u) => u.id !== id));
  const deleteSupplier = (id: number) => setSharedSuppliers((prev) => prev.filter((s) => s.ID !== id));

  const setBranchThreshold = (branchId: number, value: number) => {
    if (!editablePolicy) return;
    const nextValue = Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
    setEditablePolicy({
      ...editablePolicy,
      branchThresholds: {
        ...editablePolicy.branchThresholds,
        [String(branchId)]: nextValue,
      },
    });
  };

  const toggleResolverRole = (role: AppUser['role']) => {
    if (!editablePolicy) return;
    const current = new Set<AppUser['role']>(editablePolicy.highSeverityResolveRoles);
    if (current.has(role)) current.delete(role);
    else current.add(role);
    const resolvedRoles = Array.from(current);
    setEditablePolicy({
      ...editablePolicy,
      highSeverityResolveRoles: resolvedRoles.length > 0 ? resolvedRoles : ['admin'],
    });
  };

  const saveGovernancePolicy = async () => {
    if (!editablePolicy || !canManageUsers) return;
    setIsSavingPolicy(true);
    setPolicyMessage(null);
    try {
      await onSaveAuditGovernancePolicy(editablePolicy);
      setPolicyMessage('Audit governance policy saved.');
    } catch (err) {
      setPolicyMessage(err instanceof Error ? err.message : 'Failed to save policy');
    } finally {
      setIsSavingPolicy(false);
    }
  };

  return (
    <div className="space-y-10 animate-in fade-in duration-700 pb-20">
      <div className="flex items-center gap-4 bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100">
        <div className="bg-[#0F172A] p-4 rounded-2xl text-blue-500 shadow-xl">
          <SettingsIcon size={28} />
        </div>
        <div>
          <h2 className="text-3xl font-black text-slate-800 tracking-tight">System Settings</h2>
          <p className="text-slate-400 text-base font-medium">Branches, users, suppliers, delivery zones, and audit governance policy.</p>
        </div>
      </div>

      <section className="bg-white rounded-[3rem] shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-8 border-b bg-slate-50/50 flex justify-between items-center gap-3">
          <div>
            <h3 className="text-xl font-black text-slate-800 flex items-center gap-3">
              <ShieldCheck className="text-emerald-600" size={24} /> Audit Governance Policy
            </h3>
            <p className="text-xs text-slate-500 mt-1 font-bold">Configure unreviewed thresholds per branch, blocking severity rule, and high-severity resolver roles.</p>
          </div>
          <button
            onClick={saveGovernancePolicy}
            disabled={!editablePolicy || !policyChanged || !canManageUsers || isSavingPolicy}
            className="bg-emerald-600 disabled:bg-slate-300 disabled:cursor-not-allowed text-white px-6 py-2 rounded-xl font-black text-xs"
          >
            {isSavingPolicy ? 'Saving...' : 'Save Policy'}
          </button>
        </div>
        <div className="p-8 space-y-8">
          {!editablePolicy && <p className="text-sm font-black text-slate-500">Loading policy...</p>}
          {editablePolicy && (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Default Unreviewed Threshold</label>
                  <input
                    type="number"
                    min={0}
                    value={editablePolicy.defaultUnreviewedThreshold}
                    onChange={(e) => setEditablePolicy({
                      ...editablePolicy,
                      defaultUnreviewedThreshold: Math.max(0, Number(e.target.value || 0)),
                    })}
                    className="w-full bg-slate-50 rounded-xl px-4 py-3 text-sm font-black text-slate-700"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Block Shift Close For Open Reviews At Or Above</label>
                  <select
                    value={editablePolicy.blockSeverityAtOrAbove}
                    onChange={(e) => setEditablePolicy({
                      ...editablePolicy,
                      blockSeverityAtOrAbove: e.target.value as AuditGovernancePolicy['blockSeverityAtOrAbove'],
                    })}
                    className="w-full bg-slate-50 rounded-xl px-4 py-3 text-sm font-black text-slate-700"
                  >
                    {SEVERITY_OPTIONS.map((severity) => (
                      <option key={severity} value={severity}>{severity.toUpperCase()}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="text-sm font-black text-slate-700">Per-Branch Unreviewed Threshold</h4>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {sharedBranches.map((branch) => (
                    <div key={branch.id} className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="font-black text-slate-800 text-sm">{branch.name}</p>
                          <p className="text-[11px] text-slate-400">Branch ID: {branch.id}</p>
                        </div>
                        <input
                          type="number"
                          min={0}
                          value={editablePolicy.branchThresholds[String(branch.id)] ?? editablePolicy.defaultUnreviewedThreshold}
                          onChange={(e) => setBranchThreshold(branch.id, Number(e.target.value || 0))}
                          className="w-24 bg-white rounded-xl px-3 py-2 text-sm font-black text-slate-700 border border-slate-200"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="text-sm font-black text-slate-700">Roles Allowed To Resolve High-Severity Reviews</h4>
                <div className="flex flex-wrap gap-3">
                  {ROLE_OPTIONS.map((role) => {
                    const active = editablePolicy.highSeverityResolveRoles.includes(role);
                    return (
                      <button
                        key={role}
                        onClick={() => toggleResolverRole(role)}
                        className={`px-4 py-2 rounded-xl border text-xs font-black uppercase transition-colors ${
                          active ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-white border-slate-200 text-slate-500'
                        }`}
                      >
                        {role}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
          {policyMessage && <p className="text-xs font-black text-slate-500">{policyMessage}</p>}
          {!canManageUsers && <p className="text-xs font-black text-amber-600">You do not have permission to update governance policy.</p>}
        </div>
      </section>

      <section className="bg-white rounded-[3rem] shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-8 border-b bg-slate-50/50 flex justify-between items-center">
          <h3 className="text-xl font-black text-slate-800 flex items-center gap-3">
            <Building2 className="text-blue-600" size={24} /> Branches
          </h3>
          <button onClick={() => setModalOpen('branch')} className="bg-blue-600 text-white px-6 py-2 rounded-xl font-black text-xs flex items-center gap-2">
            <Plus size={16} /> Add Branch
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b">
                <th className="px-8 py-5">Name</th>
                <th className="px-8 py-5">Address</th>
                <th className="px-8 py-5">Phone</th>
                <th className="px-8 py-5 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sharedBranches.map((branch) => (
                <tr key={branch.id} className="hover:bg-slate-50/50">
                  <td className="px-8 py-4 font-black text-slate-800">{branch.name}</td>
                  <td className="px-8 py-4 text-slate-500 text-sm">{branch.address}</td>
                  <td className="px-8 py-4 font-black text-blue-600 text-sm">{branch.phone}</td>
                  <td className="px-8 py-4 text-center">
                    <button
                      onClick={() => updateBranchField(branch.id, 'isActive', !branch.isActive)}
                      className={`flex items-center justify-center gap-2 mx-auto font-black text-[10px] ${branch.isActive ? 'text-emerald-500' : 'text-slate-300'}`}
                    >
                      {branch.isActive ? <ToggleRight size={24} /> : <ToggleLeft size={24} />}
                      {branch.isActive ? 'Active' : 'Closed'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="bg-white rounded-[3rem] shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-8 border-b bg-slate-50/50 flex justify-between items-center">
          <h3 className="text-xl font-black text-slate-800 flex items-center gap-3"><Users className="text-indigo-600" size={24} /> Users</h3>
          <button onClick={() => setModalOpen('user')} className="bg-indigo-600 text-white px-6 py-2 rounded-xl font-black text-xs flex items-center gap-2"><UserPlus size={16} /> Add User</button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-right">
            <thead>
              <tr className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b">
                <th className="px-8 py-5">Username</th>
                <th className="px-8 py-5">Full Name</th>
                <th className="px-8 py-5">Role</th>
                <th className="px-8 py-5 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sharedUsers.map((account) => (
                <tr key={account.id} className="hover:bg-slate-50/30">
                  <td className="px-8 py-4 font-black text-blue-600">@{account.username}</td>
                  <td className="px-8 py-4 font-bold text-slate-800">{account.fullName}</td>
                  <td className="px-8 py-4 text-xs font-black text-slate-400 uppercase">{account.role}</td>
                  <td className="px-8 py-4 text-center">
                    <button onClick={() => deleteUser(account.id)} className="p-2 text-slate-300 hover:text-rose-500">
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <section className="bg-white rounded-[3rem] shadow-sm border border-slate-100 overflow-hidden">
          <div className="p-8 border-b bg-slate-50/50 flex justify-between items-center">
            <h3 className="text-xl font-black text-slate-800 flex items-center gap-3"><Truck className="text-amber-600" size={24} /> Suppliers</h3>
            <button onClick={() => setModalOpen('supplier')} className="bg-amber-600 text-white px-6 py-2 rounded-xl font-black text-xs">Add Supplier</button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-right">
              <tbody className="divide-y divide-slate-100">
                {sharedSuppliers.map((sup) => (
                  <tr key={sup.ID}>
                    <td className="px-8 py-4 font-black text-slate-800">{sup.name}</td>
                    <td className="px-8 py-4 text-center">
                      <button onClick={() => deleteSupplier(sup.ID)} className="text-slate-300 hover:text-rose-500">
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="bg-white rounded-[3rem] shadow-sm border border-slate-100 overflow-hidden">
          <div className="p-8 border-b bg-slate-50/50 flex justify-between items-center">
            <h3 className="text-xl font-black text-slate-800 flex items-center gap-3"><Navigation className="text-rose-600" size={24} /> Delivery Zones</h3>
            <button onClick={() => { setEditingZoneId(null); setNewZone({ name: '', cost: 0 }); setModalOpen('zone'); }} className="bg-rose-600 text-white px-6 py-2 rounded-xl font-black text-xs">Add Zone</button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-right">
              <tbody className="divide-y divide-slate-100">
                {sharedZones.map((zone) => (
                  <tr key={zone.id}>
                    <td className="px-8 py-4 font-black text-slate-800">{zone.name}</td>
                    <td className="px-8 py-4 text-left font-black text-rose-600">{zone.cost} EGP</td>
                    <td className="px-8 py-4 text-center">
                      <div className="flex justify-center gap-2">
                        <button onClick={() => handleOpenEditZone(zone)} className="p-2 text-slate-300 hover:text-blue-600 transition-colors">
                          <Edit3 size={18} />
                        </button>
                        <button onClick={() => deleteZone(zone.id)} className="p-2 text-slate-300 hover:text-rose-500 transition-colors">
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {modalOpen === 'branch' && (
        <SettingsModal title="Add Branch" icon={<Building2 />} onClose={() => setModalOpen(null)} onSave={saveBranch}>
          <div className="space-y-4">
            <ModalInput label="Branch Name" placeholder="Downtown Branch" value={newBranch.name} onChange={(v: string) => setNewBranch({ ...newBranch, name: v })} />
            <ModalInput label="Address" placeholder="Street, area, city" value={newBranch.address} onChange={(v: string) => setNewBranch({ ...newBranch, address: v })} />
            <ModalInput label="Phone" placeholder="01000000000" value={newBranch.phone} onChange={(v: string) => setNewBranch({ ...newBranch, phone: v })} />
          </div>
        </SettingsModal>
      )}

      {modalOpen === 'user' && (
        <SettingsModal title="Add System User" icon={<UserCircle />} onClose={() => setModalOpen(null)} onSave={saveUser}>
          <div className="space-y-4">
            <ModalInput label="Full Name" placeholder="User Full Name" value={newUser.fullName} onChange={(v: string) => setNewUser({ ...newUser, fullName: v })} />
            <div className="grid grid-cols-2 gap-4">
              <ModalInput label="Username" placeholder="dev" value={newUser.username} onChange={(v: string) => setNewUser({ ...newUser, username: v })} />
              <ModalInput label="PIN/Password" placeholder="admin1234" value={newUser.pin} onChange={(v: string) => setNewUser({ ...newUser, pin: v })} />
            </div>
          </div>
        </SettingsModal>
      )}

      {modalOpen === 'supplier' && (
        <SettingsModal title="Add Supplier" icon={<Truck />} onClose={() => setModalOpen(null)} onSave={saveSupplier}>
          <div className="space-y-4">
            <ModalInput label="Supplier Name" placeholder="Supplier Company" value={newSupplier.name} onChange={(v: string) => setNewSupplier({ ...newSupplier, name: v })} />
            <ModalInput label="Phone" placeholder="010..." value={newSupplier.tel} onChange={(v: string) => setNewSupplier({ ...newSupplier, tel: v })} />
          </div>
        </SettingsModal>
      )}

      {modalOpen === 'zone' && (
        <SettingsModal
          title={editingZoneId ? 'Edit Delivery Zone' : 'Add Delivery Zone'}
          icon={<Navigation />}
          onClose={() => { setModalOpen(null); setEditingZoneId(null); setNewZone({ name: '', cost: 0 }); }}
          onSave={saveZone}
        >
          <div className="space-y-4">
            <ModalInput label="Zone Name" placeholder="Maadi" value={newZone.name} onChange={(v: string) => setNewZone({ ...newZone, name: v })} />
            <ModalInput label="Delivery Cost" type="number" placeholder="20" value={newZone.cost} onChange={(v: string) => setNewZone({ ...newZone, cost: Number(v) })} />
          </div>
        </SettingsModal>
      )}
    </div>
  );
};

const SettingsModal = ({ title, icon, children, onClose, onSave }: { title: string; icon: React.ReactNode; children: React.ReactNode; onClose: () => void; onSave: () => void | Promise<void>; }) => (
  <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[250] flex items-center justify-center p-6 animate-in fade-in" onClick={onClose}>
    <div className="bg-white rounded-[3rem] w-full max-w-lg p-10 shadow-2xl animate-in zoom-in duration-300 relative flex flex-col" onClick={(e) => e.stopPropagation()}>
      <div className="flex items-center gap-4 mb-8">
        <div className="w-12 h-12 bg-slate-50 text-blue-600 rounded-2xl flex items-center justify-center shadow-inner">{icon}</div>
        <h3 className="text-2xl font-black text-slate-800">{title}</h3>
        <button onClick={onClose} className="mr-auto p-2 text-slate-400 hover:text-rose-600"><X size={20} /></button>
      </div>
      <div className="mb-10">{children}</div>
      <div className="flex gap-4">
        <button onClick={onSave} className="flex-1 bg-blue-600 text-white py-4 rounded-2xl font-black shadow-lg shadow-blue-200">Save</button>
        <button onClick={onClose} className="flex-1 bg-slate-50 text-slate-500 py-4 rounded-2xl font-black">Cancel</button>
      </div>
    </div>
  </div>
);

const ModalInput = ({ label, placeholder, value, onChange, type = 'text' }: { label: string; placeholder: string; value: string | number | undefined; onChange: (value: string) => void; type?: string; }) => (
  <div className="space-y-1">
    <label className="text-[10px] font-black text-slate-400 uppercase pr-2 tracking-widest">{label}</label>
    <input
      type={type}
      className="w-full bg-slate-50 border-none rounded-xl px-5 py-3.5 font-black text-slate-800 placeholder:text-slate-300 outline-none focus:ring-4 focus:ring-blue-500/5 shadow-inner transition-all"
      placeholder={placeholder}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value)}
    />
  </div>
);

export default SettingsView;
