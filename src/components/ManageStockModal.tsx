import { useEffect, useMemo, useState } from 'react';
import {
  Cloud,
  CloudOff,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  type MedicineArtKey,
  type MedicineRecord,
  type RxStatus,
} from '../data/catalog';
import { FIELD_LIMITS } from '../types/store';

type ModalTab = 'list' | 'form';

export interface MedicineFormValues {
  id?: string;
  name: string;
  generic: string;
  brand: string;
  maker: string;
  use: string;
  packSize: string;
  qty: number;
  mrp: string;
  costPrice: string;
  sellingPrice: string;
  rx: RxStatus;
  artKey: MedicineArtKey;
}

interface ManageStockModalProps {
  open: boolean;
  onClose: () => void;
  medicines: MedicineRecord[];
  authEmail: string | null;
  isAdmin: boolean;
  syncing: boolean;
  syncMessage: string | null;
  syncError: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onSyncAllToCloud: () => void;
  onSaveMedicine: (values: MedicineFormValues) => Promise<void> | void;
  onUpdateQty: (id: string, qty: number) => Promise<void> | void;
  onToggleRx: (id: string) => Promise<void> | void;
  onDeleteMedicine: (id: string) => Promise<void> | void;
  onResetDefaults: () => Promise<void> | void;
  onLock?: () => void;
  onChangeCredentials?: () => void;
}

const EMPTY_FORM: MedicineFormValues = {
  name: '',
  generic: '',
  brand: '',
  maker: '',
  use: '',
  packSize: 'Strip of 10 tablets',
  qty: 20,
  mrp: '',
  costPrice: '',
  sellingPrice: '',
  rx: 'No',
  artKey: 'ibuprofen',
};

