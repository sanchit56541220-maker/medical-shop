import paracetamolImg from '../assets/images/med_paracetamol_tablets_1798743563515.jpg';
import orsImg from '../assets/images/med_ors_sachet_1798743562396.jpg';
import amoxicillinImg from '../assets/images/med_amoxicillin_capsules_1798743562715.jpg';
import cetirizineImg from '../assets/images/med_cetirizine_strip_1798743563613.jpg';
import pantoprazoleImg from '../assets/images/med_pantoprazole_pack_1798743564845.jpg';
import coughSyrupImg from '../assets/images/med_cough_syrup_bottle_1798743564749.jpg';

export type RxStatus = 'Yes' | 'No';

export type MedicineArtKey =
  | 'ibuprofen'
  | 'azithromycin'
  | 'antacid'
  | 'vitamin-d3'
  | 'ointment'
  | 'metformin';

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
  updatedLabel: string;
}

export interface MedicineRecord {
  id: string;
  name: string;
  generic: string;
  brand: string;
  maker: string;
  use: string;
  packSize: string;
  qty: number;
  mrp: string;
  costPrice?: string;
  sellingPrice?: string;
  rx: RxStatus;
  image?: string;
  artKey?: MedicineArtKey;
}

export interface DoctorProfile {
  id: string;
  name: string;
  qualification: string;
  specialty: string;
  timings: string;
  days: string;
  focus: string;
  accentColor: string;
}

export const SHOP_DATA: ShopDetails = {
  name: 'Gupta Medical',
  owner: 'Gupta Medical Store (Licence Holder)',
  address: 'Main Market Road, Near Hospital Chowk, Uttar Pradesh',
  phone: '',
  whatsapp: '',
  hours: '8:00 AM – 10:00 PM (Open Daily)',
  gst: 'Available at counter on invoice',
  licences: 'Form 20 (Retail Drug Licence)\nForm 21 (Schedule C & C1 Licence)',
  pharmacist: 'Registered Pharmacist on Duty',
  regno: 'UP State Pharmacy Council',
  updatedLabel: 'Today',
};

export const MEDICINES_DATA: MedicineRecord[] = [
  {
    id: 'paracetamol-500',
    name: 'Paracetamol 500 mg',
    generic: 'Paracetamol (Acetaminophen)',
    brand: 'Dolo / Crocin (Generic)',
    maker: 'Micro Labs / GSK',
    use: 'Fever, headache, and mild body pain',
    packSize: 'Strip of 15 tablets',
    qty: 120,
    mrp: '30',
    rx: 'No',
    image: paracetamolImg,
  },
  {
    id: 'ors-electrolyte',
    name: 'ORS Electrolyte Powder',
    generic: 'Oral Rehydration Salts (WHO Formula)',
    brand: 'Electral',
    maker: 'FDC Limited',
    use: 'Dehydration, weakness, and loss of water & salts',
    packSize: '21.8 g sachet',
    qty: 85,
    mrp: '22',
    rx: 'No',
    image: orsImg,
  },
  {
    id: 'amoxicillin-500',
    name: 'Amoxicillin 500 mg',
    generic: 'Amoxicillin Trihydrate',
    brand: 'Mox 500',
    maker: 'Sun Pharma',
    use: 'Bacterial infections (as prescribed by doctor)',
    packSize: 'Strip of 10 capsules',
    qty: 34,
    mrp: '85',
    rx: 'Yes',
    image: amoxicillinImg,
  },
  {
    id: 'cetirizine-10',
    name: 'Cetirizine 10 mg',
    generic: 'Cetirizine Hydrochloride',
    brand: 'Cetzine / Okacet',
    maker: 'GSK / Cipla',
    use: 'Allergy, sneezing, runny nose, and skin itching',
    packSize: 'Strip of 10 tablets',
    qty: 96,
    mrp: '20',
    rx: 'No',
    image: cetirizineImg,
  },
  {
    id: 'pantoprazole-40',
    name: 'Pantoprazole 40 mg',
    generic: 'Pantoprazole Sodium',
    brand: 'Pan 40',
    maker: 'Alkem Laboratories',
    use: 'Acidity, gas, heartburn, and stomach ulcer care',
    packSize: 'Strip of 15 tablets',
    qty: 68,
    mrp: '155',
    rx: 'Yes',
    image: pantoprazoleImg,
  },
  {
    id: 'cough-syrup',
    name: 'Cough Relief Syrup',
    generic: 'Ambroxol + Guaiphenesin + Terbutaline',
    brand: 'Ascoril LS / Asthakind',
    maker: 'Glenmark / Mankind',
    use: 'Wet cough, chest congestion, and throat irritation',
    packSize: '100 ml bottle',
    qty: 42,
    mrp: '118',
    rx: 'Yes',
    image: coughSyrupImg,
  },
  {
    id: 'ibuprofen-400',
    name: 'Ibuprofen 400 mg',
    generic: 'Ibuprofen',
    brand: 'Brufen 400',
    maker: 'Abbott Healthcare',
    use: 'Joint pain, dental pain, muscle ache, and swelling',
    packSize: 'Strip of 15 tablets',
    qty: 74,
    mrp: '28',
    rx: 'No',
    artKey: 'ibuprofen',
  },
  {
    id: 'azithromycin-500',
    name: 'Azithromycin 500 mg',
    generic: 'Azithromycin Dihydrate',
    brand: 'Azee 500',
    maker: 'Cipla',
    use: 'Throat and respiratory bacterial infections',
    packSize: 'Strip of 5 tablets',
    qty: 26,
    mrp: '132',
    rx: 'Yes',
    artKey: 'azithromycin',
  },
  {
    id: 'antacid-mint-gel',
    name: 'Antacid Mint Gel',
    generic: 'Aluminium + Magnesium Hydroxide + Simethicone',
    brand: 'Digene Gel',
    maker: 'Abbott Healthcare',
    use: 'Quick relief from acidity, bloating, and indigestion',
    packSize: '200 ml bottle',
    qty: 50,
    mrp: '148',
    rx: 'No',
    artKey: 'antacid',
  },
  {
    id: 'vitamin-d3-60k',
    name: 'Vitamin D3 60,000 IU',
    generic: 'Cholecalciferol',
    brand: 'Uprise-D3 / Calcirol',
    maker: 'Alkem / Cadila',
    use: 'Vitamin D deficiency, bone strength, and immunity',
    packSize: 'Pack of 4 softgels',
    qty: 38,
    mrp: '135',
    rx: 'No',
    artKey: 'vitamin-d3',
  },
  {
    id: 'povidone-iodine-ointment',
    name: 'Antiseptic Ointment',
    generic: 'Povidone-Iodine 5% w/w',
    brand: 'Betadine',
    maker: 'Win-Medicare',
    use: 'Minor cuts, scrapes, wounds, and first-aid protection',
    packSize: '20 g tube',
    qty: 62,
    mrp: '124',
    rx: 'No',
    artKey: 'ointment',
  },
  {
    id: 'metformin-500',
    name: 'Metformin 500 mg',
    generic: 'Metformin Hydrochloride SR',
    brand: 'Glycomet 500 SR',
    maker: 'USV Private Limited',
    use: 'Blood sugar management in Type 2 diabetes',
    packSize: 'Strip of 20 tablets',
    qty: 0,
    mrp: '48',
    rx: 'Yes',
    artKey: 'metformin',
  },
];

