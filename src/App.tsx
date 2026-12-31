import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, signInWithGoogle, signOutAccount } from './lib/firebase';
import {
  checkIsAdminUser,
  loadLocalDraft,
  loadPharmacistPhoto,
  removePharmacistPhotoAsset,
  replaceAllMedicines,
  saveLocalDraft,
  savePharmacistPhotoAsset,
  saveShopDetails,
  seedSampleStore,
  subscribeStore,
  updateMedicineQuantity,
  upsertMedicine,
  deleteMedicineDoc,
} from './services/storeService';
import {
  DEFAULT_MEDICINES,
  DEFAULT_SHOP,
  formatUpdatedDate,
  type MedicineRecord,
  type ShopDetails,
} from './types/store';
import { StorefrontView } from './components/StorefrontView';
import { AdminView } from './components/AdminView';
import { ErrorBoundary } from './components/ErrorBoundary';

type RouteView = 'store' | 'admin';

function readInitialView(): RouteView {
  if (typeof window === 'undefined') return 'store';
  return window.location.hash === '#admin' ? 'admin' : 'store';
}

export default function App() {
  const [view, setView] = useState<RouteView>(readInitialView);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  // Storefront data (live from Firestore when exists, otherwise sample/local draft)
  const [cloudShop, setCloudShop] = useState<ShopDetails | null>(null);
  const [cloudExists, setCloudExists] = useState(false);
  const [cloudMedicines, setCloudMedicines] = useState<MedicineRecord[]>([]);
  const [cloudConnected, setCloudConnected] = useState(false);
  const [loading, setLoading] = useState(true);

  const [draft, setDraft] = useState(() => {
    const saved = loadLocalDraft();
    return (
      saved ?? {
        shop: DEFAULT_SHOP,
        medicines: DEFAULT_MEDICINES,
        photo: '',
      }
    );
  });

  const [cloudPhoto, setCloudPhoto] = useState('');
  const [toast, setToast] = useState<{ text: string; kind: 'success' | 'error' } | null>(null);

  const notify = useCallback((text: string, kind: 'success' | 'error' = 'success') => {
    setToast({ text, kind });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Sync URL hash for seamless switching & bookmarkable admin/store links
  useEffect(() => {
    const onHash = () => setView(readInitialView());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigate = (next: RouteView) => {
    setView(next);
    window.location.hash = next === 'admin' ? '#admin' : '#store';
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      void checkIsAdminUser(currentUser).then(setIsAdmin);
    });
    return unsub;
  }, []);

  // Public Firestore subscription (storefront + medicines are publicly readable)
  useEffect(() => {
    const unsub = subscribeStore(
      (shopData, exists) => {
        setCloudShop(shopData);
        setCloudExists(exists);
        setCloudConnected(true);
        setLoading(false);
      },
      (meds) => {
        setCloudMedicines(meds);
        setLoading(false);
      },
      () => {
        setCloudConnected(false);
        setLoading(false);
      },
    );
    return unsub;
  }, []);

  // Load pharmacist photo only when consent is granted or signed-in owner is editing
  useEffect(() => {
    const shouldFetch = cloudExists && cloudShop?.hasPhoto && (cloudShop.consent || isAdmin);
    if (!shouldFetch) {
      setCloudPhoto('');
      return;
    }
    let active = true;
    void loadPharmacistPhoto().then((url) => {
      if (active) setCloudPhoto(url);
    });
    return () => {
      active = false;
    };
  }, [cloudExists, cloudShop?.hasPhoto, cloudShop?.consent, isAdmin]);

  // Update document title dynamically when shop name changes
  const activeShop = cloudExists && cloudShop ? cloudShop : draft.shop;
  const activeMedicines = cloudExists ? cloudMedicines : draft.medicines;
  const activePhoto = cloudExists ? cloudPhoto : draft.photo;

  useEffect(() => {
    document.title =
      view === 'admin'
        ? `Owner Panel — ${activeShop.name}`
        : `${activeShop.name} — Medicine Stock & Details`;
  }, [view, activeShop.name]);

  const updateDraft = (updater: (prev: typeof draft) => typeof draft) => {
    setDraft((prev) => {
      const next = updater(prev);
      saveLocalDraft(next);
      return next;
    });
  };

  // Actions: write to Firestore when signed in as verified admin; otherwise persist in local draft
  const handleSignIn = async () => {
    try {
      const u = await signInWithGoogle();
      const adminOk = await checkIsAdminUser(u);
      setIsAdmin(adminOk);
      notify(
        adminOk
          ? `Signed in as ${u.email}. Live sync enabled.`
          : `Signed in as ${u.email} (read-only for live database).`,
      );
    } catch (err) {
      const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code: unknown }).code) : '';
      if (code === 'auth/unauthorized-domain') {
        notify(`Add ${window.location.hostname} in Firebase Auth Authorized domains to enable live sign-in.`, 'error');
      } else {
        notify('Sign-in was cancelled or blocked.', 'error');
      }
    }
  };

  const handleSignOut = async () => {
    await signOutAccount();
    setIsAdmin(false);
    notify('Signed out.');
  };

  const handleSaveShop = async (next: ShopDetails) => {
    if (isAdmin && user) {
      await saveShopDetails(next, user.uid);
    } else {
      updateDraft((prev) => ({
        ...prev,
        shop: { ...next, updatedLabel: formatUpdatedDate() },
      }));
    }
  };

  const handleSavePhoto = async (dataUrl: string) => {
    if (isAdmin && user) {
      await savePharmacistPhotoAsset(dataUrl, user.uid, activeShop);
      setCloudPhoto(dataUrl);
    } else {
      updateDraft((prev) => ({
        ...prev,
        shop: { ...prev.shop, hasPhoto: true, updatedLabel: formatUpdatedDate() },
        photo: dataUrl,
      }));
    }
  };

  const handleRemovePhoto = async () => {
    if (isAdmin && user) {
      await removePharmacistPhotoAsset();
      setCloudPhoto('');
    } else {
      updateDraft((prev) => ({
        ...prev,
        shop: { ...prev.shop, hasPhoto: false, updatedLabel: formatUpdatedDate() },
        photo: '',
      }));
    }
  };

  const handleUpsertMedicine = async (med: MedicineRecord) => {
    if (isAdmin && user) {
      await upsertMedicine(med, user.uid, activeShop);
    } else {
      updateDraft((prev) => {
        const exists = prev.medicines.some((m) => m.id === med.id);
        const medicines = exists
          ? prev.medicines.map((m) => (m.id === med.id ? med : m))
          : [med, ...prev.medicines];
        return {
          ...prev,
          shop: { ...prev.shop, updatedLabel: formatUpdatedDate() },
          medicines,
        };
      });
    }
  };

  const handleUpdateQty = async (id: string, qty: number) => {
    if (isAdmin && user) {
      await updateMedicineQuantity(id, qty);
    } else {
      updateDraft((prev) => ({
        ...prev,
        shop: { ...prev.shop, updatedLabel: formatUpdatedDate() },
        medicines: prev.medicines.map((m) => (m.id === id ? { ...m, qty } : m)),
      }));
    }
  };

  const handleDeleteMedicine = async (id: string) => {
    if (isAdmin && user) {
      await deleteMedicineDoc(id);
    } else {
      updateDraft((prev) => ({
        ...prev,
        shop: { ...prev.shop, updatedLabel: formatUpdatedDate() },
        medicines: prev.medicines.filter((m) => m.id !== id),
      }));
    }
  };

  const handleReplaceMedicines = async (list: MedicineRecord[]) => {
    if (isAdmin && user) {
      await replaceAllMedicines(list, user.uid, activeShop);
    } else {
      updateDraft((prev) => ({
        ...prev,
        shop: { ...prev.shop, updatedLabel: formatUpdatedDate() },
        medicines: list,
      }));
    }
  };

  const handleSeedSample = async () => {
    if (isAdmin && user) {
      await seedSampleStore(user.uid);
    } else {
      updateDraft((prev) => ({
        ...prev,
        shop: { ...DEFAULT_SHOP, updatedLabel: formatUpdatedDate() },
        medicines: DEFAULT_MEDICINES,
      }));
    }
  };

  return (
    <ErrorBoundary>
      {view === 'store' ? (
        <StorefrontView
          shop={activeShop}
          medicines={activeMedicines}
          pharmacistPhoto={activePhoto}
          loading={loading}
          onOpenAdmin={() => navigate('admin')}
        />
      ) : (
        <AdminView
          shop={activeShop}
          medicines={activeMedicines}
          pharmacistPhoto={activePhoto}
          user={user}
          isAdmin={isAdmin}
          cloudConnected={cloudConnected}
          storeExists={cloudExists}
          onBackToStore={() => navigate('store')}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onSaveShop={handleSaveShop}
          onSavePhoto={handleSavePhoto}
          onRemovePhoto={handleRemovePhoto}
          onUpsertMedicine={handleUpsertMedicine}
          onUpdateQty={handleUpdateQty}
          onDeleteMedicine={handleDeleteMedicine}
          onReplaceMedicines={handleReplaceMedicines}
          onSeedSample={handleSeedSample}
          onNotify={notify}
        />
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl text-sm font-semibold shadow-lg transition-opacity ${
            toast.kind === 'error'
              ? 'bg-[#d92d38] text-white'
              : 'bg-[#072e23] text-white'
          }`}
        >
          {toast.text}
        </div>
      )}
    </ErrorBoundary>
  );
}
