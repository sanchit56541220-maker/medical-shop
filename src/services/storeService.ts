import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { type User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  CANONICAL_SHOP_ID,
  DEFAULT_MEDICINES,
  DEFAULT_SHOP,
  formatUpdatedDate,
  sanitizeMedicine,
  sanitizeShopDetails,
  type MedicineRecord,
  type ShopDetails,
} from '../types/store';

const SHOP_PATH = `shops/${CANONICAL_SHOP_ID}`;
const MEDICINES_PATH = `shops/${CANONICAL_SHOP_ID}/medicines`;
const ASSET_DOC_ID = 'pharmacist_photo';
const ASSET_PATH = `shops/${CANONICAL_SHOP_ID}/assets/${ASSET_DOC_ID}`;
const LOCAL_DRAFT_KEY = 'meddesk_draft_v1';

export interface LocalDraft {
  shop: ShopDetails;
  medicines: MedicineRecord[];
  photo: string;
}

export function loadLocalDraft(): LocalDraft | null {
  try {
    const raw = localStorage.getItem(LOCAL_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalDraft>;
    if (!parsed.shop || !Array.isArray(parsed.medicines)) return null;
    return {
      shop: sanitizeShopDetails({ ...DEFAULT_SHOP, ...parsed.shop }),
      medicines: parsed.medicines.map((m) => sanitizeMedicine(m)),
      photo: typeof parsed.photo === 'string' ? parsed.photo : '',
    };
  } catch {
    return null;
  }
}

export function saveLocalDraft(draft: LocalDraft): void {
  try {
    localStorage.setItem(LOCAL_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearLocalDraft(): void {
  try {
    localStorage.removeItem(LOCAL_DRAFT_KEY);
  } catch {
    // Ignore
  }
}

function timestampToLabel(ts: unknown): string {
  if (!ts) return '';
  if (typeof (ts as Timestamp).toDate === 'function') {
    return formatUpdatedDate((ts as Timestamp).toDate());
  }
  return '';
}

function mapDocToShop(data: Record<string, unknown>): ShopDetails {
  return {
    name: String(data.name ?? DEFAULT_SHOP.name),
    owner: String(data.owner ?? ''),
    address: String(data.address ?? ''),
    phone: String(data.phone ?? ''),
    whatsapp: String(data.whatsapp ?? ''),
    hours: String(data.hours ?? ''),
    gst: String(data.gst ?? ''),
    licences: String(data.licences ?? ''),
    pharmacist: String(data.pharmacist ?? ''),
    regno: String(data.regno ?? ''),
    consent: Boolean(data.consent),
    hospital: Boolean(data.hospital),
    demo: Boolean(data.demo),
    hasPhoto: Boolean(data.hasPhoto),
    updatedLabel: timestampToLabel(data.updatedAt),
  };
}

function mapDocToMedicine(id: string, data: Record<string, unknown>): MedicineRecord {
  return sanitizeMedicine({
    id,
    name: String(data.name ?? ''),
    generic: String(data.generic ?? ''),
    brand: String(data.brand ?? ''),
    maker: String(data.maker ?? ''),
    use: String(data.use ?? ''),
    qty: Number(data.qty ?? 0),
    mrp: String(data.mrp ?? ''),
    ptr: String(data.ptr ?? ''),
    ptc: String(data.ptc ?? ''),
    rx: data.rx === 'Yes' ? 'Yes' : 'No',
  });
}

export async function checkIsAdminUser(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email === BOOTSTRAPPED_ADMIN_EMAIL) return true;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists() && snap.data()?.enabled === true;
  } catch {
    return false;
  }
}

export function subscribeStore(
  onShop: (shop: ShopDetails | null, exists: boolean) => void,
  onMedicines: (medicines: MedicineRecord[]) => void,
  onError: (err: unknown) => void,
): () => void {
  const unsubs: Unsubscribe[] = [];

  const shopRef = doc(db, 'shops', CANONICAL_SHOP_ID);
  unsubs.push(
    onSnapshot(
      shopRef,
      (snap) => {
        if (snap.exists()) {
          onShop(mapDocToShop(snap.data() as Record<string, unknown>), true);
        } else {
          onShop(null, false);
        }
      },
      (error) => {
        onError(error);
      },
    ),
  );

  const medsRef = collection(db, 'shops', CANONICAL_SHOP_ID, 'medicines');
  unsubs.push(
    onSnapshot(
      medsRef,
      (snap) => {
        const list = snap.docs
          .map((d) => mapDocToMedicine(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => a.name.localeCompare(b.name));
        onMedicines(list);
      },
      (error) => {
        onError(error);
      },
    ),
  );

  return () => {
    for (const u of unsubs) u();
  };
}

export async function loadPharmacistPhoto(): Promise<string> {
  try {
    const snap = await getDoc(doc(db, 'shops', CANONICAL_SHOP_ID, 'assets', ASSET_DOC_ID));
    if (!snap.exists()) return '';
    const dataUrl = snap.data()?.dataUrl;
    return typeof dataUrl === 'string' ? dataUrl : '';
  } catch {
    return '';
  }
}

function buildShopPayload(shop: ShopDetails, ownerId: string, isCreate: boolean) {
  const clean = sanitizeShopDetails(shop);
  const base = {
    name: clean.name,
    owner: clean.owner,
    address: clean.address,
    phone: clean.phone,
    whatsapp: clean.whatsapp,
    hours: clean.hours,
    gst: clean.gst,
    licences: clean.licences,
    pharmacist: clean.pharmacist,
    regno: clean.regno,
    consent: clean.consent,
    hospital: clean.hospital,
    demo: clean.demo,
    hasPhoto: clean.hasPhoto,
    updatedAt: serverTimestamp(),
  };
  if (isCreate) {
    return { ...base, ownerId, createdAt: serverTimestamp() };
  }
  return base;
}

function buildMedicinePayload(med: MedicineRecord, ownerId: string, isCreate: boolean) {
  const clean = sanitizeMedicine(med);
  const base = {
    name: clean.name,
    generic: clean.generic,
    brand: clean.brand,
    maker: clean.maker,
    use: clean.use,
    qty: clean.qty,
    mrp: clean.mrp,
    ptr: clean.ptr,
    ptc: clean.ptc,
    rx: clean.rx,
    updatedAt: serverTimestamp(),
  };
  if (isCreate) {
    return { ...base, ownerId, createdAt: serverTimestamp() };
  }
  return base;
}

export async function saveShopDetails(shop: ShopDetails, ownerId: string): Promise<void> {
  const ref = doc(db, 'shops', CANONICAL_SHOP_ID);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, buildShopPayload(shop, ownerId, true));
    } else {
      await updateDoc(ref, buildShopPayload(shop, ownerId, false));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, SHOP_PATH);
  }
}

