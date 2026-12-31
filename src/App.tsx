import { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  Stethoscope,
  UserRound,
  X,
} from 'lucide-react';
import {
  DOCTORS_DATA,
  MEDICINES_DATA,
  SHOP_DATA,
  TERMS_ITEMS,
} from './data/catalog';
import { MedicalCross } from './components/MedicalCross';
import { MedicineThumb } from './components/MedicineThumb';
import { PillStrip } from './components/PillStrip';
import { QrCodeSection } from './components/QrCodeSection';

type StockFilter = 'all' | 'in' | 'out' | 'rx';

function readScanMode(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('view') === 'scan' || window.location.hash === '#scan';
}

function cleanDigits(value: string): string {
  return value.replace(/\D/g, '');
}

export default function App() {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<StockFilter>('all');
  const [scanMode, setScanMode] = useState<boolean>(readScanMode);

  useEffect(() => {
    const sync = () => setScanMode(readScanMode());
    window.addEventListener('popstate', sync);
    window.addEventListener('hashchange', sync);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener('hashchange', sync);
    };
  }, []);

  const openScanMode = () => {
    setScanMode(true);
    const nextUrl = `${window.location.pathname}?view=scan`;
    window.history.pushState({}, '', nextUrl);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const shop = SHOP_DATA;
  const medicines = MEDICINES_DATA;
  const doctors = DOCTORS_DATA;

  const phoneDigits = cleanDigits(shop.phone);
  const waDigits = cleanDigits(shop.whatsapp);
  const waUrl = waDigits
    ? `https://wa.me/${waDigits.length === 10 ? `91${waDigits}` : waDigits}`
    : '';
  const mapsUrl = `https://maps.google.com/?q=${encodeURIComponent(
    `${shop.name} ${shop.address}`.trim(),
  )}`;

  const inStockTotal = useMemo(
    () => medicines.filter((m) => m.qty > 0).length,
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

  return (
    <div className="min-h-screen flex flex-col bg-[#f2f7f4] text-[#0f261f]">
      {/* Clean 3-zone Top Navigation (Customer-only — no Owner Panel) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#d4e4dc]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href={scanMode ? '#medicines' : '#top'}
            className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-[#072e23] whitespace-nowrap shrink-0"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            <MedicalCross className="w-5 h-5 shrink-0" />
            <span>{shop.name}</span>
          </a>

          <nav
            aria-label="Primary navigation"
            className={`${scanMode ? 'flex gap-4 sm:gap-7' : 'hidden md:flex gap-7'} items-center text-xs sm:text-sm font-medium text-[#466159]`}
          >
            <a
              href="#medicines"
              className="hover:text-[#072e23] transition-colors whitespace-nowrap shrink-0"
            >
              Medicines
            </a>
            <a
              href="#doctors"
              className="hover:text-[#072e23] transition-colors whitespace-nowrap shrink-0"
            >
              Doctors
            </a>
            <a
              href="#shop-details"
              className="hover:text-[#072e23] transition-colors whitespace-nowrap shrink-0"
            >
              Shop Details
            </a>
            {!scanMode && (
              <>
                <a
                  href="#qr-code"
                  className="hover:text-[#072e23] transition-colors whitespace-nowrap shrink-0"
                >
                  QR Code
                </a>
                <a
                  href="#contact"
                  className="hover:text-[#072e23] transition-colors whitespace-nowrap shrink-0"
                >
                  Contact
                </a>
              </>
            )}
          </nav>

          {!scanMode && (
            <a
              href={mapsUrl}
              target="_blank"
              rel="noreferrer"
              className="px-4 py-2 text-sm font-semibold text-white bg-[#0b6b4f] hover:bg-[#08563f] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Directions
            </a>
          )}
        </div>
      </header>

      {/* Hero Section (hidden in QR scan mode so only Medicines, Doctors & Shop Details show) */}
      {!scanMode && (
      <section
        id="top"
        className="bg-[#072e23] text-white pt-14 sm:pt-20 overflow-hidden"
      >
        <div className="max-w-6xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch pb-10 sm:pb-14">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-sm text-[#9ccab6] mb-3">
              {shop.hours}
              <span aria-hidden="true"> · </span>
              <span>Main Market Road</span>
            </p>
            <h1 className="text-[clamp(2.2rem,4.6vw,3.6rem)] font-bold leading-[1.12] tracking-[-0.02em] text-white mb-5 max-w-xl">
              {shop.name}
            </h1>
            <p className="text-base sm:text-lg text-[#cbe3d8] leading-relaxed max-w-lg mb-8">
              Check medicine availability, salt composition, general use, consulting doctor timings, and store details before visiting the counter.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <a
                href="#medicines"
                className="px-6 py-3 bg-[#d92d38] hover:bg-[#be222c] text-white font-semibold text-sm rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Search Medicines
              </a>
              <a
                href="#doctors"
                className="px-6 py-3 border border-white/30 hover:border-white/60 text-white font-semibold text-sm rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                View Doctors
              </a>
            </div>
          </div>

          <div className="lg:col-span-5 flex items-center justify-center lg:justify-end">
            <PillStrip />
          </div>
        </div>

        {/* Continuous ECG heartbeat line */}
        <svg
          className="w-full h-14 block"
          viewBox="0 0 1400 56"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M0 32H380l18-18 22 36 22-46 22 28H880l18-18 22 36 22-46 22 28H1400"
            fill="none"
            stroke="rgba(94,224,168,0.18)"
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
      )}

      <main className={`flex-1 max-w-6xl w-full mx-auto px-5 sm:px-8 ${scanMode ? 'py-8 sm:py-10 space-y-12' : 'py-14 sm:py-16 space-y-20'}`}>
        {/* Medicines Catalog */}
        <section id="medicines" className="scroll-mt-20">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#072e23] tracking-tight">
                Medicines
              </h2>
              <p className="text-sm text-[#466159] mt-1 tabular-nums">
                {`${filtered.length} shown · ${inStockTotal} of ${medicines.length} in stock · Updated ${shop.updatedLabel}`}
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Filter medicines by stock status"
              className="inline-flex items-center gap-1 p-1 bg-[#e1ede7] rounded-lg self-start md:self-auto"
            >
              {(
                [
                  ['all', 'All'],
                  ['in', 'In Stock'],
                  ['out', 'Out of Stock'],
                  ['rx', 'Rx Required'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={filter === key}
                  onClick={() => setFilter(key)}
                  className={`px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    filter === key
                      ? 'bg-white text-[#072e23] shadow-xs'
                      : 'text-[#466159] hover:text-[#072e23]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="relative max-w-xl mb-8">
            <Search
              className="w-4 h-4 text-[#466159] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search medicine name, salt, brand, or illness"
              aria-label="Search medicines"
              className="w-full pl-11 pr-10 py-3 bg-white border border-[#c7dbd1] rounded-xl text-[15px] text-[#0f261f] placeholder:text-[#6c857d] focus:border-[#0b6b4f] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#466159] hover:text-[#072e23] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {filtered.length === 0 ? (
            <div className="bg-white border border-[#d4e4dc] rounded-2xl p-10 text-center">
              <p className="text-base font-semibold text-[#072e23] mb-1">
                This medicine is not in the current list
              </p>
              <p className="text-sm text-[#466159] mb-5">
                Please try a different spelling, search by salt name, or ask at the Gupta Medical counter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setFilter('all');
                }}
                className="px-4 py-2 text-sm font-semibold border border-[#0b6b4f] text-[#0b6b4f] hover:bg-[#e8f3ee] rounded-lg transition-colors cursor-pointer"
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filtered.map((med) => {
                const inStock = med.qty > 0;
                return (
                  <article
                    key={med.id}
                    className="group bg-white border border-[#d4e4dc] rounded-2xl p-5 flex flex-col transition-transform duration-150 hover:-translate-y-0.5"
                  >
                    <MedicineThumb
                      name={med.name}
                      image={med.image}
                      artKey={med.artKey}
                    />

                    <div className="flex items-center justify-between gap-2 text-xs font-semibold mb-1.5">
                      <span
                        className={`tabular-nums ${
                          inStock ? 'text-[#0b6b4f]' : 'text-[#c2242f]'
                        }`}
                      >
                        {inStock ? `In stock · ${med.qty} units` : 'Out of stock'}
                      </span>
                      {med.rx === 'Yes' && (
                        <span className="text-[#8a5300]">Rx required</span>
                      )}
                    </div>

                    <h3 className="text-lg font-bold text-[#072e23] leading-snug mb-3">
                      {med.name}
                    </h3>

                    <dl className="border-t border-[#ebf2ee] pt-3 space-y-1.5 text-sm text-[#466159]">
                      <div className="flex gap-2">
                        <dt className="font-semibold text-[#0f261f] shrink-0 w-18">Salt</dt>
                        <dd className="min-w-0 break-words">{med.generic}</dd>
                      </div>
                      <div className="flex gap-2">
                        <dt className="font-semibold text-[#0f261f] shrink-0 w-18">Brand</dt>
                        <dd className="min-w-0 break-words">{med.brand}</dd>
                      </div>
                      <div className="flex gap-2">
                        <dt className="font-semibold text-[#0f261f] shrink-0 w-18">Company</dt>
                        <dd className="min-w-0 break-words">{med.maker}</dd>
                      </div>
                      <div className="flex gap-2">
                        <dt className="font-semibold text-[#0f261f] shrink-0 w-18">Use</dt>
                        <dd className="min-w-0 break-words">{med.use}</dd>
                      </div>
                    </dl>

                    <div className="mt-auto pt-4">
                      <div className="border-t border-[#ebf2ee] pt-3 flex items-baseline justify-between gap-2 text-xs sm:text-[13px] tabular-nums">
                        <span className="font-mono font-medium text-[#072e23]">
                          MRP ₹{med.mrp}
                        </span>
                        <span className="text-[#466159]">{med.packSize}</span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          <p className="mt-8 text-xs sm:text-sm text-[#466159] max-w-3xl">
            Product images are indicative. Always verify medicine name, expiry date, and printed batch MRP at the counter, and take medicines only on the advice of a doctor or pharmacist.
          </p>
        </section>

        {/* Consulting Doctors Information */}
        <section id="doctors" className="scroll-mt-20">
          <div className="mb-6">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#072e23] tracking-tight">
              Doctors Information
            </h2>
            <p className="text-sm text-[#466159] mt-1">
              Consultation schedule near Gupta Medical — please confirm availability before visiting.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {doctors.map((doc) => (
              <article
                key={doc.id}
                className="bg-white border border-[#d4e4dc] rounded-2xl p-6 flex flex-col"
              >
                <div className="flex items-start gap-4 mb-4">
                  <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: doc.accentColor }}
                    aria-hidden="true"
                  >
                    <Stethoscope className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-lg font-bold text-[#072e23] leading-snug">
                      {doc.name}
                    </h3>
                    <p className="text-xs font-medium text-[#466159] mt-0.5">
                      {doc.qualification}
                    </p>
                  </div>
                </div>

                <p className="text-sm font-semibold text-[#0b6b4f] mb-2">
                  {doc.specialty}
                </p>
                <p className="text-sm text-[#466159] leading-relaxed mb-4">
                  {doc.focus}
                </p>

                <div className="mt-auto border-t border-[#ebf2ee] pt-3.5 space-y-1 text-xs text-[#0f261f] tabular-nums">
                  <p className="font-semibold">{doc.days}</p>
                  <p className="flex items-center gap-1.5 text-[#466159]">
                    <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{doc.timings}</span>
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Shop Details */}
        <section id="shop-details" className="scroll-mt-20">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#072e23] tracking-tight mb-6">
            Shop Details
          </h2>

          <div className="bg-white border border-[#d4e4dc] rounded-2xl p-6 sm:p-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            <div>
              <h3 className="text-sm font-semibold text-[#0b6b4f] mb-2">
                Registered Pharmacist
              </h3>
              <div className="flex items-start gap-3.5">
                <div
                  className="w-14 h-16 rounded-lg bg-[#e8f2ed] border border-[#d4e4dc] flex items-center justify-center text-[#0b6b4f] shrink-0"
                  aria-hidden="true"
                >
                  <UserRound className="w-6 h-6" />
                </div>
                <div className="text-sm text-[#0f261f] leading-relaxed min-w-0">
                  <p className="font-semibold">{shop.pharmacist}</p>
                  <p className="text-[#466159] text-xs mt-1">{shop.regno}</p>
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[#0b6b4f] mb-2">
                Drug Licence
              </h3>
              <p className="text-sm text-[#0f261f] whitespace-pre-line leading-relaxed">
                {shop.licences}
              </p>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[#0b6b4f] mb-2">
                Store &amp; Owner
              </h3>
              <p className="text-sm text-[#0f261f] leading-relaxed">{shop.owner}</p>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[#0b6b4f] mb-2">
                Address
              </h3>
              <p className="text-sm text-[#0f261f] leading-relaxed">
                {shop.address}
              </p>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[#0b6b4f] mb-2">
                Opening Hours
              </h3>
              <p className="text-sm text-[#0f261f] leading-relaxed">{shop.hours}</p>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[#0b6b4f] mb-2">
                GST &amp; Billing
              </h3>
              <p className="text-sm text-[#0f261f] leading-relaxed">{shop.gst}</p>
            </div>
          </div>
        </section>

        {/* Full-site sections hidden in QR scan mode */}
        {!scanMode && (
          <>
            {/* Contact Section */}
            <section id="contact" className="scroll-mt-20">
              <div className="bg-white border border-[#d4e4dc] rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                  <h2 className="text-2xl font-bold text-[#072e23] tracking-tight">
                    Contact {shop.name}
                  </h2>
                  <p className="text-sm text-[#466159] mt-1">
                    Visit our counter directly or use directions below for store navigation.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  {phoneDigits && (
                    <a
                      href={`tel:${phoneDigits}`}
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0b6b4f] hover:bg-[#08563f] text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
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
                      className="inline-flex items-center gap-2 px-5 py-2.5 border border-[#0b6b4f] text-[#0b6b4f] hover:bg-[#e8f3ee] text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
                    >
                      <MessageCircle className="w-4 h-4" aria-hidden="true" />
                      WhatsApp
                    </a>
                  )}
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#d92d38] hover:bg-[#be222c] text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
                  >
                    <MapPin className="w-4 h-4" aria-hidden="true" />
                    Get Directions
                  </a>
                </div>
              </div>
            </section>

            {/* Printable QR Code opening focused Scan View */}
            <QrCodeSection
              shopName={shop.name}
              hours={shop.hours}
              address={shop.address}
              onPreviewScan={openScanMode}
            />

            {/* Terms & Conditions */}
            <section id="terms" className="scroll-mt-20">
              <div className="mb-6">
                <h2 className="text-2xl sm:text-3xl font-bold text-[#072e23] tracking-tight">
                  Terms &amp; Conditions
                </h2>
                <p className="text-sm text-[#466159] mt-1">
                  Important information for customers visiting {shop.name}.
                </p>
              </div>

              <div className="bg-white border border-[#d4e4dc] rounded-2xl p-6 sm:p-8 grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-6">
                {TERMS_ITEMS.map((item, idx) => (
                  <div key={item.title} className="space-y-1.5">
                    <h3 className="text-sm font-bold text-[#072e23]">
                      <span className="font-mono text-[#0b6b4f] mr-1.5 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      {item.title}
                    </h3>
                    <p className="text-sm text-[#466159] leading-relaxed">
                      {item.body}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </main>

      {/* Customer-only Footer (minimal in QR scan mode) */}
      {!scanMode && (
      <footer className="bg-[#072e23] text-[#cbe3d8] py-8 px-5 sm:px-8 mt-auto">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm">
          <div>
            <p className="font-semibold text-white">{shop.name}</p>
            <p className="text-xs text-[#9ccab6] mt-0.5">{shop.address}</p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs">
            <a href="#medicines" className="hover:text-white transition-colors whitespace-nowrap">
              Medicines
            </a>
            <a href="#doctors" className="hover:text-white transition-colors whitespace-nowrap">
              Doctors
            </a>
            <a href="#shop-details" className="hover:text-white transition-colors whitespace-nowrap">
              Shop Details
            </a>
            <a href="#qr-code" className="hover:text-white transition-colors whitespace-nowrap">
              QR Code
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
      )}
    </div>
  );
}
