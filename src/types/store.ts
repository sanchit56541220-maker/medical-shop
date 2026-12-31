export type RxStatus = 'Yes' | 'No';

export interface ShopDetails {
  name: string;
  owner: string;
  address: string;
  phone: string;
  whatsapp: string;
  hours: string;
  gst: string;
  licences: string;
  pharmacist: string;
  regno: string;
  consent: boolean;
  hospital: boolean;
  demo: boolean;
  hasPhoto: boolean;
  updatedLabel: string;
}

export interface MedicineRecord {
  id: string;
  name: string;
  generic: string;
  brand: string;
  maker: string;
  use: string;
  qty: number;
  mrp: string;
  ptr: string;
  ptc: string;
  rx: RxStatus;
}

export interface StandaloneExportData {
  demo: boolean;
  name: string;
  owner: string;
  address: string;
  phone: string;
  whatsapp: string;
  hours: string;
  gst: string;
  licences: string;
  pharmacist: string;
  regno: string;
  photo: string;
  consent: boolean;
  hospital: boolean;
  updated: string;
  medicines: Omit<MedicineRecord, 'id'>[];
}

// Validation limits synced verbatim with firebase-blueprint.json & firestore.rules
export const FIELD_LIMITS = {
  shopName: 120,
  owner: 120,
  address: 300,
  phone: 30,
  whatsapp: 30,
  hours: 120,
  gst: 30,
  licences: 500,
  pharmacist: 120,
  regno: 80,
  medName: 120,
  generic: 160,
  brand: 100,
  maker: 120,
  use: 240,
  price: 20,
  maxQty: 10000000,
  maxAssetLength: 150000,
} as const;

export const BOOTSTRAPPED_ADMIN_EMAIL = 'sanchit56541220@gmail.com';
export const CANONICAL_SHOP_ID = 'default';

export const DEFAULT_SHOP: ShopDetails = {
  name: 'Your Medical Store',
  owner: 'Licence holder name',
  address: 'Full shop address, District, Uttar Pradesh',
  phone: '',
  whatsapp: '',
  hours: '8 AM to 10 PM',
  gst: '',
  licences: 'Form 20: enter number\nForm 21: enter number',
  pharmacist: 'Pharmacist name',
  regno: 'Registration number',
  consent: false,
  hospital: false,
  demo: true,
  hasPhoto: false,
  updatedLabel: '',
};

export const DEFAULT_MEDICINES: MedicineRecord[] = [
  {
    id: 'sample-paracetamol-500',
    name: 'Paracetamol 500',
    generic: 'Paracetamol',
    brand: 'Sample',
    maker: 'Sample company',
    use: 'Fever and mild pain',
    qty: 120,
    mrp: '',
    ptr: '',
    ptc: '',
    rx: 'No',
  },
  {
    id: 'sample-ors',
    name: 'ORS',
    generic: 'Oral Rehydration Salts',
    brand: 'Sample',
    maker: 'Sample company',
    use: 'Loss of water and salts',
    qty: 60,
    mrp: '',
    ptr: '',
    ptc: '',
    rx: 'No',
  },
  {
    id: 'sample-amoxicillin-500',
    name: 'Amoxicillin 500',
    generic: 'Amoxicillin',
    brand: 'Sample',
    maker: 'Sample company',
    use: 'Bacterial infection',
    qty: 0,
    mrp: '',
    ptr: '',
    ptc: '',
    rx: 'Yes',
  },
];

export function clampStr(value: string | undefined | null, max: number): string {
  return String(value ?? '').slice(0, max);
}

export function normalizeQty(value: string | number | undefined | null): number {
  const num = typeof value === 'number' ? value : Number(String(value ?? '').trim());
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.min(FIELD_LIMITS.maxQty, Math.floor(num));
}

export function normalizeRx(value: string | undefined | null): RxStatus {
  const trimmed = String(value ?? '').trim().toLowerCase();
  if (trimmed === 'yes' || trimmed === 'y' || trimmed === 'true' || trimmed === '1') {
    return 'Yes';
  }
  return 'No';
}

export function sanitizeShopDetails(shop: ShopDetails): ShopDetails {
  const name = clampStr(shop.name.trim(), FIELD_LIMITS.shopName) || 'Medical Store';
  return {
    name,
    owner: clampStr(shop.owner, FIELD_LIMITS.owner),
    address: clampStr(shop.address, FIELD_LIMITS.address),
    phone: clampStr(shop.phone, FIELD_LIMITS.phone),
    whatsapp: clampStr(shop.whatsapp, FIELD_LIMITS.whatsapp),
    hours: clampStr(shop.hours, FIELD_LIMITS.hours),
    gst: clampStr(shop.gst, FIELD_LIMITS.gst),
    licences: clampStr(shop.licences, FIELD_LIMITS.licences),
    pharmacist: clampStr(shop.pharmacist, FIELD_LIMITS.pharmacist),
    regno: clampStr(shop.regno, FIELD_LIMITS.regno),
    consent: Boolean(shop.consent),
    hospital: Boolean(shop.hospital),
    demo: Boolean(shop.demo),
    hasPhoto: Boolean(shop.hasPhoto),
    updatedLabel: clampStr(shop.updatedLabel, 64),
  };
}

export function sanitizeMedicine(med: MedicineRecord): MedicineRecord {
  const safeId = med.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 100) || `med-${Date.now()}`;
  return {
    id: safeId,
    name: clampStr(med.name.trim(), FIELD_LIMITS.medName) || 'Unnamed Medicine',
    generic: clampStr(med.generic, FIELD_LIMITS.generic),
    brand: clampStr(med.brand, FIELD_LIMITS.brand),
    maker: clampStr(med.maker, FIELD_LIMITS.maker),
    use: clampStr(med.use, FIELD_LIMITS.use),
    qty: normalizeQty(med.qty),
    mrp: clampStr(med.mrp, FIELD_LIMITS.price),
    ptr: clampStr(med.ptr, FIELD_LIMITS.price),
    ptc: clampStr(med.ptc, FIELD_LIMITS.price),
    rx: normalizeRx(med.rx),
  };
}

export function formatUpdatedDate(date = new Date()): string {
  return date.toLocaleDateString('en-IN', { dateStyle: 'medium' });
}

export function makeSafeId(prefix = 'med'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}
