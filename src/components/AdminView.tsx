import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowLeft,
  Download,
  FileCode2,
  FileSpreadsheet,
  LogIn,
  LogOut,
  Minus,
  Package,
  Pencil,
  Plus,
  Printer,
  QrCode,
  Search,
  Store,
  Trash2,
  Upload,
  UserRound,
  X,
} from 'lucide-react';
import { type User } from 'firebase/auth';
import {
  FIELD_LIMITS,
  makeSafeId,
  normalizeQty,
  normalizeRx,
  sanitizeMedicine,
  sanitizeShopDetails,
  type MedicineRecord,
  type RxStatus,
  type ShopDetails,
} from '../types/store';
import { generateQrMatrix, qrMatrixToSvg } from '../utils/qrcode';
import {
  buildStandaloneAdminHtml,
  buildStandalonePayload,
  buildStorefrontHtml,
  medicinesToCsv,
  parseCsvText,
  resizeImageToDataUrl,
  triggerFileDownload,
} from '../utils/csvAndExport';
import { MedicalCross } from './MedicalCross';

type AdminTab = 'medicines' | 'shop' | 'qr' | 'export';

interface AdminViewProps {
  shop: ShopDetails;
  medicines: MedicineRecord[];
  pharmacistPhoto: string;
  user: User | null;
  isAdmin: boolean;
  cloudConnected: boolean;
  storeExists: boolean;
  onBackToStore: () => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSaveShop: (next: ShopDetails) => Promise<void>;
  onSavePhoto: (dataUrl: string) => Promise<void>;
  onRemovePhoto: () => Promise<void>;
  onUpsertMedicine: (med: MedicineRecord) => Promise<void>;
  onUpdateQty: (id: string, qty: number) => Promise<void>;
  onDeleteMedicine: (id: string) => Promise<void>;
  onReplaceMedicines: (list: MedicineRecord[]) => Promise<void>;
  onSeedSample: () => Promise<void>;
  onNotify: (message: string, kind?: 'success' | 'error') => void;
}

const EMPTY_MED = (): MedicineRecord => ({
  id: makeSafeId('med'),
  name: '',
  generic: '',
  brand: '',
  maker: '',
  use: '',
  qty: 0,
  mrp: '',
  ptr: '',
  ptc: '',
  rx: 'No',
});

