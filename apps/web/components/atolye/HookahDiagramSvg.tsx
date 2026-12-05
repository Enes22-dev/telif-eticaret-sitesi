// ===========================================================
//  ATÖLYE HOOKAH DIAGRAM — görsel yok, SVG placeholder.
//  Üstteki 4 parçayı katman olarak render eder:
//  sers (üst) → lulesi (orta) → marpucu (sağ) → sisesi (alt)
// ===========================================================

export function HookahDiagramSvg() {
  return (
    <svg
      width="100%"
      height="100%"
      viewBox="0 0 240 520"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="Nargile şeması"
    >
      {/* ŞİŞESİ (bottle) */}
      <g id="sisesi">
        <path
          d="M120 310 C150 280 155 370 120 400 C85 430 90 370 120 310Z"
          fill="none"
          stroke="rgba(184,149,74,0.40)"
          strokeWidth="1.5"
        />
        <path d="M118 310 L118 285" stroke="rgba(184,149,74,0.40)" strokeWidth="1.5" />
      </g>

      {/* LÜLESİ (bowl) */}
      <g id="lulesi">
        <path
          d="M120 200 C140 180 140 230 120 250 C100 270 100 230 120 200Z"
          fill="none"
          stroke="rgba(184,149,74,0.40)"
          strokeWidth="1.5"
        />
      </g>

      {/* SERŞ (top) */}
      <g id="sers">
        <circle cx="120" cy="185" r="14" fill="none" stroke="rgba(184,149,74,0.40)" strokeWidth="1.5" />
        <path d="M112 175 L128 175 M120 170 L120 180" stroke="rgba(184,149,74,0.40)" strokeWidth="1.5" />
      </g>

      {/* MARPUÇU (hose) */}
      <g id="marpucu">
        <path
          d="M60 330 Q85 345 100 340 Q120 335 130 345"
          fill="none"
          stroke="rgba(184,149,74,0.40)"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </g>

      {/* Annotation labels */}
      <g id="annotations" opacity="0.55">
        <text x="185" y="185" fontSize="11" letterSpacing="1" fill="var(--atelier-gold, #B8954A)">
          SER
        </text>
        <text x="185" y="240" fontSize="11" letterSpacing="1" fill="var(--atelier-gold, #B8954A)">
          LÜLE
        </text>
        <text x="185" y="350" fontSize="11" letterSpacing="1" fill="var(--atelier-gold, #B8954A)">
          ŞİŞE
        </text>
        <text x="40" y="320" fontSize="11" letterSpacing="1" fill="var(--atelier-gold, #B8954A)">
          MARPUÇ
        </text>
      </g>
    </svg>
  );
}
