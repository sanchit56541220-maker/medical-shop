import { useMemo, useState } from 'react';
import {
  MapPin,
  MessageCircle,
  Phone,
  Search,
  UserRound,
  X,
} from 'lucide-react';
import { type MedicineRecord, type ShopDetails } from '../types/store';
import { MedicalCross } from './MedicalCross';
import { PillStrip } from './PillStrip';

type StockFilter = 'all' | 'in' | 'out' | 'rx';

interface StorefrontViewProps {
  shop: ShopDetails;
  medicines: MedicineRecord[];
  pharmacistPhoto: string;
  loading: boolean;
  onOpenAdmin: () => void;
}

function cleanDigits(value: string): string {
  return value.replace(/\D/g, '');
}

export function StorefrontView({
  shop,
  medicines,
  pharmacistPhoto,
  loading,
  onOpenAdmin,
}: StorefrontViewProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<StockFilter>('all');
  const [photoFailed, setPhotoFailed] = useState(false);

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

  const showPhoto = Boolean(shop.consent && pharmacistPhoto && !photoFailed);

  return (
    <div className="min-h-screen flex flex-col bg-[#f2f7f4] text-[#0f261f]">
      {/* Strictly 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#d4e4dc]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-[#072e23] whitespace-nowrap shrink-0 truncate max-w-[260px]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            <MedicalCross className="w-5 h-5 shrink-0" />
            <span className="truncate">{shop.name}</span>
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#466159]"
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
            <a
              href={mapsUrl}
              target="_blank"
              rel="noreferrer"
              className="hover:text-[#072e23] transition-colors whitespace-nowrap shrink-0"
            >
              Directions
            </a>
          </nav>

          <button
            type="button"
            onClick={onOpenAdmin}
            className="px-4 py-2 text-sm font-semibold text-white bg-[#0b6b4f] hover:bg-[#08563f] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Owner Panel
          </button>
        </div>
      </header>

      {/* Slim Sample Notice Banner (only when demo is enabled) */}
      {shop.demo && (
        <div
          role="status"
          className="bg-[#fff3d6] border-b border-[#ecd290] px-5 py-2 text-center text-xs sm:text-sm text-[#5c3c00]"
        >
          Sample information is displayed. Update real shop details and stock from the Owner Panel.
        </div>
      )}

      {/* Hero Section */}
      <section
        id="top"
        className="bg-[#072e23] text-white pt-14 sm:pt-20 overflow-hidden"
      >
        <div className="max-w-6xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch pb-10 sm:pb-14">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-sm text-[#9ccab6] mb-3">
              {shop.hours || 'Open daily'}
              {shop.address ? (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="truncate">{shop.address.split(',')[0]}</span>
                </>
              ) : null}
            </p>
            <h1 className="text-[clamp(2.15rem,4.6vw,3.5rem)] font-bold leading-[1.12] tracking-[-0.02em] text-white mb-5 max-w-xl">
              {shop.name}
            </h1>
            <p className="text-base sm:text-lg text-[#cbe3d8] leading-relaxed max-w-lg mb-8">
              Search medicines by name, salt composition, brand, or general use to check current stock availability before visiting the counter.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <a
                href="#medicines"
                className="px-6 py-3 bg-[#d92d38] hover:bg-[#be222c] text-white font-semibold text-sm rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Search Medicines
              </a>
              <a
                href={mapsUrl}
                target="_blank"
                rel="noreferrer"
                className="px-6 py-3 border border-white/30 hover:border-white/60 text-white font-semibold text-sm rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Get Directions
              </a>
            </div>
          </div>

          <div className="lg:col-span-5 flex items-center justify-center lg:justify-end">
            <PillStrip />
          </div>
        </div>

        {/* Continuous ECG pulse line */}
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

      <main className="flex-1 max-w-6xl w-full mx-auto px-5 sm:px-8 py-14 sm:py-16 space-y-20">
        {/* Medicines Catalog */}
        <section id="medicines" className="scroll-mt-20">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#072e23] tracking-tight">
                Medicines
              </h2>
              <p className="text-sm text-[#466159] mt-1 tabular-nums">
                {loading
                  ? 'Loading current stock…'
                  : `${filtered.length} shown · ${inStockTotal} of ${medicines.length} in stock · Last updated ${shop.updatedLabel || 'not yet'}`}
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

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="bg-white border border-[#d4e4dc] rounded-2xl p-6 animate-pulse space-y-4"
                >
                  <div className="h-3 w-24 bg-[#e1ede7] rounded" />
                  <div className="h-5 w-40 bg-[#e1ede7] rounded" />
                  <div className="space-y-2 pt-3 border-t border-[#ebf2ee]">
                    <div className="h-3.5 w-full bg-[#edf4f0] rounded" />
                    <div className="h-3.5 w-3/4 bg-[#edf4f0] rounded" />
                    <div className="h-3.5 w-5/6 bg-[#edf4f0] rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-white border border-[#d4e4dc] rounded-2xl p-10 text-center">
              <p className="text-base font-semibold text-[#072e23] mb-1">
                {medicines.length === 0
                  ? 'No medicines listed yet'
                  : 'This medicine is not in the current list'}
              </p>
              <p className="text-sm text-[#466159] mb-5">
                {medicines.length === 0
                  ? 'The shop owner can add stock from the Owner Panel.'
                  : 'Please try a different spelling, search by salt name, or ask at the shop.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                {(query || filter !== 'all') && (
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
                )}
                {waUrl && (
                  <a
                    href={`${waUrl}?text=${encodeURIComponent(
                      `Hello, is "${query || 'this medicine'}" available at ${shop.name}?`,
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2 text-sm font-semibold bg-[#0b6b4f] text-white hover:bg-[#08563f] rounded-lg transition-colors"
                  >
                    Ask on WhatsApp
                  </a>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filtered.map((med) => {
                const inStock = med.qty > 0;
                return (
                  <article
                    key={med.id}
                    className="bg-white border border-[#d4e4dc] rounded-2xl p-6 flex flex-col transition-transform duration-150 hover:-translate-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold mb-2">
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

                    <h3 className="text-lg font-bold text-[#072e23] leading-snug mb-4">
                      {med.name}
                    </h3>

                    <dl className="border-t border-[#ebf2ee] pt-3.5 space-y-2 text-sm text-[#466159]">
                      <div className="flex gap-2">
                        <dt className="font-semibold text-[#0f261f] shrink-0 w-18">Salt</dt>
                        <dd className="min-w-0 break-words">{med.generic || '—'}</dd>
                      </div>
                      <div className="flex gap-2">
                        <dt className="font-semibold text-[#0f261f] shrink-0 w-18">Brand</dt>
                        <dd className="min-w-0 break-words">{med.brand || '—'}</dd>
                      </div>
                      <div className="flex gap-2">
                        <dt className="font-semibold text-[#0f261f] shrink-0 w-18">Company</dt>
                        <dd className="min-w-0 break-words">{med.maker || '—'}</dd>
                      </div>
                      <div className="flex gap-2">
                        <dt className="font-semibold text-[#0f261f] shrink-0 w-18">Use</dt>
                        <dd className="min-w-0 break-words">{med.use || '—'}</dd>
                      </div>
                    </dl>

                    <div className="mt-auto pt-4">
                      <div className="border-t border-[#ebf2ee] pt-3 flex items-baseline justify-between gap-2 font-mono text-xs sm:text-[13px] text-[#072e23] tabular-nums">
                        <span>
                          MRP {med.mrp ? `₹${med.mrp}` : '—'}
                        </span>
                        {shop.hospital && (
                          <span className="text-[#466159]">
                            PTR {med.ptr ? `₹${med.ptr}` : '—'} · PTC {med.ptc ? `₹${med.ptc}` : '—'}
                          </span>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          <p className="mt-8 text-xs sm:text-sm text-[#466159] max-w-3xl">
            Medicine details are for general understanding only. Always purchase and take medicines on the advice of a registered doctor or pharmacist.
          </p>
        </section>

        {/* Shop Details & Regulatory Licences */}
        <section id="shop-details" className="scroll-mt-20">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#072e23] tracking-tight mb-6">
            Shop Details
          </h2>

          <div className="bg-white border border-[#d4e4dc] rounded-2xl p-6 sm:p-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            <div>
              <h3 className="text-sm font-semibold text-[#0b6b4f] mb-2">
                Registered Pharmacist
              </h3>
              <div className="flex items-start gap-4">
                {showPhoto ? (
                  <img
                    src={pharmacistPhoto}
                    alt={`Pharmacist ${shop.pharmacist}`}
                    referrerPolicy="no-referrer"
                    onError={() => setPhotoFailed(true)}
                    className="w-20 h-24 object-cover rounded-lg border border-[#d4e4dc] shrink-0"
                  />
                ) : (
                  <div
                    className="w-16 h-20 rounded-lg bg-[#e8f2ed] border border-[#d4e4dc] flex items-center justify-center text-[#0b6b4f] shrink-0"
                    aria-hidden="true"
                  >
                    <UserRound className="w-7 h-7" />
                  </div>
                )}
                <div className="text-sm text-[#0f261f] leading-relaxed min-w-0">
                  <p className="font-semibold">{shop.pharmacist || '—'}</p>
                  <p className="text-[#466159] font-mono text-xs mt-1 break-words tabular-nums">
                    Reg. No.: {shop.regno || '—'}
                  </p>
                </div>
              </div>
            </div>

            {shop.licences && (
              <div>
                <h3 className="text-sm font-semibold text-[#0b6b4f] mb-2">
                  Drug Licence
                </h3>
                <p className="text-sm text-[#0f261f] whitespace-pre-line leading-relaxed font-mono tabular-nums">
                  {shop.licences}
                </p>
              </div>
            )}

            {shop.owner && (
              <div>
                <h3 className="text-sm font-semibold text-[#0b6b4f] mb-2">
                  Licence Holder
                </h3>
                <p className="text-sm text-[#0f261f] leading-relaxed">{shop.owner}</p>
              </div>
            )}

            {shop.address && (
              <div>
                <h3 className="text-sm font-semibold text-[#0b6b4f] mb-2">
                  Address
                </h3>
                <p className="text-sm text-[#0f261f] whitespace-pre-line leading-relaxed">
                  {shop.address}
                </p>
              </div>
            )}

            {shop.hours && (
              <div>
                <h3 className="text-sm font-semibold text-[#0b6b4f] mb-2">
                  Opening Hours
                </h3>
                <p className="text-sm text-[#0f261f] leading-relaxed">{shop.hours}</p>
              </div>
            )}

            {shop.gst && (
              <div>
                <h3 className="text-sm font-semibold text-[#0b6b4f] mb-2">
                  GSTIN
                </h3>
                <p className="text-sm text-[#0f261f] font-mono tabular-nums leading-relaxed">
                  {shop.gst}
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Contact Section */}
        <section id="contact" className="scroll-mt-20">
          <div className="bg-white border border-[#d4e4dc] rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <h2 className="text-2xl font-bold text-[#072e23] tracking-tight">
                Contact Us
              </h2>
              <p className="text-sm text-[#466159] mt-1">
                Confirm prescription requirements, exact stock count, or store directions directly.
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
      </main>

      <footer className="bg-[#072e23] text-[#cbe3d8] py-8 px-5 sm:px-8 mt-auto">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm">
          <div>
            <p className="font-semibold text-white">{shop.name}</p>
            <p className="text-xs text-[#9ccab6] mt-0.5">{shop.address}</p>
          </div>
          <div className="flex items-center gap-6 text-xs">
            <a href="#medicines" className="hover:text-white transition-colors whitespace-nowrap">
              Medicines
            </a>
            <a href="#shop-details" className="hover:text-white transition-colors whitespace-nowrap">
              Shop Details
            </a>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="hover:text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              Owner Panel
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
