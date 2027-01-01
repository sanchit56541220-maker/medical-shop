import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Lock,
  LockOpen,
  MessageCircle,
  Phone,
  Search,
  UserRound,
  X,
} from 'lucide-react';
import {
  MEDICINES_DATA,
  SHOP_DATA,
  TERMS_ITEMS,
  type MedicineRecord,
} from './data/catalog';
import { auth, signInWithGoogle, signOutAccount } from './lib/firebase';
import {
  checkIsAdminUser,
  deleteMedicineDoc,
  fetchMedicinesOnce,
  replaceAllMedicines,
  updateMedicineQuantity,
  upsertMedicine,
} from './services/storeService';
import {
  DEFAULT_SHOP,
  type MedicineRecord as CloudMedicineRecord,
  type ShopDetails as CloudShopDetails,
} from './types/store';
import { MedicalCross } from './components/MedicalCross';
import {
  ManageStockModal,
  type MedicineFormValues,
} from './components/ManageStockModal';
import { AdminLockModal } from './components/AdminLockModal';

type StockFilter = 'all' | 'in' | 'out' | 'rx';

const INITIAL_VISIBLE_MEDS = 4;
const LOAD_MORE_STEP = 4;
const LOCAL_CATALOG_KEY = 'gupta_medical_catalog_v1';

const BUILT_IN_BY_ID = new Map(MEDICINES_DATA.map((m) => [m.id, m]));
const HERO_SLIDES = MEDICINES_DATA.filter((m) => Boolean(m.image)).map((m) => ({
  id: m.id,
  name: m.name,
  image: m.image as string,
}));

function cleanDigits(value: string): string {
  return value.replace(/\D/g, '');
}

function makeMedicineId(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  const suffix = Date.now().toString(36).slice(-5);
  return `${slug || 'med'}-${suffix}`;
}

function formatNowLabel(): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date());
  } catch {
    return 'Just now';
  }
}

function hydrateMedicine(raw: Partial<MedicineRecord> & { id: string }): MedicineRecord {
  const builtIn = BUILT_IN_BY_ID.get(raw.id);
  return {
    id: raw.id,
    name: String(raw.name ?? builtIn?.name ?? 'Medicine'),
    generic: String(raw.generic ?? builtIn?.generic ?? ''),
    brand: String(raw.brand ?? builtIn?.brand ?? ''),
    maker: String(raw.maker ?? builtIn?.maker ?? ''),
    use: String(raw.use ?? builtIn?.use ?? ''),
    packSize: String(raw.packSize ?? builtIn?.packSize ?? 'Standard pack'),
    qty: Math.max(0, Math.floor(Number(raw.qty ?? 0))),
    mrp: String(raw.mrp ?? builtIn?.mrp ?? '0'),
    costPrice: String(raw.costPrice ?? builtIn?.costPrice ?? '').trim(),
    sellingPrice: String(raw.sellingPrice ?? builtIn?.sellingPrice ?? '').trim(),
    rx: raw.rx === 'Yes' ? 'Yes' : 'No',
    // Always re-attach fresh Vite-bundled image by ID so rebuilds never break URLs
    image: builtIn?.image,
    artKey: raw.artKey ?? builtIn?.artKey ?? 'metformin',
  };
}

function loadLocalCatalog(): { medicines: MedicineRecord[]; updatedLabel: string } {
  try {
    const raw = localStorage.getItem(LOCAL_CATALOG_KEY);
    if (!raw) return { medicines: MEDICINES_DATA, updatedLabel: SHOP_DATA.updatedLabel };
    const parsed = JSON.parse(raw) as {
      medicines?: Array<Partial<MedicineRecord> & { id: string }>;
      updatedLabel?: string;
    };
    if (!Array.isArray(parsed.medicines)) {
      return { medicines: MEDICINES_DATA, updatedLabel: SHOP_DATA.updatedLabel };
    }
    return {
      medicines: parsed.medicines
        .filter((m) => m && typeof m.id === 'string' && typeof m.name === 'string')
        .map((m) => hydrateMedicine(m)),
      updatedLabel:
        typeof parsed.updatedLabel === 'string' && parsed.updatedLabel
          ? parsed.updatedLabel
          : SHOP_DATA.updatedLabel,
    };
  } catch {
    return { medicines: MEDICINES_DATA, updatedLabel: SHOP_DATA.updatedLabel };
  }
}

function saveLocalCatalog(medicines: MedicineRecord[], updatedLabel: string): void {
  try {
    // Strip Vite-bundled image paths before caching locally
    const serializable = medicines.map(({ image: _image, ...rest }) => rest);
    localStorage.setItem(
      LOCAL_CATALOG_KEY,
      JSON.stringify({ medicines: serializable, updatedLabel }),
    );
  } catch {
    // Ignore storage quota errors
  }
}

