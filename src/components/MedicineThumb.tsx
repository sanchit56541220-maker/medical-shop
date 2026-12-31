import { useState } from 'react';
import { type MedicineArtKey } from '../data/catalog';

interface MedicineThumbProps {
  name: string;
  image?: string;
  artKey?: MedicineArtKey;
  size?: 'default' | 'sm';
}

export function CustomPackArt({ artKey }: { artKey: MedicineArtKey }) {
  switch (artKey) {
    case 'ibuprofen':
      return (
        <svg viewBox="0 0 320 240" className="w-full h-full" aria-hidden="true">
          <rect width="320" height="240" fill="#eef2f0" />
          <ellipse cx="160" cy="186" rx="108" ry="18" fill="#072e23" opacity="0.08" />
          <g transform="rotate(-14 160 120)">
            <rect x="66" y="72" width="188" height="96" rx="14" fill="#d9e0e3" stroke="#b5c2c7" strokeWidth="2" />
            <rect x="74" y="80" width="172" height="80" rx="10" fill="#eef2f3" />
            {[0, 1, 2, 3].map((col) => (
              <g key={col}>
                <ellipse cx={102 + col * 38} cy={104} rx="14" ry="11" fill="#e26d8a" />
                <ellipse cx={102 + col * 38} cy={101} rx="10" ry="6" fill="#f39cb2" opacity="0.65" />
                <ellipse cx={102 + col * 38} cy={136} rx="14" ry="11" fill="#e26d8a" />
                <ellipse cx={102 + col * 38} cy={133} rx="10" ry="6" fill="#f39cb2" opacity="0.65" />
              </g>
            ))}
          </g>
        </svg>
      );
    case 'azithromycin':
      return (
        <svg viewBox="0 0 320 240" className="w-full h-full" aria-hidden="true">
          <rect width="320" height="240" fill="#edf1f5" />
          <ellipse cx="164" cy="188" rx="96" ry="16" fill="#102a43" opacity="0.09" />
          <rect x="92" y="54" width="136" height="88" rx="8" fill="#ffffff" stroke="#d0d9e2" strokeWidth="2" />
          <rect x="92" y="114" width="136" height="28" rx="0" fill="#235789" />
          <rect x="92" y="134" width="136" height="8" rx="4" fill="#1a436b" />
          <rect x="74" y="150" width="172" height="36" rx="12" fill="#d8e0e8" stroke="#b6c2cf" strokeWidth="2" />
          {[0, 1, 2, 3, 4].map((i) => (
            <ellipse key={i} cx={98 + i * 31} cy={168} rx="10" ry="7" fill="#ffffff" stroke="#c5d1dc" strokeWidth="1.5" />
          ))}
        </svg>
      );
    case 'antacid':
      return (
        <svg viewBox="0 0 320 240" className="w-full h-full" aria-hidden="true">
          <rect width="320" height="240" fill="#eaf4ef" />
          <ellipse cx="160" cy="196" rx="68" ry="13" fill="#072e23" opacity="0.1" />
          <rect x="136" y="42" width="48" height="22" rx="6" fill="#0b6b4f" />
          <rect x="142" y="62" width="36" height="16" fill="#d7ebe2" />
          <rect x="116" y="76" width="88" height="118" rx="22" fill="#ffffff" stroke="#bdd6c9" strokeWidth="2" />
          <rect x="122" y="106" width="76" height="62" rx="6" fill="#138a66" />
          <rect x="122" y="138" width="76" height="10" fill="#63d1aa" />
          <circle cx="144" cy="122" r="7" fill="#ffffff" opacity="0.8" />
          <circle cx="166" cy="126" r="5" fill="#d7f5ea" opacity="0.85" />
        </svg>
      );
    case 'vitamin-d3':
      return (
        <svg viewBox="0 0 320 240" className="w-full h-full" aria-hidden="true">
          <rect width="320" height="240" fill="#f7f4eb" />
          <ellipse cx="160" cy="192" rx="82" ry="14" fill="#5c4308" opacity="0.09" />
          <rect x="116" y="54" width="88" height="24" rx="6" fill="#e59b2d" />
          <rect x="110" y="76" width="100" height="110" rx="18" fill="#ffffff" stroke="#e4d9bf" strokeWidth="2" />
          <rect x="112" y="108" width="96" height="44" fill="#f7c86b" />
          <circle cx="160" cy="130" r="14" fill="#fff4d6" />
          <circle cx="88" cy="176" r="10" fill="#f0a435" />
          <circle cx="232" cy="176" r="10" fill="#f0a435" />
          <ellipse cx="86" cy="173" rx="4" ry="2.5" fill="#ffe1a8" />
          <ellipse cx="230" cy="173" rx="4" ry="2.5" fill="#ffe1a8" />
        </svg>
      );
    case 'ointment':
      return (
        <svg viewBox="0 0 320 240" className="w-full h-full" aria-hidden="true">
          <rect width="320" height="240" fill="#f3f0eb" />
          <ellipse cx="162" cy="178" rx="108" ry="15" fill="#3a2818" opacity="0.09" />
          <g transform="rotate(-10 160 124)">
            <rect x="64" y="104" width="156" height="46" rx="8" fill="#ffffff" stroke="#d9cfc4" strokeWidth="2" />
            <rect x="64" y="104" width="22" height="46" rx="4" fill="#9c4221" />
            <rect x="112" y="104" width="66" height="46" fill="#c05621" opacity="0.88" />
            <polygon points="220,108 242,118 242,136 220,146" fill="#e6ddd3" />
            <rect x="240" y="114" width="20" height="26" rx="3" fill="#4a5568" />
          </g>
        </svg>
      );
    case 'metformin':
      return (
        <svg viewBox="0 0 320 240" className="w-full h-full" aria-hidden="true">
          <rect width="320" height="240" fill="#eff2f1" />
          <ellipse cx="160" cy="188" rx="104" ry="16" fill="#0f261f" opacity="0.08" />
          <rect x="86" y="54" width="148" height="84" rx="8" fill="#ffffff" stroke="#cbd5d0" strokeWidth="2" />
          <rect x="86" y="54" width="148" height="22" rx="6" fill="#3c5a52" />
          <g transform="translate(66,144)">
            <rect x="0" y="0" width="188" height="42" rx="12" fill="#d3dbd8" stroke="#b0beb9" strokeWidth="2" />
            {[0, 1, 2, 3, 4].map((i) => (
              <ellipse key={i} cx={24 + i * 35} cy={21} rx="12" ry="8" fill="#ffffff" stroke="#bcc7c3" strokeWidth="1.5" />
            ))}
          </g>
        </svg>
      );
  }
}

export function MedicineThumb({ name, image, artKey, size = 'default' }: MedicineThumbProps) {
  const [failed, setFailed] = useState(false);
  const sizeClass =
    size === 'sm'
      ? 'w-12 h-9 sm:w-14 sm:h-[42px]'
      : 'w-20 h-[60px] sm:w-24 sm:h-[72px]';

  return (
    <div className={`${sizeClass} shrink-0 overflow-hidden rounded-lg bg-[#eef3ef] border border-[#e3ede7]`}>
      {image && !failed ? (
        <img
          src={image}
          alt={name}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
        />
      ) : (
        <CustomPackArt artKey={artKey ?? 'metformin'} />
      )}
    </div>
  );
}