export async function savePharmacistPhotoAsset(
  dataUrl: string,
  ownerId: string,
  shopFallback: ShopDetails,
): Promise<void> {
  const shopRef = doc(db, 'shops', CANONICAL_SHOP_ID);
  const assetRef = doc(db, 'shops', CANONICAL_SHOP_ID, 'assets', ASSET_DOC_ID);
  try {
    const [shopSnap, assetSnap] = await Promise.all([getDoc(shopRef), getDoc(assetRef)]);
    const batch = writeBatch(db);
    if (!shopSnap.exists()) {
      batch.set(shopRef, buildShopPayload({ ...shopFallback, hasPhoto: true }, ownerId, true));
    } else {
      batch.update(shopRef, { hasPhoto: true, updatedAt: serverTimestamp() });
    }
    if (!assetSnap.exists()) {
      batch.set(assetRef, {
        dataUrl,
        ownerId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(assetRef, {
        dataUrl,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, ASSET_PATH);
  }
}

export async function removePharmacistPhotoAsset(): Promise<void> {
  const shopRef = doc(db, 'shops', CANONICAL_SHOP_ID);
  const assetRef = doc(db, 'shops', CANONICAL_SHOP_ID, 'assets', ASSET_DOC_ID);
  try {
    const [shopSnap, assetSnap] = await Promise.all([getDoc(shopRef), getDoc(assetRef)]);
    const batch = writeBatch(db);
    if (assetSnap.exists()) batch.delete(assetRef);
    if (shopSnap.exists()) batch.update(shopRef, { hasPhoto: false, updatedAt: serverTimestamp() });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, ASSET_PATH);
  }
}

export async function upsertMedicine(
  med: MedicineRecord,
  ownerId: string,
  shopFallback: ShopDetails,
): Promise<void> {
  const clean = sanitizeMedicine(med);
  const shopRef = doc(db, 'shops', CANONICAL_SHOP_ID);
  const medRef = doc(db, 'shops', CANONICAL_SHOP_ID, 'medicines', clean.id);
  try {
    const [shopSnap, medSnap] = await Promise.all([getDoc(shopRef), getDoc(medRef)]);
    const batch = writeBatch(db);
    if (!shopSnap.exists()) {
      batch.set(shopRef, buildShopPayload(shopFallback, ownerId, true));
    }
    if (!medSnap.exists()) {
      batch.set(medRef, buildMedicinePayload(clean, ownerId, true));
    } else {
      batch.update(medRef, buildMedicinePayload(clean, ownerId, false));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${MEDICINES_PATH}/${clean.id}`);
  }
}

export async function updateMedicineQuantity(id: string, qty: number): Promise<void> {
  const safeQty = Math.max(0, Math.floor(qty));
  const medRef = doc(db, 'shops', CANONICAL_SHOP_ID, 'medicines', id);
  try {
    await updateDoc(medRef, {
      qty: safeQty,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${MEDICINES_PATH}/${id}`);
  }
}

export async function deleteMedicineDoc(id: string): Promise<void> {
  const medRef = doc(db, 'shops', CANONICAL_SHOP_ID, 'medicines', id);
  try {
    await deleteDoc(medRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${MEDICINES_PATH}/${id}`);
  }
}

export async function replaceAllMedicines(
  medicines: MedicineRecord[],
  ownerId: string,
  shopFallback: ShopDetails,
): Promise<void> {
  const shopRef = doc(db, 'shops', CANONICAL_SHOP_ID);
  const medsCol = collection(db, 'shops', CANONICAL_SHOP_ID, 'medicines');
  try {
    const [shopSnap, existingSnap] = await Promise.all([getDoc(shopRef), getDocs(medsCol)]);
    const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

    if (!shopSnap.exists()) {
      ops.push((b) => b.set(shopRef, buildShopPayload(shopFallback, ownerId, true)));
    } else {
      ops.push((b) => b.update(shopRef, { updatedAt: serverTimestamp() }));
    }

    for (const d of existingSnap.docs) {
      ops.push((b) => b.delete(d.ref));
    }

    for (const raw of medicines) {
      const clean = sanitizeMedicine(raw);
      const ref = doc(medsCol, clean.id);
      ops.push((b) => b.set(ref, buildMedicinePayload(clean, ownerId, true)));
    }

    const CHUNK = 400;
    for (let i = 0; i < ops.length; i += CHUNK) {
      const batch = writeBatch(db);
      for (const fn of ops.slice(i, i + CHUNK)) fn(batch);
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, MEDICINES_PATH);
  }
}

export async function seedSampleStore(ownerId: string): Promise<void> {
  const shopRef = doc(db, 'shops', CANONICAL_SHOP_ID);
  try {
    const shopSnap = await getDoc(shopRef);
    const batch = writeBatch(db);
    if (!shopSnap.exists()) {
      batch.set(shopRef, buildShopPayload(DEFAULT_SHOP, ownerId, true));
    }
    for (const med of DEFAULT_MEDICINES) {
      const clean = sanitizeMedicine(med);
      const ref = doc(db, 'shops', CANONICAL_SHOP_ID, 'medicines', clean.id);
      batch.set(ref, buildMedicinePayload(clean, ownerId, true));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, SHOP_PATH);
  }
}

export async function fetchMedicinesOnce(): Promise<MedicineRecord[]> {
  try {
    const snap = await getDocs(collection(db, 'shops', CANONICAL_SHOP_ID, 'medicines'));
    return snap.docs.map((d) => mapDocToMedicine(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, MEDICINES_PATH);
  }
}

export async function hasStoreDocument(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'shops', CANONICAL_SHOP_ID));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function checkMedicinesCount(): Promise<number> {
  try {
    const snap = await getDocs(collection(db, 'shops', CANONICAL_SHOP_ID, 'medicines'));
    return snap.size;
  } catch {
    return 0;
  }
}

export { limit };