function toCloudMedicine(med: MedicineRecord): CloudMedicineRecord {
  return {
    id: med.id,
    name: med.name,
    generic: med.generic,
    brand: med.brand,
    maker: med.maker,
    use: med.use,
    qty: med.qty,
    mrp: med.mrp,
    ptr: med.costPrice ?? '',
    ptc: med.sellingPrice ?? '',
    rx: med.rx,
  };
}

function toCloudShopFallback(): CloudShopDetails {
  return {
    ...DEFAULT_SHOP,
    name: SHOP_DATA.name,
    owner: SHOP_DATA.owner,
    address: SHOP_DATA.address,
    phone: SHOP_DATA.phone,
    whatsapp: SHOP_DATA.whatsapp,
    hours: SHOP_DATA.hours,
    gst: SHOP_DATA.gst,
    licences: SHOP_DATA.licences,
    pharmacist: SHOP_DATA.pharmacist,
    regno: SHOP_DATA.regno,
    demo: false,
  };
}

export default function App() {
  const initialLocal = useMemo(() => loadLocalCatalog(), []);
  const [medicines, setMedicines] = useState<MedicineRecord[]>(initialLocal.medicines);
  const [updatedLabel, setUpdatedLabel] = useState<string>(initialLocal.updatedLabel);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<StockFilter>('all');
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_MEDS);
  const [manageOpen, setManageOpen] = useState(false);
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [adminLockOpen, setAdminLockOpen] = useState(false);
  const [adminLockMode, setAdminLockMode] = useState<'auto' | 'generate'>('auto');

  const [authUser, setAuthUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const qtyTimersRef = useRef<Record<string, number>>({});
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [heroSlideIdx, setHeroSlideIdx] = useState(0);

  useEffect(() => {
    if (HERO_SLIDES.length <= 1 || adminLockOpen || manageOpen) return;
    const intervalId = window.setInterval(() => {
      setHeroSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 3200);
    return () => window.clearInterval(intervalId);
  }, [adminLockOpen, manageOpen]);

  const focusMedicineSearch = () => {
    document
      .getElementById('medicines')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.setTimeout(() => {
      searchInputRef.current?.focus({ preventScroll: true });
    }, 320);
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      if (user) {
        const admin = await checkIsAdminUser(user);
        setIsAdmin(admin);
      } else {
        setIsAdmin(false);
      }
    });
    return () => unsub();
  }, []);

  // Load latest cloud-synced medicines once on mount when available
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const cloudMeds = await fetchMedicinesOnce();
        if (!active || cloudMeds.length === 0) return;
        const localMeta = new Map(loadLocalCatalog().medicines.map((m) => [m.id, m]));
        const merged = cloudMeds
          .map((cm) => {
            const local = localMeta.get(cm.id);
            return hydrateMedicine({
              ...cm,
              costPrice: cm.ptr || local?.costPrice || '',
              sellingPrice: cm.ptc || local?.sellingPrice || '',
              packSize: local?.packSize,
              artKey: local?.artKey,
            });
          })
          .sort((a, b) => a.name.localeCompare(b.name));
        setMedicines(merged);
      } catch {
        // Offline or Firestore unreachable — fall back quietly to local catalog
      }
    })();
    return () => {
      active = false;
      Object.values(qtyTimersRef.current).forEach((timerId) => window.clearTimeout(timerId));
    };
  }, []);

  const persistMedicines = (next: MedicineRecord[]) => {
    const label = formatNowLabel();
    setMedicines(next);
    setUpdatedLabel(label);
    saveLocalCatalog(next, label);
  };

  const handleSignIn = async () => {
    setSyncError(null);
    setSyncMessage(null);
    try {
      const user = await signInWithGoogle();
      const admin = await checkIsAdminUser(user);
      setAuthUser(user);
      setIsAdmin(admin);
      if (admin) {
        setSyncMessage('Signed in. Live cloud sync is now enabled.');
      } else {
        setSyncError('This account can manage stock locally only (not the store admin email).');
      }
    } catch {
      setSyncError(
        'Google Sign-In could not open on this domain. Changes still save safely on this device.',
      );
    }
  };

  const handleSignOut = async () => {
    setSyncError(null);
    setSyncMessage(null);
    await signOutAccount();
    setAuthUser(null);
    setIsAdmin(false);
  };

  const handleSyncAllToCloud = async () => {
    if (!authUser || !isAdmin) return;
    setSyncing(true);
    setSyncError(null);
    setSyncMessage(null);
    try {
      await replaceAllMedicines(
        medicines.map(toCloudMedicine),
        authUser.uid,
        toCloudShopFallback(),
      );
      setSyncMessage(`Synced all ${medicines.length} medicines to live cloud store.`);
    } catch {
      setSyncError('Cloud sync failed. Please check your connection and try again.');
    } finally {
      setSyncing(false);
    }
  };

  const handleSaveMedicine = async (values: MedicineFormValues) => {
    setSyncError(null);
    setSyncMessage(null);
    const id = values.id || makeMedicineId(values.name);
    const existing = medicines.find((m) => m.id === id);
    const saved = hydrateMedicine({
      ...existing,
      ...values,
      id,
    });
    const next = existing
      ? medicines.map((m) => (m.id === id ? saved : m))
      : [saved, ...medicines];
    persistMedicines(next);

    if (authUser && isAdmin) {
      setSyncing(true);
      try {
        await upsertMedicine(toCloudMedicine(saved), authUser.uid, toCloudShopFallback());
        setSyncMessage(existing ? `Updated "${saved.name}" live.` : `Added "${saved.name}" live.`);
      } catch {
        setSyncError('Saved on this device, but cloud sync failed.');
      } finally {
        setSyncing(false);
      }
    }
  };

  const handleUpdateQty = (id: string, qty: number) => {
    const safeQty = Math.max(0, Math.floor(qty));
    const next = medicines.map((m) => (m.id === id ? { ...m, qty: safeQty } : m));
    persistMedicines(next);

    if (authUser && isAdmin) {
      const prevTimer = qtyTimersRef.current[id];
      if (prevTimer) window.clearTimeout(prevTimer);
      qtyTimersRef.current[id] = window.setTimeout(async () => {
        try {
          await updateMedicineQuantity(id, safeQty);
        } catch {
          setSyncError('Quantity saved on this device, but cloud update failed.');
        }
      }, 450);
    }
  };

  const handleToggleRx = async (id: string) => {
    const target = medicines.find((m) => m.id === id);
    if (!target) return;
    const updated: MedicineRecord = {
      ...target,
      rx: target.rx === 'Yes' ? 'No' : 'Yes',
    };
    persistMedicines(medicines.map((m) => (m.id === id ? updated : m)));

    if (authUser && isAdmin) {
      try {
        await upsertMedicine(toCloudMedicine(updated), authUser.uid, toCloudShopFallback());
      } catch {
        setSyncError('Updated locally, but cloud sync failed.');
      }
    }
  };

  const handleDeleteMedicine = async (id: string) => {
    setSyncError(null);
    setSyncMessage(null);
    const removed = medicines.find((m) => m.id === id);
    const next = medicines.filter((m) => m.id !== id);
    persistMedicines(next);

    if (authUser && isAdmin) {
      try {
        await deleteMedicineDoc(id);
        if (removed) setSyncMessage(`Removed "${removed.name}" live.`);
      } catch {
        setSyncError('Removed on this device, but cloud delete failed.');
      }
    }
  };

  const handleResetDefaults = async () => {
    setSyncError(null);
    setSyncMessage(null);
    persistMedicines(MEDICINES_DATA);
    if (authUser && isAdmin) {
      setSyncing(true);
      try {
        await replaceAllMedicines(
          MEDICINES_DATA.map(toCloudMedicine),
          authUser.uid,
          toCloudShopFallback(),
        );
        setSyncMessage('Reset live cloud store to default 12 medicines.');
      } catch {
        setSyncError('Reset locally, but cloud sync failed.');
      } finally {
        setSyncing(false);
      }
    }
  };

  const shop = SHOP_DATA;

  const phoneDigits = cleanDigits(shop.phone);
  const waDigits = cleanDigits(shop.whatsapp);
  const waUrl = waDigits
    ? `https://wa.me/${waDigits.length === 10 ? `91${waDigits}` : waDigits}`
    : '';

  const inStockTotal = useMemo(
    () => medicines.filter((m) => m.qty > 0).length,
    [medicines],
  );
  const outOfStockTotal = useMemo(
    () => medicines.filter((m) => m.qty <= 0).length,
    [medicines],
  );
  const rxTotal = useMemo(
    () => medicines.filter((m) => m.rx === 'Yes').length,
    [medicines],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return medicines.filter((med) => {
      if (filter === 'in' && med.qty <= 0) return false;
      if (filter === 'out' && med.qty > 0) return false;
      if (filter === 'rx' && med.rx !== 'Yes') return false;
      if (!q) return true;
      const hay = `${med.name} ${med.generic} ${med.brand} ${med.maker} ${med.use}`.toLowerCase();
      return hay.includes(q);
    });
  }, [medicines, query, filter]);

  const visibleMedicines = useMemo(
    () => filtered.slice(0, visibleCount),
    [filtered, visibleCount],
  );
  const remainingCount = Math.max(0, filtered.length - visibleMedicines.length);

  return (
    <div className="min-h-screen flex flex-col bg-[#f2f7f4] text-[#0f261f]">
      {/* Clean 3-zone Top Navigation (Customer-only — no Owner Panel) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#d4e4dc]">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
          <a
            href="#top"
            className="flex items-center gap-2 text-[15px] sm:text-lg font-bold tracking-tight text-[#072e23] whitespace-nowrap shrink-0"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            <MedicalCross className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
            <span>{shop.name}</span>
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex gap-7 items-center text-xs sm:text-sm font-medium text-[#466159]"
          >
            <a
              href="#medicines"
              className="hover:text-[#072e23] transition-colors whitespace-nowrap shrink-0"
            >
              Medicines
            </a>
            <a
              href="#shop-details"
              className="hover:text-[#072e23] transition-colors whitespace-nowrap shrink-0"
            >
              Shop Details
            </a>
            <a
              href="#contact"
              className="hover:text-[#072e23] transition-colors whitespace-nowrap shrink-0"
            >
              Contact
            </a>
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <section
        id="top"
        className="relative bg-[#072e23] text-white pt-9 sm:pt-18 overflow-hidden"
      >
        {/* Auto-changing medicine photo slideshow behind the dark green hero overlay */}
        {HERO_SLIDES.length > 0 && (
          <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
            {HERO_SLIDES.map((slide, idx) => {
              const isActive = idx === heroSlideIdx;
              return (
                <img
                  key={slide.id}
                  src={slide.image}
                  alt=""
                  className={`absolute inset-0 w-full h-full object-cover object-center transition-all duration-1000 ease-in-out ${
                    isActive
                      ? 'opacity-45 sm:opacity-55 scale-[1.03]'
                      : 'opacity-0 scale-100'
                  }`}
                />
              );
            })}
            <div className="absolute inset-0 bg-gradient-to-r from-[#072e23]/94 via-[#072e23]/78 to-[#072e23]/48" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#072e23]/90 via-transparent to-[#072e23]/45" />
          </div>
        )}

        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-8 pb-7 sm:pb-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-2xl flex flex-col justify-center">
              <p className="text-xs sm:text-sm text-[#a6d4bf] mb-2 sm:mb-3">
                {shop.hours}
                <span aria-hidden="true"> · </span>
                <span>Main Market Road</span>
              </p>
              <h1 className="text-[clamp(1.65rem,4.4vw,3.3rem)] font-bold leading-[1.15] tracking-[-0.02em] text-white mb-3 sm:mb-4 drop-shadow-xs">
                {shop.name}
              </h1>
              <p className="text-[13.5px] sm:text-base text-[#d8ece3] leading-relaxed max-w-xl mb-6 sm:mb-7">
                Check medicine availability, salt composition, general use, and complete store details before visiting the counter.
              </p>
              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={focusMedicineSearch}
                  className="inline-flex items-center gap-2 px-4 sm:px-6 py-2.5 sm:py-3 bg-[#d92d38] hover:bg-[#be222c] text-white font-semibold text-[13px] sm:text-sm rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Search className="w-4 h-4" aria-hidden="true" />
                  Search Medicines
                </button>
                <a
                  href="#shop-details"
                  className="px-4 sm:px-6 py-2.5 sm:py-3 border border-white/40 hover:border-white/75 bg-[#072e23]/35 text-white font-semibold text-[13px] sm:text-sm rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Shop Details
                </a>
              </div>
            </div>

            {HERO_SLIDES.length > 0 && (
              <div className="flex flex-col items-start md:items-end gap-2 shrink-0">
                <p className="text-[11.5px] sm:text-xs font-medium text-[#cbe3d8] bg-[#072e23]/65 backdrop-blur-[2px] px-3 py-1 rounded-md border border-white/15">
                  {HERO_SLIDES[heroSlideIdx]?.name}
                </p>
                <div className="flex items-center gap-1.5" role="tablist" aria-label="Featured medicine slides">
                  {HERO_SLIDES.map((slide, idx) => (
                    <button
                      key={slide.id}
                      type="button"
                      role="tab"
                      aria-selected={idx === heroSlideIdx}
                      aria-label={`Show ${slide.name}`}
                      onClick={() => setHeroSlideIdx(idx)}
                      className={`h-1.5 rounded-full transition-all cursor-pointer ${
                        idx === heroSlideIdx
                          ? 'w-5 bg-[#5ee0a8]'
                          : 'w-1.5 bg-white/45 hover:bg-white/75'
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Continuous ECG heartbeat line */}
        <svg
          className="relative z-10 w-full h-10 sm:h-14 block"
          viewBox="0 0 1400 56"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M0 32H380l18-18 22 36 22-46 22 28H880l18-18 22 36 22-46 22 28H1400"
            fill="none"
            stroke="rgba(94,224,168,0.22)"
            strokeWidth="2"
          />
          <path
            className="ecg-trace"
            d="M0 32H380l18-18 22 36 22-46 22 28H880l18-18 22 36 22-46 22 28H1400"
            fill="none"
            stroke="#5ee0a8"
            strokeWidth="2.5"
          />
        </svg>
      </section>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-8 sm:py-14 space-y-12 sm:space-y-18">
        {/* Medicines Catalog */}
        <section id="medicines" className="scroll-mt-18">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4 sm:mb-5">
            <div>
              <h2 className="text-[20px] sm:text-3xl font-bold text-[#072e23] tracking-tight">
                Medicines
              </h2>
              <p className="text-[12.5px] sm:text-sm text-[#466159] mt-0.5 tabular-nums">
                {`Showing ${visibleMedicines.length} of ${filtered.length} · ${inStockTotal} of ${medicines.length} in stock · Updated ${updatedLabel}`}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                if (adminUnlocked) {
                  setManageOpen(true);
                } else {
                  setAdminLockMode('auto');
                  setAdminLockOpen(true);
                }
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 text-white text-[12.5px] sm:text-sm font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs ${
                adminUnlocked
                  ? 'bg-[#0b6b4f] hover:bg-[#08563f]'
                  : 'bg-[#072e23] hover:bg-[#0b4736]'
              }`}
            >
              {adminUnlocked ? (
                <>
                  <LockOpen className="w-4 h-4 text-[#93f0c8]" aria-hidden="true" />
                  Admin Panel
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" aria-hidden="true" />
                  Admin Lock
                </>
              )}
            </button>
          </div>

          <div
            role="tablist"
            aria-label="Filter medicines by stock status"
            className="flex flex-wrap items-center gap-2 sm:gap-2.5 mb-5"
          >
            {(
              [
                {
                  key: 'all',
                  label: 'All',
                  count: medicines.length,
                  dot: 'bg-[#072e23]',
                  active: 'bg-[#072e23] border-[#072e23] text-white shadow-sm',
                },
                {
                  key: 'in',
                  label: 'In Stock',
                  count: inStockTotal,
                  dot: 'bg-[#0b6b4f]',
                  active: 'bg-[#0b6b4f] border-[#0b6b4f] text-white shadow-sm',
                },
                {
                  key: 'out',
                  label: 'Out of Stock',
                  count: outOfStockTotal,
                  dot: 'bg-[#c2242f]',
                  active: 'bg-[#c2242f] border-[#c2242f] text-white shadow-sm',
                },
                {
                  key: 'rx',
                  label: 'Rx Required',
                  count: rxTotal,
                  dot: 'bg-[#b36b00]',
                  active: 'bg-[#9a5c00] border-[#9a5c00] text-white shadow-sm',
                },
              ] as const
            ).map((item) => {
              const isActive = filter === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    setFilter(item.key);
                    setVisibleCount(INITIAL_VISIBLE_MEDS);
                  }}
                  className={`inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 sm:py-2.5 text-[12.5px] sm:text-sm font-semibold rounded-xl border transition-all whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                    isActive
                      ? item.active
                      : 'bg-white border-[#c2d8cd] text-[#0f261f] hover:border-[#0b6b4f] hover:bg-[#e9f4ee] shadow-2xs'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      isActive ? 'bg-white' : item.dot
                    }`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                  <span
                    className={`text-[11px] sm:text-xs font-medium ${
                      isActive ? 'text-white/85' : 'text-[#557068]'
                    }`}
                  >
                    ({item.count})
                  </span>
                </button>
              );
            })}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              searchInputRef.current?.blur();
              document
                .getElementById('medicines-list')
                ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }}
            className="flex items-stretch gap-2 max-w-2xl mb-5 sm:mb-6"
          >
            <div className="relative flex-1 min-w-0">
              <Search
                className="w-4 h-4 text-[#466159] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                id="medicine-search"
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setVisibleCount(INITIAL_VISIBLE_MEDS);
                }}
                placeholder="Search medicine name, salt, brand, or illness"
                aria-label="Search medicines"
                className="w-full pl-10 pr-10 py-2.5 sm:py-3 bg-white border border-[#c7dbd1] rounded-xl text-[13.5px] sm:text-[15px] text-[#0f261f] placeholder:text-[#6c857d] focus:border-[#0b6b4f] focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setVisibleCount(INITIAL_VISIBLE_MEDS);
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#466159] hover:text-[#072e23] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="px-4 sm:px-5 bg-[#0b6b4f] hover:bg-[#08563f] text-white text-[13px] sm:text-sm font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Search
            </button>
          </form>

          {filtered.length === 0 ? (
            <div className="bg-white border border-[#d4e4dc] rounded-2xl p-8 sm:p-10 text-center">
              <p className="text-sm sm:text-base font-semibold text-[#072e23] mb-1">
                This medicine is not in the current list
              </p>
              <p className="text-[12.5px] sm:text-sm text-[#466159] mb-5">
                Please try a different spelling, search by salt name, or ask at the Gupta Medical counter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setFilter('all');
                  setVisibleCount(INITIAL_VISIBLE_MEDS);
                }}
                className="px-4 py-2 text-sm font-semibold border border-[#0b6b4f] text-[#0b6b4f] hover:bg-[#e8f3ee] rounded-lg transition-colors cursor-pointer"
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <>
              <div
                id="medicines-list"
                className="bg-white border border-[#d4e4dc] rounded-2xl overflow-hidden scroll-mt-20"
              >
                <div className="hidden sm:grid sm:grid-cols-12 gap-4 px-5 sm:px-6 py-2.5 bg-[#edf4f0] border-b border-[#d4e4dc] text-[11.5px] font-semibold uppercase tracking-wide text-[#466159]">
                  <span className="col-span-5">Medicine &amp; Details</span>
                  <span className="col-span-3">Availability</span>
                  <span className="col-span-4 text-right">Cost · Selling · MRP</span>
                </div>

                <ul className="divide-y divide-[#e6efea]">
                  {visibleMedicines.map((med, idx) => {
                    const inStock = med.qty > 0;
                    const detailsLine = [med.generic, med.brand, med.maker]
                      .filter(Boolean)
                      .join(' · ');
                    const costVal = med.costPrice?.trim();
                    const sellVal = med.sellingPrice?.trim();
                    const mrpVal = med.mrp?.trim() || '0';
                    const sellNum = parseFloat(sellVal || '');
                    const mrpNum = parseFloat(mrpVal);
                    const hasDiscount =
                      Boolean(sellVal) &&
                      Number.isFinite(sellNum) &&
                      sellNum > 0 &&
                      Number.isFinite(mrpNum) &&
                      mrpNum > sellNum;

                    return (
                      <li
                        key={med.id}
                        className="px-4 sm:px-6 py-3.5 sm:py-4 hover:bg-[#f7fbf9] transition-colors grid grid-cols-1 sm:grid-cols-12 gap-2.5 sm:gap-4 sm:items-center"
                      >
                        <div className="sm:col-span-5 min-w-0 flex items-start gap-3">
                          <span className="font-mono text-[11px] sm:text-xs font-medium text-[#6c857d] pt-0.5 tabular-nums shrink-0 w-5">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                              <h3 className="text-[14.5px] sm:text-[15.5px] font-bold text-[#072e23] leading-snug">
                                {med.name}
                              </h3>
                              {med.rx === 'Yes' && (
                                <span className="text-[11px] font-semibold text-[#8a5300]">
                                  · Rx required
                                </span>
                              )}
                            </div>
                            {detailsLine && (
                              <p className="text-[12px] sm:text-[13px] text-[#466159] mt-0.5 leading-snug break-words">
                                {detailsLine}
                              </p>
                            )}
                            {med.use && (
                              <p className="text-[12px] sm:text-[12.5px] text-[#5c756d] mt-0.5 leading-snug break-words">
                                <span className="font-semibold text-[#0f261f]">Use: </span>
                                {med.use}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="sm:col-span-3 pl-8 sm:pl-0 flex sm:flex-col items-center sm:items-start justify-between gap-2 text-[12px] sm:text-[13px] tabular-nums">
                          <span
                            className={`font-semibold ${
                              inStock ? 'text-[#0b6b4f]' : 'text-[#c2242f]'
                            }`}
                          >
                            {inStock ? `In stock · ${med.qty} units` : 'Out of stock'}
                          </span>
                          <span className="text-[11.5px] text-[#557068]">
                            {med.packSize}
                          </span>
                        </div>

                        <div className="pl-8 sm:pl-0 sm:col-span-4 tabular-nums">
                          <div className="grid grid-cols-3 gap-2 sm:text-right bg-[#f4f9f6] sm:bg-transparent border border-[#e2ece7] sm:border-0 rounded-lg px-2.5 py-2 sm:p-0">
                            <div className="min-w-0">
                              <span className="block text-[10px] sm:text-[10.5px] font-semibold uppercase tracking-wide text-[#5c756d]">
                                Cost Price
                              </span>
                              <span className="font-mono text-[12.5px] sm:text-[13.5px] font-semibold text-[#466159]">
                                {costVal ? `₹${costVal}` : '—'}
                              </span>
                            </div>

                            <div className="min-w-0">
                              <span className="block text-[10px] sm:text-[10.5px] font-semibold uppercase tracking-wide text-[#0b6b4f]">
                                Selling
                              </span>
                              <span className="font-mono text-[12.5px] sm:text-[14px] font-bold text-[#072e23]">
                                {sellVal ? `₹${sellVal}` : '—'}
                              </span>
                            </div>

                            <div className="min-w-0">
                              <span className="block text-[10px] sm:text-[10.5px] font-semibold uppercase tracking-wide text-[#5c756d]">
                                MRP
                              </span>
                              <span
                                className={`font-mono text-[12.5px] sm:text-[13.5px] font-semibold ${
                                  hasDiscount
                                    ? 'text-[#6c857d] line-through'
                                    : 'text-[#072e23]'
                                }`}
                              >
                                ₹{mrpVal}
                              </span>
                            </div>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {filtered.length > INITIAL_VISIBLE_MEDS && (
                <div className="mt-6 sm:mt-8 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
                  {remainingCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setVisibleCount((c) => c + LOAD_MORE_STEP)}
                      className="px-5 sm:px-6 py-2 sm:py-2.5 bg-[#0b6b4f] hover:bg-[#08563f] text-white text-[13px] sm:text-sm font-semibold rounded-lg transition-colors tabular-nums cursor-pointer"
                    >
                      Show More ({Math.min(LOAD_MORE_STEP, remainingCount)} more)
                    </button>
                  )}
                  {visibleCount > INITIAL_VISIBLE_MEDS && (
                    <button
                      type="button"
                      onClick={() => {
                        setVisibleCount(INITIAL_VISIBLE_MEDS);
                        document
                          .getElementById('medicines')
                          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }}
                      className="px-4 sm:px-5 py-2 sm:py-2.5 border border-[#0b6b4f] text-[#0b6b4f] hover:bg-[#e8f3ee] text-[13px] sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                    >
                      Show Less
                    </button>
                  )}
                </div>
              )}
            </>
          )}

          <p className="mt-6 sm:mt-8 text-[11.5px] sm:text-sm text-[#466159] max-w-3xl leading-relaxed">
            Always verify medicine name, expiry date, and printed batch MRP at the counter, and take medicines only on the advice of a doctor or pharmacist.
          </p>
        </section>

        {/* Shop Details */}
        <section id="shop-details" className="scroll-mt-18">
          <h2 className="text-[20px] sm:text-3xl font-bold text-[#072e23] tracking-tight mb-4 sm:mb-6">
            Shop Details
          </h2>

          <div className="bg-white border border-[#d4e4dc] rounded-2xl p-4 sm:p-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-8">
            <div>
              <h3 className="text-[12.5px] sm:text-sm font-semibold text-[#0b6b4f] mb-1.5 sm:mb-2">
                Registered Pharmacist
              </h3>
              <div className="flex items-start gap-3">
                <div
                  className="w-12 h-14 sm:w-14 sm:h-16 rounded-lg bg-[#e8f2ed] border border-[#d4e4dc] flex items-center justify-center text-[#0b6b4f] shrink-0"
                  aria-hidden="true"
                >
                  <UserRound className="w-5 h-5 sm:w-6 sm:h-6" />
                </div>
                <div className="text-[12.5px] sm:text-sm text-[#0f261f] leading-relaxed min-w-0">
                  <p className="font-semibold">{shop.pharmacist}</p>
                  <p className="text-[#466159] text-[11.5px] sm:text-xs mt-0.5 sm:mt-1">{shop.regno}</p>
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-[12.5px] sm:text-sm font-semibold text-[#0b6b4f] mb-1.5 sm:mb-2">
                Drug Licence
              </h3>
              <p className="text-[12.5px] sm:text-sm text-[#0f261f] whitespace-pre-line leading-relaxed">
                {shop.licences}
              </p>
            </div>

            <div>
              <h3 className="text-[12.5px] sm:text-sm font-semibold text-[#0b6b4f] mb-1.5 sm:mb-2">
                Store &amp; Owner
              </h3>
              <p className="text-[12.5px] sm:text-sm text-[#0f261f] leading-relaxed">{shop.owner}</p>
            </div>

            <div>
              <h3 className="text-[12.5px] sm:text-sm font-semibold text-[#0b6b4f] mb-1.5 sm:mb-2">
                Address
              </h3>
              <p className="text-[12.5px] sm:text-sm text-[#0f261f] leading-relaxed">
                {shop.address}
              </p>
            </div>

            <div>
              <h3 className="text-[12.5px] sm:text-sm font-semibold text-[#0b6b4f] mb-1.5 sm:mb-2">
                Opening Hours
              </h3>
              <p className="text-[12.5px] sm:text-sm text-[#0f261f] leading-relaxed">{shop.hours}</p>
            </div>

            <div>
              <h3 className="text-[12.5px] sm:text-sm font-semibold text-[#0b6b4f] mb-1.5 sm:mb-2">
                GST &amp; Billing
              </h3>
              <p className="text-[12.5px] sm:text-sm text-[#0f261f] leading-relaxed">{shop.gst}</p>
            </div>
          </div>
        </section>

        {/* Contact Section */}
        <section id="contact" className="scroll-mt-18">
          <div className="bg-white border border-[#d4e4dc] rounded-2xl p-4 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6">
            <div>
              <h2 className="text-[18px] sm:text-2xl font-bold text-[#072e23] tracking-tight">
                Contact {shop.name}
              </h2>
              <p className="text-[12.5px] sm:text-sm text-[#466159] mt-0.5 sm:mt-1">
                Visit our counter directly or call/message us for medicine availability.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 shrink-0">
              {phoneDigits && (
                <a
                  href={`tel:${phoneDigits}`}
                  className="inline-flex items-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 bg-[#0b6b4f] hover:bg-[#08563f] text-white text-[13px] sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
                >
                  <Phone className="w-4 h-4" aria-hidden="true" />
                  Call {shop.phone}
                </a>
              )}
              {waUrl && (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 border border-[#0b6b4f] text-[#0b6b4f] hover:bg-[#e8f3ee] text-[13px] sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4" aria-hidden="true" />
                  WhatsApp
                </a>
              )}
            </div>
          </div>
        </section>

        {/* Terms & Conditions */}
        <section id="terms" className="scroll-mt-18">
          <div className="mb-4 sm:mb-6">
            <h2 className="text-[20px] sm:text-3xl font-bold text-[#072e23] tracking-tight">
              Terms &amp; Conditions
            </h2>
            <p className="text-[12.5px] sm:text-sm text-[#466159] mt-0.5 sm:mt-1">
              Important information for customers visiting {shop.name}.
            </p>
          </div>

          <div className="bg-white border border-[#d4e4dc] rounded-2xl p-4 sm:p-8 grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-4 sm:gap-y-6">
            {TERMS_ITEMS.map((item, idx) => (
              <div key={item.title} className="space-y-1">
                <h3 className="text-[13px] sm:text-sm font-bold text-[#072e23]">
                  <span className="font-mono text-[#0b6b4f] mr-1.5 tabular-nums">
                    {String(idx + 1).padStart(2, '0')}.
                  </span>
                  {item.title}
                </h3>
                <p className="text-[12.5px] sm:text-sm text-[#466159] leading-relaxed">
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Customer Footer */}
      <footer className="bg-[#072e23] text-[#cbe3d8] py-7 sm:py-8 px-4 sm:px-8 mt-auto">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm">
          <div>
            <p className="font-semibold text-white">{shop.name}</p>
            <p className="text-xs text-[#9ccab6] mt-0.5">{shop.address}</p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs">
            <a href="#medicines" className="hover:text-white transition-colors whitespace-nowrap">
              Medicines
            </a>
            <a href="#shop-details" className="hover:text-white transition-colors whitespace-nowrap">
              Shop Details
            </a>
            <a href="#contact" className="hover:text-white transition-colors whitespace-nowrap">
              Contact
            </a>
            <a href="#terms" className="hover:text-white transition-colors whitespace-nowrap">
              Terms &amp; Conditions
            </a>
          </div>
        </div>
      </footer>

      <AdminLockModal
        open={adminLockOpen}
        initialMode={adminLockMode}
        onClose={() => setAdminLockOpen(false)}
        onUnlocked={() => {
          setAdminLockOpen(false);
          setAdminUnlocked(true);
          setManageOpen(true);
        }}
        onGoogleUnlock={async () => {
          const user = await signInWithGoogle();
          const admin = await checkIsAdminUser(user);
          setAuthUser(user);
          setIsAdmin(admin);
          if (admin) {
            setSyncMessage('Signed in. Live cloud sync is now enabled.');
            setAdminLockOpen(false);
            setAdminUnlocked(true);
            setManageOpen(true);
            return true;
          }
          return false;
        }}
      />

      <ManageStockModal
        open={manageOpen && adminUnlocked}
        onClose={() => setManageOpen(false)}
        medicines={medicines}
        authEmail={authUser?.email ?? null}
        isAdmin={isAdmin}
        syncing={syncing}
        syncMessage={syncMessage}
        syncError={syncError}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onSyncAllToCloud={handleSyncAllToCloud}
        onSaveMedicine={handleSaveMedicine}
        onUpdateQty={handleUpdateQty}
        onToggleRx={handleToggleRx}
        onDeleteMedicine={handleDeleteMedicine}
        onResetDefaults={handleResetDefaults}
        onLock={() => {
          setManageOpen(false);
          setAdminUnlocked(false);
        }}
        onChangeCredentials={() => {
          setManageOpen(false);
          setAdminLockMode('generate');
          setAdminLockOpen(true);
        }}
      />
    </div>
  );
}
