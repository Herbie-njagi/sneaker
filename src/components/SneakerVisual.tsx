import { useEffect, useState } from 'react';
import { resolveProductImage, type SneakerProduct } from '../data/products';

interface SneakerVisualProps {
  product: SneakerProduct;
  className?: string;
  hoverZoom?: boolean;
}

export function SneakerVisual({ product, className = '', hoverZoom = true }: SneakerVisualProps) {
  const imageSrc = resolveProductImage(product);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [imageSrc]);

  if (imageSrc && !imgError) {
    return (
      <div className={`relative overflow-hidden bg-[#F2E5EA] ${className}`}>
        <img
          src={imageSrc}
          alt={`${product.name} sneaker in ${product.colorway}`}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className={`h-full w-full object-cover transition-transform duration-300 hf-ease ${
            hoverZoom ? 'group-hover:scale-[1.04]' : ''
          }`}
        />
      </div>
    );
  }

  const palette = product.svgPalette ?? {
    upper: '#FDF2F6',
    accent: '#BE185D',
    sole: '#1E1318',
    lace: '#831843',
  };

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden bg-gradient-to-br from-[#F7E4EC] via-[#F2DDE6] to-[#EBD0DC] p-6 ${className}`}
    >
      <svg
        viewBox="0 0 320 180"
        role="img"
        aria-label={`${product.name} sneaker illustration in ${product.colorway}`}
        className={`h-auto w-full max-w-[280px] drop-shadow-sm transition-transform duration-300 hf-ease ${
          hoverZoom ? 'group-hover:-translate-y-1 group-hover:scale-[1.04]' : ''
        }`}
      >
        <ellipse cx="164" cy="154" rx="126" ry="9" fill="#1E1318" fillOpacity="0.14" />
        <path
          d="M28 118 L286 118 Q298 118 295 133 Q291 148 270 148 L52 148 Q26 148 28 131 Z"
          fill="#FFFFFF"
          stroke={palette.sole}
          strokeOpacity="0.22"
          strokeWidth="1.5"
        />
        <path
          d="M32 138 Q50 146 80 146 L266 146 Q285 146 291 136 L293 139 Q286 150 266 150 L54 150 Q31 150 32 138 Z"
          fill={palette.sole}
        />
        <path
          d="M36 118 L38 72 Q38 60 52 58 L98 52 Q122 46 138 26 Q149 16 164 21 L182 32 Q204 58 238 68 Q274 78 286 100 Q292 112 286 118 Z"
          fill={palette.upper}
          stroke="#1E1318"
          strokeOpacity="0.18"
          strokeWidth="1.5"
        />
        <path
          d="M232 67 Q272 78 286 100 Q292 112 286 118 L242 118 Q246 92 232 67 Z"
          fill={palette.accent}
        />
        <path
          d="M78 112 Q122 98 162 64 L182 78 Q142 112 94 118 Z"
          fill={palette.accent}
          fillOpacity="0.9"
        />
        <path
          d="M138 26 Q149 16 164 21 L182 32 Q170 40 156 40 Q142 40 138 26 Z"
          fill={palette.sole}
          fillOpacity="0.85"
        />
        <path
          d="M146 44 L166 54 M160 36 L180 48 M174 30 L194 44"
          stroke={palette.lace}
          strokeWidth="3.2"
          strokeLinecap="round"
          fill="none"
        />
      </svg>
    </div>
  );
}
