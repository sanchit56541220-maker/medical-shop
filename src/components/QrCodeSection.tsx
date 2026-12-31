import { useMemo } from 'react';
import { Download, Eye, Printer } from 'lucide-react';
import { generateQrMatrix, qrMatrixToSvg } from '../utils/qrcode';
import { MedicalCross } from './MedicalCross';

interface QrCodeSectionProps {
  shopName: string;
  hours: string;
  address: string;
  onPreviewScan: () => void;
}

export function QrCodeSection({
  shopName,
  hours,
  address,
  onPreviewScan,
}: QrCodeSectionProps) {
  const scanUrl = useMemo(() => {
    if (typeof window === 'undefined') return 'https://sanchit56541220-maker.github.io/medical-shop/?view=scan';
    const base = `${window.location.origin}${window.location.pathname}`;
    return `${base}?view=scan`;
  }, []);

  const { matrix, pathData, svgSize, svgString } = useMemo(() => {
    const m = generateQrMatrix(scanUrl, 'M');
    const cell = 6;
    const margin = 3;
    const pad = margin * cell;
    const size = m.count * cell + pad * 2;
    let d = '';
    for (let r = 0; r < m.count; r++) {
      for (let c = 0; c < m.count; c++) {
        if (m.modules[r][c]) {
          const x = c * cell + pad;
          const y = r * cell + pad;
          d += `M${x},${y}h${cell}v${cell}h-${cell}z`;
        }
      }
    }
    return {
      matrix: m,
      pathData: d,
      svgSize: size,
      svgString: qrMatrixToSvg(m, cell, margin),
    };
  }, [scanUrl]);

  const handleDownloadSvg = () => {
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gupta-medical-qr.svg';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <section id="qr-code" className="scroll-mt-20">
      <div className="mb-6">
        <h2 className="text-2xl sm:text-3xl font-bold text-[#072e23] tracking-tight">
          QR Code
        </h2>
        <p className="text-sm text-[#466159] mt-1">
          Scan this QR code with any phone camera to open only Medicines, Doctors, and Shop Details.
        </p>
      </div>

      <div className="bg-white border border-[#d4e4dc] rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-5">
          <div className="space-y-2">
            <h3 className="text-xl font-bold text-[#072e23]">
              Quick Counter Scan
            </h3>
            <p className="text-sm text-[#466159] leading-relaxed max-w-xl">
              Print and keep this QR poster at the {shopName} counter. When a customer scans it, they go directly to a simple, fast view showing only:
            </p>
          </div>

          <ul className="space-y-2 text-sm text-[#0f261f]">
            <li className="flex items-center gap-2.5">
              <span className="font-mono text-xs font-semibold text-[#0b6b4f] tabular-nums">01.</span>
              <span>Medicines list with stock status, salt, use, and MRP</span>
            </li>
            <li className="flex items-center gap-2.5">
              <span className="font-mono text-xs font-semibold text-[#0b6b4f] tabular-nums">02.</span>
              <span>Doctors information with specialties and timings</span>
            </li>
            <li className="flex items-center gap-2.5">
              <span className="font-mono text-xs font-semibold text-[#0b6b4f] tabular-nums">03.</span>
              <span>Shop details including licences, pharmacist, and hours</span>
            </li>
          </ul>

          <div className="pt-1">
            <p className="text-xs text-[#466159] mb-1">Scan link</p>
            <p className="font-mono text-xs text-[#072e23] break-all bg-[#f2f7f4] border border-[#d4e4dc] rounded-lg px-3 py-2">
              {scanUrl}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onPreviewScan}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0b6b4f] hover:bg-[#08563f] text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Eye className="w-4 h-4" aria-hidden="true" />
              Preview Scan View
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#c7dbd1] hover:border-[#0b6b4f] text-[#0f261f] text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              Print Poster
            </button>
            <button
              type="button"
              onClick={handleDownloadSvg}
              className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#c7dbd1] hover:border-[#0b6b4f] text-[#0f261f] text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              Download QR
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 flex justify-center">
          <div
            id="qr-poster"
            className="w-full max-w-[300px] bg-white border-[5px] border-[#0b6b4f] rounded-2xl p-5 text-center space-y-3"
          >
            <div className="flex items-center justify-center gap-2">
              <MedicalCross className="w-5 h-5 shrink-0" />
              <p
                className="text-lg font-bold text-[#072e23] leading-tight"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {shopName}
              </p>
            </div>
            <p className="text-xs font-medium text-[#466159]">
              Scan for Medicines, Doctors &amp; Shop Details
            </p>
            <div className="w-52 h-52 mx-auto rounded-lg overflow-hidden border border-[#e3ede7] bg-white">
              {matrix && (
                <svg
                  viewBox={`0 0 ${svgSize} ${svgSize}`}
                  className="w-full h-full block"
                  role="img"
                  aria-label={`QR code for ${shopName} medicines, doctors, and shop details`}
                >
                  <rect width={svgSize} height={svgSize} fill="#ffffff" />
                  <path d={pathData} fill="#072e23" />
                </svg>
              )}
            </div>
            <div className="border-t border-[#ebf2ee] pt-2.5 text-[11px] text-[#466159] space-y-0.5">
              <p className="font-semibold text-[#0f261f]">{hours}</p>
              <p className="truncate">{address}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