export function ManageStockModal({
  open,
  onClose,
  medicines,
  authEmail,
  isAdmin,
  syncing,
  syncMessage,
  syncError,
  onSignIn,
  onSignOut,
  onSyncAllToCloud,
  onSaveMedicine,
  onUpdateQty,
  onToggleRx,
  onDeleteMedicine,
  onResetDefaults,
  onLock,
  onChangeCredentials,
}: ManageStockModalProps) {
  const [tab, setTab] = useState<ModalTab>('list');
  const [search, setSearch] = useState('');
  const [form, setForm] = useState<MedicineFormValues>(EMPTY_FORM);
  const [qtyInput, setQtyInput] = useState('20');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return medicines;
    return medicines.filter((m) =>
      `${m.name} ${m.generic} ${m.brand} ${m.maker}`.toLowerCase().includes(q),
    );
  }, [medicines, search]);

  if (!open) return null;

  const openAddForm = () => {
    setForm(EMPTY_FORM);
    setQtyInput(String(EMPTY_FORM.qty));
    setFormError('');
    setTab('form');
  };

  const openEditForm = (med: MedicineRecord) => {
    setForm({
      id: med.id,
      name: med.name,
      generic: med.generic,
      brand: med.brand,
      maker: med.maker,
      use: med.use,
      packSize: med.packSize || 'Standard pack',
      qty: med.qty,
      mrp: med.mrp,
      costPrice: med.costPrice ?? '',
      sellingPrice: med.sellingPrice ?? '',
      rx: med.rx,
      artKey: med.artKey ?? 'metformin',
    });
    setQtyInput(String(med.qty));
    setFormError('');
    setTab('form');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = form.name.trim().slice(0, FIELD_LIMITS.medName);
    if (!cleanName) {
      setFormError('Please enter medicine name.');
      return;
    }
    const parsedQty = Math.max(0, Math.min(FIELD_LIMITS.maxQty, Math.floor(Number(qtyInput) || 0)));
    const cleanMrp = form.mrp.replace(/[^\d.]/g, '').slice(0, FIELD_LIMITS.price);
    const cleanCost = form.costPrice.replace(/[^\d.]/g, '').slice(0, FIELD_LIMITS.price);
    const cleanSelling = form.sellingPrice.replace(/[^\d.]/g, '').slice(0, FIELD_LIMITS.price);

    setSaving(true);
    setFormError('');
    try {
      await onSaveMedicine({
        id: form.id,
        name: cleanName,
        generic: form.generic.trim().slice(0, FIELD_LIMITS.generic),
        brand: form.brand.trim().slice(0, FIELD_LIMITS.brand),
        maker: form.maker.trim().slice(0, FIELD_LIMITS.maker),
        use: form.use.trim().slice(0, FIELD_LIMITS.use),
        packSize: form.packSize.trim().slice(0, 60) || 'Standard pack',
        qty: parsedQty,
        mrp: cleanMrp || '0',
        costPrice: cleanCost,
        sellingPrice: cleanSelling,
        rx: form.rx,
        artKey: form.artKey,
      });
      setForm(EMPTY_FORM);
      setQtyInput(String(EMPTY_FORM.qty));
      setTab('list');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save medicine.');
    } finally {
      setSaving(false);
    }
  };

  const isEditing = Boolean(form.id);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#072e23]/60 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manage-stock-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#f7faf8] w-full sm:max-w-3xl max-h-[92vh] sm:max-h-[88vh] rounded-t-2xl sm:rounded-2xl shadow-2xl border border-[#c7dbd1] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-white border-b border-[#d4e4dc] px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="manage-stock-title"
              className="text-[17px] sm:text-xl font-bold text-[#072e23] leading-tight"
            >
              Manage Stock
            </h2>
            <p className="text-[11.5px] sm:text-xs text-[#466159] mt-0.5 tabular-nums">
              Add, edit, update stock quantity, or remove medicines ({medicines.length} total)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Manage Stock"
            className="p-2 rounded-lg text-[#466159] hover:text-[#072e23] hover:bg-[#edf3ef] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cloud Sync / Auth Bar */}
        <div
          className={`px-4 sm:px-6 py-2.5 border-b border-[#d4e4dc] flex flex-wrap items-center justify-between gap-2 text-[11.5px] sm:text-xs ${
            isAdmin ? 'bg-[#e7f5ee] text-[#074231]' : 'bg-[#f4f7f5] text-[#466159]'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {isAdmin ? (
              <Cloud className="w-4 h-4 text-[#0b6b4f] shrink-0" aria-hidden="true" />
            ) : (
              <CloudOff className="w-4 h-4 text-[#6c857d] shrink-0" aria-hidden="true" />
            )}
            <span className="truncate">
              {isAdmin
                ? `Live sync ON (${authEmail})`
                : authEmail
                  ? `Signed in as ${authEmail} · Saved on this device only`
                  : 'Saved on this device · Sign in to sync live for all customers'}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isAdmin && (
              <button
                type="button"
                disabled={syncing}
                onClick={onSyncAllToCloud}
                className="px-2.5 py-1 rounded-md bg-white border border-[#b4d6c5] text-[#074231] hover:bg-[#d8efe3] font-semibold transition-colors disabled:opacity-50 cursor-pointer"
              >
                {syncing ? 'Syncing…' : 'Sync All'}
              </button>
            )}
            {authEmail ? (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-[#c7dbd1] text-[#466159] hover:text-[#072e23] font-semibold transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                Sign Out
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-[#0b6b4f] hover:bg-[#08563f] text-white font-semibold transition-colors cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                Sign in (Google)
              </button>
            )}
          </div>

          {(syncMessage || syncError) && (
            <p
              className={`w-full text-[11px] font-medium ${
                syncError ? 'text-[#b4232c]' : 'text-[#0b6b4f]'
              }`}
            >
              {syncError || syncMessage}
            </p>
          )}
        </div>

        {/* Modal Tabs */}
        <div className="bg-white border-b border-[#e1ece6] px-4 sm:px-6 pt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('list')}
            className={`px-3.5 py-2 text-[12.5px] sm:text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
              tab === 'list'
                ? 'border-[#0b6b4f] text-[#072e23]'
                : 'border-transparent text-[#557068] hover:text-[#072e23]'
            }`}
          >
            Stock List ({medicines.length})
          </button>
          <button
            type="button"
            onClick={openAddForm}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-[12.5px] sm:text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
              tab === 'form'
                ? 'border-[#0b6b4f] text-[#072e23]'
                : 'border-transparent text-[#557068] hover:text-[#072e23]'
            }`}
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            {isEditing ? 'Edit Medicine' : 'Add Medicine'}
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4">
          {tab === 'list' ? (
            <div className="space-y-3">
              {/* Quick search + Add */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                <div className="relative flex-1">
                  <Search
                    className="w-4 h-4 text-[#557068] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search medicine to update or remove"
                    className="w-full pl-9 pr-8 py-2 bg-white border border-[#c7dbd1] rounded-lg text-[13px] text-[#0f261f] placeholder:text-[#6c857d] focus:border-[#0b6b4f] focus:outline-none"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#557068] hover:text-[#072e23] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={openAddForm}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#0b6b4f] hover:bg-[#08563f] text-white text-[13px] font-semibold rounded-lg transition-colors shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  Add New Medicine
                </button>
              </div>

              {filtered.length === 0 ? (
                <div className="bg-white border border-[#d4e4dc] rounded-xl p-8 text-center">
                  <p className="text-sm font-semibold text-[#072e23] mb-1">
                    No medicines found
                  </p>
                  <p className="text-xs text-[#466159]">
                    Try a different search or click Add New Medicine.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filtered.map((med) => {
                    const inStock = med.qty > 0;
                    const confirming = confirmDeleteId === med.id;
                    return (
                      <div
                        key={med.id}
                        className="bg-white border border-[#d4e4dc] rounded-xl p-3 sm:p-3.5 flex flex-col gap-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-[13.5px] sm:text-sm font-bold text-[#072e23] leading-snug">
                              {med.name}
                            </h3>
                            <span className="font-mono text-[12px] font-semibold text-[#072e23] shrink-0 tabular-nums">
                              MRP ₹{med.mrp}
                            </span>
                          </div>
                          <p className="text-[11.5px] text-[#557068] truncate mt-0.5">
                            {med.generic || med.brand || med.use || 'General medicine'}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-1 text-[11px] font-semibold tabular-nums">
                            <span className={inStock ? 'text-[#0b6b4f]' : 'text-[#c2242f]'}>
                              {inStock ? 'In Stock' : 'Out of Stock'}
                            </span>
                            {med.costPrice && (
                              <span className="text-[#466159] font-mono">
                                Cost ₹{med.costPrice}
                              </span>
                            )}
                            {med.sellingPrice && (
                              <span className="text-[#074231] font-mono">
                                Sell ₹{med.sellingPrice}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => onToggleRx(med.id)}
                              className={`underline decoration-dotted cursor-pointer ${
                                med.rx === 'Yes' ? 'text-[#9a5c00]' : 'text-[#557068]'
                              }`}
                              title="Click to toggle Rx requirement"
                            >
                              {med.rx === 'Yes' ? 'Rx Required' : 'No Rx'}
                            </button>
                          </div>
                        </div>

                        {/* Stock Controls Row */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#ebf2ee]">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(med.id, Math.max(0, med.qty - 1))}
                              aria-label={`Decrease stock for ${med.name}`}
                              className="w-8 h-8 flex items-center justify-center rounded-lg border border-[#c7dbd1] bg-[#f7faf8] text-[#072e23] hover:bg-[#e5f1eb] cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <input
                              type="number"
                              min={0}
                              max={FIELD_LIMITS.maxQty}
                              value={med.qty}
                              onChange={(e) => {
                                const val = Math.max(
                                  0,
                                  Math.min(FIELD_LIMITS.maxQty, Math.floor(Number(e.target.value) || 0)),
                                );
                                onUpdateQty(med.id, val);
                              }}
                              aria-label={`Stock quantity for ${med.name}`}
                              className="w-16 h-8 text-center text-[13px] font-mono font-semibold border border-[#c7dbd1] rounded-lg bg-white text-[#072e23] focus:border-[#0b6b4f] focus:outline-none tabular-nums"
                            />
                            <button
                              type="button"
                              onClick={() => onUpdateQty(med.id, med.qty + 1)}
                              aria-label={`Increase stock for ${med.name}`}
                              className="w-8 h-8 flex items-center justify-center rounded-lg border border-[#c7dbd1] bg-[#f7faf8] text-[#072e23] hover:bg-[#e5f1eb] cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => onUpdateQty(med.id, inStock ? 0 : 10)}
                              className={`ml-1 px-2.5 h-8 rounded-lg text-[11.5px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                                inStock
                                  ? 'border-[#ecc3c6] bg-[#fdf3f3] text-[#b4232c] hover:bg-[#fbe3e5]'
                                  : 'border-[#b9dcc9] bg-[#eef8f2] text-[#0b6b4f] hover:bg-[#daf0e4]'
                              }`}
                            >
                              {inStock ? 'Mark Out' : 'Restock +10'}
                            </button>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditForm(med)}
                              className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg text-[11.5px] font-semibold border border-[#c7dbd1] bg-white text-[#0f261f] hover:bg-[#eef4f1] cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" aria-hidden="true" />
                              Edit
                            </button>

                            {confirming ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteMedicine(med.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="px-2.5 h-8 rounded-lg text-[11.5px] font-semibold bg-[#c2242f] hover:bg-[#a61d26] text-white cursor-pointer"
                                >
                                  Remove
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2 h-8 rounded-lg text-[11.5px] font-semibold border border-[#c7dbd1] bg-white text-[#466159] cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(med.id)}
                                aria-label={`Remove ${med.name}`}
                                className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg text-[11.5px] font-semibold border border-[#ecc3c6] bg-white text-[#b4232c] hover:bg-[#fdf3f3] cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" aria-hidden="true" />
                                Remove
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {formError && (
                <div className="px-3.5 py-2.5 rounded-lg bg-[#fdf3f3] border border-[#ecc3c6] text-[12.5px] font-medium text-[#b4232c]">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-[12px] font-semibold text-[#072e23] mb-1">
                    Medicine Name *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.medName}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g., Dolo 650 mg"
                    className="w-full px-3.5 py-2 bg-white border border-[#c7dbd1] rounded-lg text-[13.5px] text-[#0f261f] focus:border-[#0b6b4f] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-[#072e23] mb-1">
                    Salt / Generic
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.generic}
                    value={form.generic}
                    onChange={(e) => setForm({ ...form, generic: e.target.value })}
                    placeholder="e.g., Paracetamol 650 mg"
                    className="w-full px-3.5 py-2 bg-white border border-[#c7dbd1] rounded-lg text-[13.5px] text-[#0f261f] focus:border-[#0b6b4f] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-[#072e23] mb-1">
                    Brand
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.brand}
                    value={form.brand}
                    onChange={(e) => setForm({ ...form, brand: e.target.value })}
                    placeholder="e.g., Dolo 650"
                    className="w-full px-3.5 py-2 bg-white border border-[#c7dbd1] rounded-lg text-[13.5px] text-[#0f261f] focus:border-[#0b6b4f] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-[#072e23] mb-1">
                    Company
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.maker}
                    value={form.maker}
                    onChange={(e) => setForm({ ...form, maker: e.target.value })}
                    placeholder="e.g., Micro Labs"
                    className="w-full px-3.5 py-2 bg-white border border-[#c7dbd1] rounded-lg text-[13.5px] text-[#0f261f] focus:border-[#0b6b4f] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-[#072e23] mb-1">
                    Pack Size
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={form.packSize}
                    onChange={(e) => setForm({ ...form, packSize: e.target.value })}
                    placeholder="e.g., Strip of 15 tablets"
                    className="w-full px-3.5 py-2 bg-white border border-[#c7dbd1] rounded-lg text-[13.5px] text-[#0f261f] focus:border-[#0b6b4f] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[12px] font-semibold text-[#072e23] mb-1">
                    General Use
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.use}
                    value={form.use}
                    onChange={(e) => setForm({ ...form, use: e.target.value })}
                    placeholder="e.g., Fever, headache, and body pain"
                    className="w-full px-3.5 py-2 bg-white border border-[#c7dbd1] rounded-lg text-[13.5px] text-[#0f261f] focus:border-[#0b6b4f] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-[12px] font-semibold text-[#072e23] mb-1">
                      Cost Price (₹)
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      maxLength={FIELD_LIMITS.price}
                      value={form.costPrice}
                      onChange={(e) => setForm({ ...form, costPrice: e.target.value })}
                      placeholder="Purchase rate"
                      className="w-full px-3.5 py-2 bg-white border border-[#c7dbd1] rounded-lg text-[13.5px] font-mono text-[#0f261f] focus:border-[#0b6b4f] focus:outline-none tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-[12px] font-semibold text-[#072e23] mb-1">
                      Selling Price (₹)
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      maxLength={FIELD_LIMITS.price}
                      value={form.sellingPrice}
                      onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })}
                      placeholder="Sale rate"
                      className="w-full px-3.5 py-2 bg-white border border-[#c7dbd1] rounded-lg text-[13.5px] font-mono text-[#0f261f] focus:border-[#0b6b4f] focus:outline-none tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-[12px] font-semibold text-[#072e23] mb-1">
                      MRP (₹) *
                    </label>
                    <input
                      type="text"
                      required
                      inputMode="decimal"
                      maxLength={FIELD_LIMITS.price}
                      value={form.mrp}
                      onChange={(e) => setForm({ ...form, mrp: e.target.value })}
                      placeholder="e.g., 35"
                      className="w-full px-3.5 py-2 bg-white border border-[#c7dbd1] rounded-lg text-[13.5px] font-mono text-[#0f261f] focus:border-[#0b6b4f] focus:outline-none tabular-nums"
                    />
                  </div>
                </div>

                {(() => {
                  const cost = parseFloat(form.costPrice);
                  const sell = parseFloat(form.sellingPrice);
                  const mrpNum = parseFloat(form.mrp);
                  const hasMargin = Number.isFinite(cost) && Number.isFinite(sell) && cost >= 0 && sell > 0;
                  const hasDisc = Number.isFinite(sell) && Number.isFinite(mrpNum) && mrpNum > sell && sell > 0;
                  if (!hasMargin && !hasDisc) return null;
                  const margin = hasMargin ? sell - cost : 0;
                  return (
                    <p className="sm:col-span-2 text-[12px] font-medium text-[#466159] tabular-nums -mt-1">
                      {hasMargin && (
                        <span className={margin >= 0 ? 'text-[#0b6b4f]' : 'text-[#c2242f]'}>
                          {`Profit per unit: ₹${margin.toFixed(2).replace(/\.00$/, '')}`}
                        </span>
                      )}
                      {hasMargin && hasDisc && <span> · </span>}
                      {hasDisc && (
                        <span>
                          {`Discount vs MRP: ₹${(mrpNum - sell).toFixed(2).replace(/\.00$/, '')} off`}
                        </span>
                      )}
                    </p>
                  );
                })()}

                <div className="sm:col-span-2">
                  <label className="block text-[12px] font-semibold text-[#072e23] mb-1">
                    Stock Quantity *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    max={FIELD_LIMITS.maxQty}
                    value={qtyInput}
                    onChange={(e) => setQtyInput(e.target.value)}
                    className="w-full sm:w-48 px-3.5 py-2 bg-white border border-[#c7dbd1] rounded-lg text-[13.5px] font-mono text-[#0f261f] focus:border-[#0b6b4f] focus:outline-none tabular-nums"
                  />
                </div>

                <div className="sm:col-span-2">
                  <span className="block text-[12px] font-semibold text-[#072e23] mb-1.5">
                    Prescription Required (Rx)
                  </span>
                  <div className="flex items-center gap-2">
                    {(['No', 'Yes'] as const).map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setForm({ ...form, rx: val })}
                        className={`px-4 py-2 rounded-lg text-[12.5px] font-semibold border transition-colors cursor-pointer ${
                          form.rx === val
                            ? val === 'Yes'
                              ? 'bg-[#9a5c00] border-[#9a5c00] text-white'
                              : 'bg-[#0b6b4f] border-[#0b6b4f] text-white'
                            : 'bg-white border-[#c7dbd1] text-[#0f261f] hover:bg-[#eef4f1]'
                        }`}
                      >
                        {val === 'Yes' ? 'Yes (Rx Required)' : 'No (Over the Counter)'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-[#e1ece6]">
                <button
                  type="button"
                  onClick={() => {
                    setForm(EMPTY_FORM);
                    setTab('list');
                  }}
                  className="px-4 py-2 text-[13px] font-semibold border border-[#c7dbd1] bg-white text-[#466159] hover:text-[#072e23] rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-[13px] font-semibold bg-[#0b6b4f] hover:bg-[#08563f] text-white rounded-lg disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Saving…' : isEditing ? 'Update Medicine' : 'Save Medicine'}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Footer */}
        <div className="bg-white border-t border-[#d4e4dc] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3">
            {confirmReset ? (
              <div className="flex items-center gap-2 text-[12px]">
                <span className="font-medium text-[#072e23]">Reset to default 12 medicines?</span>
                <button
                  type="button"
                  onClick={() => {
                    onResetDefaults();
                    setConfirmReset(false);
                  }}
                  className="px-2.5 py-1 rounded-md bg-[#c2242f] text-white font-semibold cursor-pointer"
                >
                  Yes, Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-2.5 py-1 rounded-md border border-[#c7dbd1] text-[#466159] font-semibold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#557068] hover:text-[#072e23] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Reset defaults
              </button>
            )}

            {onChangeCredentials && (
              <button
                type="button"
                onClick={onChangeCredentials}
                className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#0b6b4f] hover:text-[#072e23] cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                Change ID/Pass
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {onLock && (
              <button
                type="button"
                onClick={onLock}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-semibold border border-[#c7dbd1] text-[#072e23] hover:bg-[#eef4f1] rounded-lg cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                Lock Admin
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 text-[13px] font-semibold bg-[#072e23] hover:bg-[#0b3e30] text-white rounded-lg cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
