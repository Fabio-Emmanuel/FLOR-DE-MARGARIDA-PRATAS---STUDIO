import React from 'react';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  className?: string;
}

export const Logo: React.FC<LogoProps> = ({
  size = 'md',
  showText = true,
  className = '',
}) => {
  const iconDimensions = {
    sm: 'w-8 h-8',
    md: 'w-10 h-10',
    lg: 'w-14 h-14',
    xl: 'w-20 h-20',
  }[size];

  const textSize = {
    sm: 'text-sm',
    md: 'text-base',
    lg: 'text-xl',
    xl: 'text-2xl',
  }[size];

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      {/* SVG Emblem fiel à imagem anexada da marca */}
      <div className={`relative shrink-0 ${iconDimensions}`}>
        <svg
          viewBox="0 0 100 100"
          className="w-full h-full text-stone-900"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Círculo com abertura para a haste floral à esquerda */}
          <path
            d="M 24 36 A 38 38 0 1 1 24 64"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />

          {/* 3 pontos delicados no arco direito */}
          <circle cx="90" cy="40" r="1.6" fill="currentColor" />
          <circle cx="91" cy="50" r="1.6" fill="currentColor" />
          <circle cx="90" cy="60" r="1.6" fill="currentColor" />

          {/* Haste botânica da Margarida à esquerda */}
          <path
            d="M 23 68 C 21 54 18 42 16 38"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />

          {/* Folhinhas da haste */}
          {/* Folha 1 esquerda inferior */}
          <path
            d="M 21 64 C 14 62 10 59 13 54 C 17 56 20 60 21 64 Z"
            stroke="currentColor"
            strokeWidth="1.4"
            fill="none"
          />
          {/* Folha 1 direita inferior */}
          <path
            d="M 20 61 C 25 57 28 53 26 49 C 22 52 20 57 20 61 Z"
            stroke="currentColor"
            strokeWidth="1.4"
            fill="none"
          />
          {/* Folha 2 esquerda superior */}
          <path
            d="M 18 53 C 12 51 9 47 11 43 C 15 45 17 49 18 53 Z"
            stroke="currentColor"
            strokeWidth="1.4"
            fill="none"
          />
          {/* Folha 2 direita superior */}
          <path
            d="M 17 50 C 22 47 24 43 23 39 C 19 42 17 46 17 50 Z"
            stroke="currentColor"
            strokeWidth="1.4"
            fill="none"
          />

          {/* Receptáculo da flor */}
          <path
            d="M 14 38 L 19 38 L 16.5 42 Z"
            fill="currentColor"
          />

          {/* Pétalas da flor da margarida */}
          <path
            d="M 14 38 C 12 34 11 31 13 29 C 15 29 16 33 16.5 38 C 17 33 18 29 20 29 C 22 31 21 34 19 38"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinejoin="round"
            fill="none"
          />
          <path
            d="M 16.5 38 C 16.5 33 16.5 30 16.5 28"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
          />

          {/* Letra M central moderna e sofisticada */}
          <path
            d="M 37 68 L 37 32 L 50 56 L 63 32 L 63 68"
            stroke="currentColor"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="miter"
          />
        </svg>
      </div>

      {showText && (
        <div className="flex flex-col">
          <span
            className={`font-serif font-medium tracking-wide text-stone-900 leading-tight ${textSize}`}
            style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
          >
            Flor de Margarida
          </span>
          <span className="text-[10px] sm:text-[11px] font-semibold tracking-[0.25em] text-stone-500 uppercase -mt-0.5">
            Pratas
          </span>
        </div>
      )}
    </div>
  );
};