export function AdminView({
  shop,
  medicines,
  pharmacistPhoto,
  user,
  isAdmin,
  cloudConnected,
  storeExists,
  onBackToStore,
  onSignIn,
  onSignOut,
  onSaveShop,
  onSavePhoto,
  onRemovePhoto,
  onUpsertMedicine,
  onUpdateQty,
  onDeleteMedicine,
  onReplaceMedicines,
  onSeedSample,
  onNotify,
}: AdminViewProps) {
  const [tab, setTab] = useState<AdminTab>('medicines');
  const [shopForm, setShopForm] = useState<ShopDetails>(shop);
  const [savingShop, setSavingShop] = useState(false);

  // Medicines tab state
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'in' | 'out' | 'rx'>('all');
  const [editingMed, setEditingMed] = useState<MedicineRecord | null>(null);
  const [savingMed, setSavingMed] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // QR state
  const defaultUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}${window.location.pathname}`;
  }, []);
  const [qrUrl, setQrUrl] = useState(defaultUrl);

  // Pending CSV confirmation
  const [pendingCsv, setPendingCsv] = useState<MedicineRecord[] | null>(null);
  const csvInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setShopForm(shop);
  }, [shop]);

  const stats = useMemo(() => {
    const total = medicines.length;
    const inStock = medicines.filter((m) => m.qty > 0).length;
    const outOfStock = total - inStock;
    const rxCount = medicines.filter((m) => m.rx === 'Yes').length;
    return { total, inStock, outOfStock, rxCount };
  }, [medicines]);

  const filteredMeds = useMemo(() => {
    const q = search.trim().toLowerCase();
    return medicines.filter((m) => {
      if (statusFilter === 'in' && m.qty <= 0) return false;
      if (statusFilter === 'out' && m.qty > 0) return false;
      if (statusFilter === 'rx' && m.rx !== 'Yes') return false;
      if (!q) return true;
      return `${m.name} ${m.generic} ${m.brand} ${m.maker} ${m.use}`.toLowerCase().includes(q);
    });
  }, [medicines, search, statusFilter]);

  const { svg: qrSvg, error: qrError } = useMemo(() => {
    const trimmed = qrUrl.trim();
    if (!trimmed) {
      return { svg: '', error: 'Enter your website address starting with https://' };
    }
    if (!/^https?:\/\/\S+/.test(trimmed)) {
      return { svg: '', error: 'Address must start with https:// or http://' };
    }
    try {
      return { svg: qrMatrixToSvg(generateQrMatrix(trimmed, 'M'), 6, 3), error: '' };
    } catch {
      return { svg: '', error: 'Address is too long to encode in a QR code.' };
    }
  }, [qrUrl]);

  const handleShopSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSavingShop(true);
    try {
      await onSaveShop(sanitizeShopDetails(shopForm));
      onNotify(
        isAdmin ? 'Shop details saved live.' : 'Shop details saved to local draft.',
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not save shop details.', 'error');
    } finally {
      setSavingShop(false);
    }
  };

  const handlePhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('Please select an image file (JPG, PNG, or WebP).', 'error');
      return;
    }
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      if (dataUrl.length > FIELD_LIMITS.maxAssetLength) {
        onNotify('Photo is still too large after compression. Try a smaller portrait.', 'error');
        return;
      }
      await onSavePhoto(dataUrl);
      onNotify(isAdmin ? 'Pharmacist photo uploaded.' : 'Pharmacist photo saved locally.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not process image.', 'error');
    }
  };

  const handleMedSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingMed) return;
    if (!editingMed.name.trim()) {
      onNotify('Medicine name is required.', 'error');
      return;
    }
    setSavingMed(true);
    try {
      await onUpsertMedicine(sanitizeMedicine(editingMed));
      setEditingMed(null);
      onNotify(isAdmin ? 'Medicine saved live.' : 'Medicine saved to local draft.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not save medicine.', 'error');
    } finally {
      setSavingMed(false);
    }
  };

  const handleCsvSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const rows = parseCsvText(text);
      if (rows.length === 0) {
        onNotify('No valid medicines found in this CSV. Download the CSV template first.', 'error');
        return;
      }
      setPendingCsv(rows);
    } catch {
      onNotify('Could not read CSV file.', 'error');
    }
  };

  const confirmCsvReplace = async () => {
    if (!pendingCsv) return;
    try {
      await onReplaceMedicines(pendingCsv);
      onNotify(`Imported ${pendingCsv.length} medicines.`);
      setPendingCsv(null);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'CSV import failed.', 'error');
    }
  };

  const handleJsonImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const raw = JSON.parse(await file.text()) as {
        shop?: Partial<ShopDetails>;
        name?: string;
        medicines?: Partial<MedicineRecord>[];
      };
      const importedShop = raw.shop ?? (raw.name ? (raw as Partial<ShopDetails>) : null);
      if (importedShop) {
        await onSaveShop(sanitizeShopDetails({ ...shop, ...importedShop }));
      }
      if (Array.isArray(raw.medicines) && raw.medicines.length > 0) {
        const list = raw.medicines.map((m, idx) =>
          sanitizeMedicine({
            id: typeof m.id === 'string' && m.id ? m.id : makeSafeId(`imp-${idx}`),
            name: String(m.name ?? ''),
            generic: String(m.generic ?? ''),
            brand: String(m.brand ?? ''),
            maker: String(m.maker ?? ''),
            use: String(m.use ?? ''),
            qty: normalizeQty(m.qty),
            mrp: String(m.mrp ?? ''),
            ptr: String(m.ptr ?? ''),
            ptc: String(m.ptc ?? ''),
            rx: normalizeRx(m.rx),
          }),
        );
        await onReplaceMedicines(list);
      }
      onNotify('Backup imported successfully.');
    } catch {
      onNotify('Invalid JSON backup file.', 'error');
    }
  };

  const handleDownloadStorefront = () => {
    const payload = buildStandalonePayload(shop, medicines, pharmacistPhoto);
    triggerFileDownload('medical-store.html', buildStorefrontHtml(payload), 'text/html;charset=utf-8');
    onNotify('Downloaded standalone medical-store.html');
  };

  const handleDownloadAdmin = () => {
    const payload = buildStandalonePayload(shop, medicines, pharmacistPhoto);
    const qrFallback = qrSvg || qrMatrixToSvg(generateQrMatrix(defaultUrl || 'https://example.com', 'M'), 6, 3);
    triggerFileDownload(
      'medical-store-admin.html',
      buildStandaloneAdminHtml(payload, qrFallback),
      'text/html;charset=utf-8',
    );
    onNotify('Downloaded standalone medical-store-admin.html');
  };

  const handleDownloadCsv = () => {
    triggerFileDownload('stock.csv', medicinesToCsv(medicines), 'text/csv;charset=utf-8');
    onNotify('Downloaded stock.csv');
  };

  const handleDownloadJson = () => {
    const payload = buildStandalonePayload(shop, medicines, pharmacistPhoto);
    triggerFileDownload('medical-store-backup.json', JSON.stringify(payload, null, 2), 'application/json');
    onNotify('Downloaded medical-store-backup.json');
  };

  const handleDownloadQrSvg = () => {
    if (!qrSvg) return;
    triggerFileDownload('medical-store-qr.svg', qrSvg, 'image/svg+xml;charset=utf-8');
    onNotify('Downloaded QR code SVG');
  };

  const navItems: { id: AdminTab; label: string; icon: typeof Package }[] = [
    { id: 'medicines', label: 'Medicines', icon: Package },
    { id: 'shop', label: 'Shop Details', icon: Store },
    { id: 'qr', label: 'QR Poster', icon: QrCode },
    { id: 'export', label: 'Export & Backup', icon: FileCode2 },
  ];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#f2f7f4] text-[#0f261f]">
      {/* Desktop Sidebar */}
      <aside className="lg:w-64 lg:shrink-0 bg-[#072e23] text-white flex flex-col lg:min-h-screen lg:sticky lg:top-0">
        <div className="px-5 h-16 flex items-center justify-between lg:justify-start gap-2.5 border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <MedicalCross className="w-5 h-5 shrink-0" />
            <span
              className="text-base font-bold tracking-tight truncate"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Owner Panel
            </span>
          </div>
          <button
            type="button"
            onClick={onBackToStore}
            className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white/10 hover:bg-white/20 rounded-lg whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Storefront
          </button>
        </div>

        <nav
          aria-label="Admin sections"
          className="flex lg:flex-col gap-1 p-3 overflow-x-auto lg:overflow-visible"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer text-left ${
                  active
                    ? 'bg-[#0b6b4f] text-white'
                    : 'text-[#cbe3d8] hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="mt-auto hidden lg:flex flex-col gap-3 p-4 border-t border-white/10 text-xs">
          <div className="text-[#cbe3d8] space-y-1">
            <p className="font-semibold text-white">
              {isAdmin ? 'Live Cloud Sync Active' : 'Local Draft Mode'}
            </p>
            <p className="text-[#9ccab6] leading-relaxed">
              {isAdmin
                ? `Signed in as ${user?.email}`
                : user
                  ? `${user.email} is view-only for live database.`
                  : 'Sign in as store owner to publish live updates to customers.'}
            </p>
          </div>

          {user ? (
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 bg-white/10 hover:bg-white/20 text-white font-semibold rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Sign Out
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void onSignIn()}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 bg-white text-[#072e23] hover:bg-[#e6f2ec] font-semibold rounded-lg transition-colors cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              Owner Sign In
            </button>
          )}
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="bg-white border-b border-[#d4e4dc] px-5 sm:px-8 h-16 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-2 text-sm text-[#466159] min-w-0">
            <span className="truncate font-semibold text-[#072e23]">{shop.name}</span>
            <span aria-hidden="true">/</span>
            <span className="whitespace-nowrap">{navItems.find((n) => n.id === tab)?.label}</span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {!isAdmin && (
              <button
                type="button"
                onClick={() => void (user ? onSignOut() : onSignIn())}
                className="lg:hidden px-3 py-1.5 text-xs font-semibold border border-[#0b6b4f] text-[#0b6b4f] rounded-lg whitespace-nowrap cursor-pointer"
              >
                {user ? 'Sign Out' : 'Sign In'}
              </button>
            )}
            <button
              type="button"
              onClick={onBackToStore}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#0b6b4f] hover:bg-[#08563f] text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 hidden sm:block" aria-hidden="true" />
              View Storefront
            </button>
          </div>
        </header>

        {/* Sync Banner */}
        {!isAdmin && (
          <div className="bg-[#fff3d6] border-b border-[#ecd290] px-5 sm:px-8 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm text-[#5c3c00]">
            <span>
              {user
                ? 'Signed in with a non-owner account. Edits stay in your browser draft unless signed in as the store owner.'
                : 'Editing in local draft mode. Sign in with Google as the store owner to sync changes live to customers.'}
            </span>
            {!user && (
              <button
                type="button"
                onClick={() => void onSignIn()}
                className="px-3 py-1 bg-[#072e23] text-white text-xs font-semibold rounded-md hover:bg-[#0b6b4f] transition-colors whitespace-nowrap self-start sm:self-auto cursor-pointer"
              >
                Sign in with Google
              </button>
            )}
          </div>
        )}

        <main className="flex-1 p-5 sm:p-8 max-w-6xl w-full mx-auto space-y-6">
          {/* KPI Summary Strip */}
          <div className="bg-white border border-[#d4e4dc] rounded-2xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#ebf2ee]">
            <div className="p-5">
              <p className="text-xs text-[#466159]">Total Medicines</p>
              <p className="text-2xl font-bold text-[#072e23] tabular-nums mt-1">{stats.total}</p>
            </div>
            <div className="p-5">
              <p className="text-xs text-[#466159]">In Stock</p>
              <p className="text-2xl font-bold text-[#0b6b4f] tabular-nums mt-1">{stats.inStock}</p>
            </div>
            <div className="p-5">
              <p className="text-xs text-[#466159]">Out of Stock</p>
              <p className="text-2xl font-bold text-[#c2242f] tabular-nums mt-1">{stats.outOfStock}</p>
            </div>
            <div className="p-5">
              <p className="text-xs text-[#466159]">Rx Required</p>
              <p className="text-2xl font-bold text-[#8a5300] tabular-nums mt-1">{stats.rxCount}</p>
            </div>
          </div>

          {/* TAB: MEDICINES */}
          {tab === 'medicines' && (
            <section className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-bold text-[#072e23]">Medicines Inventory</h1>
                  <p className="text-sm text-[#466159] mt-0.5 tabular-nums">
                    {cloudConnected && isAdmin && storeExists
                      ? `Live database synced · Updated ${shop.updatedLabel || 'just now'}`
                      : `Showing ${medicines.length} items · Last updated ${shop.updatedLabel || 'not yet'}`}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingMed(EMPTY_MED())}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0b6b4f] hover:bg-[#08563f] text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    Add Medicine
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadCsv}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-[#c7dbd1] hover:border-[#0b6b4f] text-[#0f261f] text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    Download CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => csvInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-[#c7dbd1] hover:border-[#0b6b4f] text-[#0f261f] text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Upload className="w-4 h-4" aria-hidden="true" />
                    Import CSV
                  </button>
                  <input
                    ref={csvInputRef}
                    type="file"
                    accept=".csv,text/csv"
                    className="hidden"
                    onChange={(e) => void handleCsvSelect(e)}
                  />
                </div>
              </div>

              {pendingCsv && (
                <div className="bg-[#fff3d6] border border-[#ecd290] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-sm text-[#5c3c00]">
                    Ready to replace your current list ({medicines.length} items) with{' '}
                    <strong className="tabular-nums">{pendingCsv.length}</strong> medicines from CSV.
                  </p>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void confirmCsvReplace()}
                      className="px-4 py-1.5 bg-[#0b6b4f] text-white text-sm font-semibold rounded-lg hover:bg-[#08563f] cursor-pointer"
                    >
                      Replace Stock
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingCsv(null)}
                      className="px-3 py-1.5 bg-white border border-[#d6be85] text-[#5c3c00] text-sm font-semibold rounded-lg cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Search & Filter Row */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search
                    className="w-4 h-4 text-[#466159] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter by name, salt, brand, or use"
                    aria-label="Filter inventory"
                    className="w-full pl-10 pr-4 py-2 bg-white border border-[#c7dbd1] rounded-lg text-sm focus:border-[#0b6b4f] focus:outline-none"
                  />
                </div>

                <div className="inline-flex items-center gap-1 p-1 bg-[#e1ede7] rounded-lg self-start sm:self-auto">
                  {(
                    [
                      ['all', 'All'],
                      ['in', 'In Stock'],
                      ['out', 'Out'],
                      ['rx', 'Rx'],
                    ] as const
                  ).map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setStatusFilter(k)}
                      className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        statusFilter === k
                          ? 'bg-white text-[#072e23] shadow-xs'
                          : 'text-[#466159] hover:text-[#072e23]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Inventory Table */}
              <div className="bg-white border border-[#d4e4dc] rounded-2xl overflow-hidden">
                {filteredMeds.length === 0 ? (
                  <div className="p-10 text-center space-y-3">
                    <p className="text-base font-semibold text-[#072e23]">
                      {medicines.length === 0 ? 'No medicines in stock yet' : 'No matching medicines'}
                    </p>
                    <p className="text-sm text-[#466159]">
                      {medicines.length === 0
                        ? 'Add your first medicine manually, import a CSV file, or load sample entries.'
                        : 'Try clearing your search or status filter.'}
                    </p>
                    {medicines.length === 0 && (
                      <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => setEditingMed(EMPTY_MED())}
                          className="px-4 py-2 bg-[#0b6b4f] text-white text-sm font-semibold rounded-lg cursor-pointer"
                        >
                          Add First Medicine
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void onSeedSample()
                              .then(() => onNotify('Sample store data loaded.'))
                              .catch((err: unknown) =>
                                onNotify(
                                  err instanceof Error ? err.message : 'Could not load samples.',
                                  'error',
                                ),
                              )
                          }
                          className="px-4 py-2 border border-[#c7dbd1] text-[#0f261f] text-sm font-semibold rounded-lg hover:border-[#0b6b4f] cursor-pointer"
                        >
                          Load Sample Entries
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm border-collapse">
                      <thead>
                        <tr className="bg-[#f5faf7] border-b border-[#d4e4dc] text-left text-xs font-semibold text-[#466159]">
                          <th className="py-3 px-4">Medicine</th>
                          <th className="py-3 px-3">Salt / Brand</th>
                          <th className="py-3 px-3">Use</th>
                          <th className="py-3 px-3 text-right">Stock Qty</th>
                          <th className="py-3 px-3 text-right">MRP</th>
                          <th className="py-3 px-3">Rx</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#ebf2ee]">
                        {filteredMeds.map((med) => (
                          <tr key={med.id} className="hover:bg-[#f8fcfa] transition-colors">
                            <td className="py-3 px-4 font-semibold text-[#072e23] whitespace-nowrap">
                              {med.name}
                            </td>
                            <td className="py-3 px-3 text-[#466159] max-w-[180px] truncate">
                              {med.generic || '—'}
                              {med.brand ? ` · ${med.brand}` : ''}
                            </td>
                            <td className="py-3 px-3 text-[#466159] max-w-[200px] truncate">
                              {med.use || '—'}
                            </td>
                            <td className="py-3 px-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  aria-label={`Decrease ${med.name} quantity`}
                                  onClick={() =>
                                    void onUpdateQty(med.id, Math.max(0, med.qty - 1)).catch(() =>
                                      onNotify('Could not update stock.', 'error'),
                                    )
                                  }
                                  className="w-6 h-6 inline-flex items-center justify-center rounded border border-[#c7dbd1] text-[#466159] hover:border-[#0b6b4f] hover:text-[#072e23] cursor-pointer"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span
                                  className={`min-w-[40px] text-center font-mono font-medium tabular-nums ${
                                    med.qty > 0 ? 'text-[#0b6b4f]' : 'text-[#c2242f]'
                                  }`}
                                >
                                  {med.qty}
                                </span>
                                <button
                                  type="button"
                                  aria-label={`Increase ${med.name} quantity by 10`}
                                  onClick={() =>
                                    void onUpdateQty(med.id, med.qty + 10).catch(() =>
                                      onNotify('Could not update stock.', 'error'),
                                    )
                                  }
                                  className="h-6 px-1.5 inline-flex items-center justify-center rounded border border-[#c7dbd1] text-[11px] font-mono text-[#466159] hover:border-[#0b6b4f] hover:text-[#072e23] cursor-pointer"
                                >
                                  +10
                                </button>
                              </div>
                            </td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums text-[#0f261f] whitespace-nowrap">
                              {med.mrp ? `₹${med.mrp}` : '—'}
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap text-xs font-medium">
                              <span className={med.rx === 'Yes' ? 'text-[#8a5300]' : 'text-[#466159]'}>
                                {med.rx}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              {confirmDeleteId === med.id ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      void onDeleteMedicine(med.id)
                                        .then(() => {
                                          setConfirmDeleteId(null);
                                          onNotify('Medicine deleted.');
                                        })
                                        .catch(() => onNotify('Could not delete.', 'error'));
                                    }}
                                    className="px-2 py-1 text-xs font-semibold bg-[#d92d38] text-white rounded cursor-pointer"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="px-2 py-1 text-xs font-semibold border border-[#c7dbd1] text-[#466159] rounded cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    aria-label={`Edit ${med.name}`}
                                    onClick={() => setEditingMed({ ...med })}
                                    className="p-1.5 text-[#466159] hover:text-[#0b6b4f] rounded-md hover:bg-[#edf5f1] cursor-pointer"
                                  >
                                    <Pencil className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={`Delete ${med.name}`}
                                    onClick={() => setConfirmDeleteId(med.id)}
                                    className="p-1.5 text-[#466159] hover:text-[#d92d38] rounded-md hover:bg-[#fdf0f1] cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* TAB: SHOP DETAILS */}
          {tab === 'shop' && (
            <section className="space-y-4">
              <div>
                <h1 className="text-2xl font-bold text-[#072e23]">Shop Details &amp; Licences</h1>
                <p className="text-sm text-[#466159] mt-0.5">
                  Regulatory details shown publicly on your storefront.
                </p>
              </div>

              <form
                onSubmit={(e) => void handleShopSubmit(e)}
                className="bg-white border border-[#d4e4dc] rounded-2xl p-6 sm:p-8 space-y-6"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <label className="space-y-1.5 text-sm font-semibold text-[#072e23]">
                    Shop Name
                    <input
                      type="text"
                      required
                      maxLength={FIELD_LIMITS.shopName}
                      value={shopForm.name}
                      onChange={(e) => setShopForm({ ...shopForm, name: e.target.value })}
                      className="w-full px-3.5 py-2.5 border border-[#c7dbd1] rounded-lg font-normal text-[#0f261f] focus:border-[#0b6b4f] focus:outline-none"
                    />
                  </label>

                  <label className="space-y-1.5 text-sm font-semibold text-[#072e23]">
                    Licence Holder Name
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.owner}
                      value={shopForm.owner}
                      onChange={(e) => setShopForm({ ...shopForm, owner: e.target.value })}
                      className="w-full px-3.5 py-2.5 border border-[#c7dbd1] rounded-lg font-normal text-[#0f261f] focus:border-[#0b6b4f] focus:outline-none"
                    />
                  </label>

                  <label className="space-y-1.5 text-sm font-semibold text-[#072e23] sm:col-span-2">
                    Shop Address
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.address}
                      value={shopForm.address}
                      onChange={(e) => setShopForm({ ...shopForm, address: e.target.value })}
                      className="w-full px-3.5 py-2.5 border border-[#c7dbd1] rounded-lg font-normal text-[#0f261f] focus:border-[#0b6b4f] focus:outline-none"
                    />
                  </label>

                  <label className="space-y-1.5 text-sm font-semibold text-[#072e23]">
                    Phone Number
                    <input
                      type="tel"
                      maxLength={FIELD_LIMITS.phone}
                      value={shopForm.phone}
                      onChange={(e) => setShopForm({ ...shopForm, phone: e.target.value })}
                      placeholder="e.g. 9876543210"
                      className="w-full px-3.5 py-2.5 border border-[#c7dbd1] rounded-lg font-normal font-mono text-[#0f261f] focus:border-[#0b6b4f] focus:outline-none"
                    />
                  </label>

                  <label className="space-y-1.5 text-sm font-semibold text-[#072e23]">
                    WhatsApp Number
                    <input
                      type="tel"
                      maxLength={FIELD_LIMITS.whatsapp}
                      value={shopForm.whatsapp}
                      onChange={(e) => setShopForm({ ...shopForm, whatsapp: e.target.value })}
                      placeholder="e.g. 9876543210"
                      className="w-full px-3.5 py-2.5 border border-[#c7dbd1] rounded-lg font-normal font-mono text-[#0f261f] focus:border-[#0b6b4f] focus:outline-none"
                    />
                  </label>

                  <label className="space-y-1.5 text-sm font-semibold text-[#072e23]">
                    Opening Hours
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.hours}
                      value={shopForm.hours}
                      onChange={(e) => setShopForm({ ...shopForm, hours: e.target.value })}
                      placeholder="8 AM to 10 PM"
                      className="w-full px-3.5 py-2.5 border border-[#c7dbd1] rounded-lg font-normal text-[#0f261f] focus:border-[#0b6b4f] focus:outline-none"
                    />
                  </label>

                  <label className="space-y-1.5 text-sm font-semibold text-[#072e23]">
                    GSTIN
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.gst}
                      value={shopForm.gst}
                      onChange={(e) => setShopForm({ ...shopForm, gst: e.target.value })}
                      className="w-full px-3.5 py-2.5 border border-[#c7dbd1] rounded-lg font-normal font-mono text-[#0f261f] focus:border-[#0b6b4f] focus:outline-none"
                    />
                  </label>

                  <label className="space-y-1.5 text-sm font-semibold text-[#072e23]">
                    Pharmacist Name
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.pharmacist}
                      value={shopForm.pharmacist}
                      onChange={(e) => setShopForm({ ...shopForm, pharmacist: e.target.value })}
                      className="w-full px-3.5 py-2.5 border border-[#c7dbd1] rounded-lg font-normal text-[#0f261f] focus:border-[#0b6b4f] focus:outline-none"
                    />
                  </label>

                  <label className="space-y-1.5 text-sm font-semibold text-[#072e23]">
                    Registration Number
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.regno}
                      value={shopForm.regno}
                      onChange={(e) => setShopForm({ ...shopForm, regno: e.target.value })}
                      className="w-full px-3.5 py-2.5 border border-[#c7dbd1] rounded-lg font-normal font-mono text-[#0f261f] focus:border-[#0b6b4f] focus:outline-none"
                    />
                  </label>

                  <label className="space-y-1.5 text-sm font-semibold text-[#072e23] sm:col-span-2">
                    Drug Licence Numbers (Form 20 / Form 21)
                    <textarea
                      rows={3}
                      maxLength={FIELD_LIMITS.licences}
                      value={shopForm.licences}
                      onChange={(e) => setShopForm({ ...shopForm, licences: e.target.value })}
                      className="w-full px-3.5 py-2.5 border border-[#c7dbd1] rounded-lg font-normal font-mono text-sm text-[#0f261f] focus:border-[#0b6b4f] focus:outline-none"
                    />
                  </label>
                </div>

                {/* Pharmacist Photo */}
                <div className="border-t border-[#ebf2ee] pt-6 flex flex-col sm:flex-row sm:items-center gap-5">
                  {pharmacistPhoto ? (
                    <img
                      src={pharmacistPhoto}
                      alt="Uploaded pharmacist portrait"
                      className="w-20 h-24 object-cover rounded-lg border border-[#d4e4dc] shrink-0"
                    />
                  ) : (
                    <div className="w-20 h-24 rounded-lg bg-[#e8f2ed] border border-[#d4e4dc] flex items-center justify-center text-[#0b6b4f] shrink-0">
                      <UserRound className="w-7 h-7" />
                    </div>
                  )}
                  <div className="space-y-2">
                    <p className="text-sm font-semibold text-[#072e23]">Pharmacist Photo</p>
                    <p className="text-xs text-[#466159]">
                      Automatically resized for fast loading. Shown publicly only when consent below is checked.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => photoInputRef.current?.click()}
                        className="px-3.5 py-1.5 border border-[#c7dbd1] hover:border-[#0b6b4f] text-sm font-semibold rounded-lg cursor-pointer"
                      >
                        {pharmacistPhoto ? 'Replace Photo' : 'Upload Photo'}
                      </button>
                      {pharmacistPhoto && (
                        <button
                          type="button"
                          onClick={() =>
                            void onRemovePhoto()
                              .then(() => onNotify('Photo removed.'))
                              .catch(() => onNotify('Could not remove photo.', 'error'))
                          }
                          className="px-3.5 py-1.5 text-sm font-semibold text-[#c2242f] hover:bg-[#fdf0f1] rounded-lg cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                      <input
                        ref={photoInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => void handlePhotoChange(e)}
                      />
                    </div>
                  </div>
                </div>

                {/* Display Toggles */}
                <div className="border-t border-[#ebf2ee] pt-6 space-y-3">
                  <label className="flex items-center gap-3 text-sm text-[#0f261f] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={shopForm.consent}
                      onChange={(e) => setShopForm({ ...shopForm, consent: e.target.checked })}
                      className="w-4 h-4 accent-[#0b6b4f]"
                    />
                    The pharmacist has agreed to display their photo publicly
                  </label>

                  <label className="flex items-center gap-3 text-sm text-[#0f261f] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={shopForm.hospital}
                      onChange={(e) => setShopForm({ ...shopForm, hospital: e.target.checked })}
                      className="w-4 h-4 accent-[#0b6b4f]"
                    />
                    Hospital pharmacy mode (display PTR purchase &amp; PTC patient rates)
                  </label>

                  <label className="flex items-center gap-3 text-sm text-[#0f261f] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={shopForm.demo}
                      onChange={(e) => setShopForm({ ...shopForm, demo: e.target.checked })}
                      className="w-4 h-4 accent-[#0b6b4f]"
                    />
                    Show the sample information notice banner on the storefront
                  </label>
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={savingShop}
                    className="px-6 py-2.5 bg-[#0b6b4f] hover:bg-[#08563f] disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    {savingShop
                      ? 'Saving…'
                      : isAdmin
                        ? 'Save Shop Details Live'
                        : 'Save to Local Draft'}
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* TAB: QR POSTER */}
          {tab === 'qr' && (
            <section className="space-y-4">
              <div>
                <h1 className="text-2xl font-bold text-[#072e23]">Printable QR Code Poster</h1>
                <p className="text-sm text-[#466159] mt-0.5">
                  Place this poster at your counter so customers can scan and check live medicine stock.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-5 bg-white border border-[#d4e4dc] rounded-2xl p-6 space-y-5">
                  <label className="block space-y-1.5 text-sm font-semibold text-[#072e23]">
                    Storefront Website URL
                    <input
                      type="url"
                      value={qrUrl}
                      onChange={(e) => setQrUrl(e.target.value)}
                      placeholder="https://yourshop.in"
                      className="w-full px-3.5 py-2.5 border border-[#c7dbd1] rounded-lg font-normal font-mono text-sm focus:border-[#0b6b4f] focus:outline-none"
                    />
                  </label>
                  {qrError && <p className="text-xs text-[#c2242f]">{qrError}</p>}

                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      disabled={!qrSvg}
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0b6b4f] hover:bg-[#08563f] disabled:opacity-50 text-white text-sm font-semibold rounded-lg cursor-pointer"
                    >
                      <Printer className="w-4 h-4" aria-hidden="true" />
                      Print Poster
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadQrSvg}
                      disabled={!qrSvg}
                      className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#c7dbd1] hover:border-[#0b6b4f] disabled:opacity-50 text-[#0f261f] text-sm font-semibold rounded-lg cursor-pointer"
                    >
                      <Download className="w-4 h-4" aria-hidden="true" />
                      Download SVG
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-7 flex justify-center">
                  <div
                    id="qr-poster"
                    className="w-full max-w-[380px] bg-white border-[6px] border-[#0b6b4f] rounded-3xl p-8 text-center space-y-4"
                  >
                    <div className="flex items-center justify-center gap-2">
                      <MedicalCross className="w-6 h-6 shrink-0" />
                      <h2 className="text-2xl font-bold text-[#072e23] leading-tight">
                        {shop.name}
                      </h2>
                    </div>
                    <p className="text-sm font-medium text-[#466159]">
                      Scan to search medicines, stock availability &amp; shop details
                    </p>
                    {qrSvg ? (
                      <div
                        className="w-60 h-60 mx-auto"
                        aria-label="QR code preview"
                        // Generated deterministically from validated URL using our local SVG builder
                        dangerouslySetInnerHTML={{ __html: qrSvg }}
                      />
                    ) : (
                      <div className="w-60 h-60 mx-auto border border-dashed border-[#c7dbd1] rounded-xl flex items-center justify-center text-xs text-[#466159] px-4">
                        Enter a valid https:// URL to preview QR code
                      </div>
                    )}
                    <div className="border-t border-[#ebf2ee] pt-3 space-y-1 text-xs text-[#466159]">
                      {qrUrl && (
                        <p className="font-mono break-all text-[#072e23]">{qrUrl}</p>
                      )}
                      {shop.phone && <p className="font-mono">Phone: {shop.phone}</p>}
                      {shop.hours && <p>{shop.hours}</p>}
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* TAB: EXPORT & BACKUP */}
          {tab === 'export' && (
            <section className="space-y-4">
              <div>
                <h1 className="text-2xl font-bold text-[#072e23]">Export Standalone Websites &amp; Backups</h1>
                <p className="text-sm text-[#466159] mt-0.5">
                  Download self-contained HTML files ready to upload to any web hosting, or export your stock data as CSV/JSON.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white border border-[#d4e4dc] rounded-2xl p-6 flex flex-col justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-bold text-[#072e23]">Public Website (HTML)</h2>
                    <p className="text-sm text-[#466159] mt-1 leading-relaxed">
                      Single self-contained <code className="font-mono text-xs">medical-store.html</code> file embedded with all current shop details, licences, photo, and {medicines.length} medicines.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadStorefront}
                    className="self-start inline-flex items-center gap-2 px-5 py-2.5 bg-[#0b6b4f] hover:bg-[#08563f] text-white text-sm font-semibold rounded-lg cursor-pointer"
                  >
                    <FileCode2 className="w-4 h-4" aria-hidden="true" />
                    Download medical-store.html
                  </button>
                </div>

                <div className="bg-white border border-[#d4e4dc] rounded-2xl p-6 flex flex-col justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-bold text-[#072e23]">Offline Owner Panel (HTML)</h2>
                    <p className="text-sm text-[#466159] mt-1 leading-relaxed">
                      Portable <code className="font-mono text-xs">medical-store-admin.html</code> pre-loaded with your current inventory and printable QR poster for offline editing.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadAdmin}
                    className="self-start inline-flex items-center gap-2 px-5 py-2.5 border border-[#0b6b4f] text-[#0b6b4f] hover:bg-[#e8f3ee] text-sm font-semibold rounded-lg cursor-pointer"
                  >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    Download admin.html
                  </button>
                </div>

                <div className="bg-white border border-[#d4e4dc] rounded-2xl p-6 flex flex-col justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-bold text-[#072e23]">Stock Spreadsheet (CSV)</h2>
                    <p className="text-sm text-[#466159] mt-1 leading-relaxed">
                      UTF-8 CSV file compatible with Excel and Google Sheets using your exact columns (Medicine, Salt, Brand, Company, Use, Quantity, MRP, PTR, PTC, Rx).
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleDownloadCsv}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-[#072e23] hover:bg-[#0b6b4f] text-white text-sm font-semibold rounded-lg cursor-pointer"
                    >
                      <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
                      Download CSV
                    </button>
                    <button
                      type="button"
                      onClick={() => csvInputRef.current?.click()}
                      className="inline-flex items-center gap-2 px-4 py-2 border border-[#c7dbd1] hover:border-[#0b6b4f] text-sm font-semibold rounded-lg cursor-pointer"
                    >
                      <Upload className="w-4 h-4" aria-hidden="true" />
                      Import CSV
                    </button>
                  </div>
                </div>

                <div className="bg-white border border-[#d4e4dc] rounded-2xl p-6 flex flex-col justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-bold text-[#072e23]">Full Backup (JSON)</h2>
                    <p className="text-sm text-[#466159] mt-1 leading-relaxed">
                      Export or restore complete shop details, settings, and medicine inventory in one JSON file.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleDownloadJson}
                      className="inline-flex items-center gap-2 px-4 py-2 border border-[#c7dbd1] hover:border-[#0b6b4f] text-sm font-semibold rounded-lg cursor-pointer"
                    >
                      <Download className="w-4 h-4" aria-hidden="true" />
                      Export JSON
                    </button>
                    <button
                      type="button"
                      onClick={() => jsonInputRef.current?.click()}
                      className="inline-flex items-center gap-2 px-4 py-2 border border-[#c7dbd1] hover:border-[#0b6b4f] text-sm font-semibold rounded-lg cursor-pointer"
                    >
                      <Upload className="w-4 h-4" aria-hidden="true" />
                      Restore JSON
                    </button>
                    <input
                      ref={jsonInputRef}
                      type="file"
                      accept=".json,application/json"
                      className="hidden"
                      onChange={(e) => void handleJsonImport(e)}
                    />
                  </div>
                </div>
              </div>
            </section>
          )}
        </main>
      </div>

      {/* Add / Edit Medicine Modal */}
      {editingMed && (
        <div
          className="fixed inset-0 z-50 bg-[#072e23]/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="med-modal-title"
        >
          <div className="bg-white rounded-2xl border border-[#d4e4dc] max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8">
            <div className="flex items-center justify-between gap-4 mb-5">
              <h2 id="med-modal-title" className="text-xl font-bold text-[#072e23]">
                {medicines.some((m) => m.id === editingMed.id) ? 'Edit Medicine' : 'Add Medicine'}
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setEditingMed(null)}
                className="p-1.5 text-[#466159] hover:text-[#072e23] rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleMedSave(e)} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1 text-sm font-semibold text-[#072e23]">
                Medicine Name *
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.medName}
                  value={editingMed.name}
                  onChange={(e) => setEditingMed({ ...editingMed, name: e.target.value })}
                  placeholder="e.g. Paracetamol 500"
                  className="w-full px-3 py-2 border border-[#c7dbd1] rounded-lg font-normal focus:border-[#0b6b4f] focus:outline-none"
                />
              </label>

              <label className="space-y-1 text-sm font-semibold text-[#072e23]">
                Salt / Generic
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.generic}
                  value={editingMed.generic}
                  onChange={(e) => setEditingMed({ ...editingMed, generic: e.target.value })}
                  placeholder="e.g. Paracetamol"
                  className="w-full px-3 py-2 border border-[#c7dbd1] rounded-lg font-normal focus:border-[#0b6b4f] focus:outline-none"
                />
              </label>

              <label className="space-y-1 text-sm font-semibold text-[#072e23]">
                Brand
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.brand}
                  value={editingMed.brand}
                  onChange={(e) => setEditingMed({ ...editingMed, brand: e.target.value })}
                  className="w-full px-3 py-2 border border-[#c7dbd1] rounded-lg font-normal focus:border-[#0b6b4f] focus:outline-none"
                />
              </label>

              <label className="space-y-1 text-sm font-semibold text-[#072e23]">
                Company / Maker
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.maker}
                  value={editingMed.maker}
                  onChange={(e) => setEditingMed({ ...editingMed, maker: e.target.value })}
                  className="w-full px-3 py-2 border border-[#c7dbd1] rounded-lg font-normal focus:border-[#0b6b4f] focus:outline-none"
                />
              </label>

              <label className="space-y-1 text-sm font-semibold text-[#072e23] sm:col-span-2">
                General Use
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.use}
                  value={editingMed.use}
                  onChange={(e) => setEditingMed({ ...editingMed, use: e.target.value })}
                  placeholder="e.g. Fever and mild pain"
                  className="w-full px-3 py-2 border border-[#c7dbd1] rounded-lg font-normal focus:border-[#0b6b4f] focus:outline-none"
                />
              </label>

              <label className="space-y-1 text-sm font-semibold text-[#072e23]">
                Quantity
                <input
                  type="number"
                  min={0}
                  max={FIELD_LIMITS.maxQty}
                  value={editingMed.qty}
                  onChange={(e) =>
                    setEditingMed({ ...editingMed, qty: normalizeQty(e.target.value) })
                  }
                  className="w-full px-3 py-2 border border-[#c7dbd1] rounded-lg font-normal font-mono tabular-nums focus:border-[#0b6b4f] focus:outline-none"
                />
              </label>

              <label className="space-y-1 text-sm font-semibold text-[#072e23]">
                Prescription Required (Rx)
                <select
                  value={editingMed.rx}
                  onChange={(e) =>
                    setEditingMed({ ...editingMed, rx: e.target.value as RxStatus })
                  }
                  className="w-full px-3 py-2 border border-[#c7dbd1] rounded-lg font-normal bg-white focus:border-[#0b6b4f] focus:outline-none"
                >
                  <option value="No">No</option>
                  <option value="Yes">Yes</option>
                </select>
              </label>

              <label className="space-y-1 text-sm font-semibold text-[#072e23]">
                MRP (₹)
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.price}
                  value={editingMed.mrp}
                  onChange={(e) => setEditingMed({ ...editingMed, mrp: e.target.value })}
                  placeholder="e.g. 25.00"
                  className="w-full px-3 py-2 border border-[#c7dbd1] rounded-lg font-normal font-mono tabular-nums focus:border-[#0b6b4f] focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 text-sm font-semibold text-[#072e23]">
                  PTR (₹)
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.price}
                    value={editingMed.ptr}
                    onChange={(e) => setEditingMed({ ...editingMed, ptr: e.target.value })}
                    className="w-full px-3 py-2 border border-[#c7dbd1] rounded-lg font-normal font-mono tabular-nums focus:border-[#0b6b4f] focus:outline-none"
                  />
                </label>
                <label className="space-y-1 text-sm font-semibold text-[#072e23]">
                  PTC (₹)
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.price}
                    value={editingMed.ptc}
                    onChange={(e) => setEditingMed({ ...editingMed, ptc: e.target.value })}
                    className="w-full px-3 py-2 border border-[#c7dbd1] rounded-lg font-normal font-mono tabular-nums focus:border-[#0b6b4f] focus:outline-none"
                  />
                </label>
              </div>

              <div className="sm:col-span-2 flex items-center justify-end gap-3 pt-4 border-t border-[#ebf2ee]">
                <button
                  type="button"
                  onClick={() => setEditingMed(null)}
                  className="px-4 py-2 border border-[#c7dbd1] text-sm font-semibold rounded-lg hover:border-[#0b6b4f] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingMed}
                  className="px-5 py-2 bg-[#0b6b4f] hover:bg-[#08563f] disabled:opacity-60 text-white text-sm font-semibold rounded-lg cursor-pointer"
                >
                  {savingMed ? 'Saving…' : 'Save Medicine'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