export const DOCTORS_DATA: DoctorProfile[] = [
  {
    id: 'dr-rajesh-gupta',
    name: 'Dr. Rajesh Gupta',
    qualification: 'MBBS, MD (General Medicine)',
    specialty: 'General Physician',
    days: 'Monday – Saturday',
    timings: '9:00 AM – 1:00 PM · 5:00 PM – 8:00 PM',
    focus: 'Fever, blood pressure, diabetes, seasonal viral illness, and family healthcare.',
    accentColor: '#0b6b4f',
  },
  {
    id: 'dr-sunita-verma',
    name: 'Dr. Sunita Verma',
    qualification: 'MBBS, DGO',
    specialty: 'Gynaecologist & Women’s Health',
    days: 'Monday – Friday',
    timings: '10:00 AM – 2:00 PM',
    focus: 'Maternal care, prenatal guidance, nutritional support, and women’s wellness.',
    accentColor: '#8a3d52',
  },
  {
    id: 'dr-amit-sharma',
    name: 'Dr. Amit Sharma',
    qualification: 'MBBS, DCH',
    specialty: 'Child Specialist (Paediatrician)',
    days: 'Tuesday – Saturday',
    timings: '4:00 PM – 7:30 PM',
    focus: 'Child growth checkups, fever & cough care, hydration, and routine vaccinations.',
    accentColor: '#1f5673',
  },
];

export const TERMS_ITEMS = [
  {
    title: 'General Information Only',
    body: 'Medicine details, salts, and uses shown on this website are for general customer awareness only and do not replace advice from a qualified doctor or registered pharmacist.',
  },
  {
    title: 'Prescription Requirement (Schedule H / H1)',
    body: 'Prescription-only medicines (marked “Rx required”) are dispensed strictly against a valid original prescription issued by a registered medical practitioner.',
  },
  {
    title: 'Stock Availability & MRP',
    body: 'Online stock quantities and indicative MRP values are updated periodically. Final availability and batch-printed MRP verified at the Gupta Medical counter will apply at billing.',
  },
  {
    title: 'Return & Exchange Policy',
    body: 'Unopened, undamaged medicines in original sealed strips with a valid purchase bill may be exchanged or returned within 7 days. Cold-chain items, opened strips, syrups, and surgicals are non-returnable.',
  },
  {
    title: 'Emergency Care Notice',
    body: 'For serious symptoms, chest pain, breathing trouble, severe allergic reactions, or medical emergencies, please visit the nearest hospital immediately or call 108 / 112.',
  },
  {
    title: 'Privacy & No Online Payments',
    body: 'This website is strictly for viewing medicines, shop details, and contact information. No online payments, passwords, or personal medical records are collected here.',
  },
] as const;
