import React, { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Download, Share2, PlusSquare, X, Smartphone } from 'lucide-react';

interface PWAInstallButtonProps {
  variant?: 'header' | 'sidebar';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'header' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  // If already installed and running standalone, hide
  if (isInstalled) {
    return null;
  }

  // Chromium / Android / Desktop flow
  if (isInstallable) {
    if (variant === 'sidebar') {
      return (
        <button
          type="button"
          onClick={install}
          className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-stone-900 text-white hover:bg-stone-800 transition-all shadow-xs"
        >
          <span className="flex items-center gap-2">
            <Download className="w-4 h-4 text-stone-200" />
            <span>Instalar Aplicativo</span>
          </span>
          <span className="px-1.5 py-0.5 rounded text-[10px] bg-stone-700 text-stone-200">
            App
          </span>
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={install}
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold transition-all border border-stone-200"
        title="Instalar aplicativo"
      >
        <Download className="w-3.5 h-3.5 text-stone-700" />
        <span className="hidden sm:inline">Instalar App</span>
      </button>
    );
  }

  // iOS Safari flow (or general mobile browser)
  return (
    <>
      {variant === 'sidebar' ? (
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 border border-stone-200 transition-all"
        >
          <span className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-stone-600" />
            <span>{isIOS ? 'Instalar no iPhone' : 'Salvar como App'}</span>
          </span>
          <span className="text-[10px] text-stone-500 font-semibold">Guia</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-medium transition-colors border border-stone-200"
          title="Como salvar como App no celular"
        >
          <Smartphone className="w-3.5 h-3.5 text-stone-600" />
          <span className="hidden md:inline">{isIOS ? 'Instalar no iPhone' : 'Salvar App'}</span>
        </button>
      )}

      {/* Modal Guia Passo a Passo para iOS */}
      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl border border-stone-200 text-stone-900 relative">
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="absolute top-4 right-4 p-1 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Logo preview */}
            <div className="flex items-center gap-3.5 pb-4 border-b border-stone-100">
              <div className="w-12 h-12 rounded-xl bg-white shadow-xs border border-stone-200 overflow-hidden shrink-0 flex items-center justify-center p-1.5">
                <img
                  src="/apple-touch-icon.png"
                  alt="Flor de Margarida Logo"
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <h3 className="text-sm font-bold text-stone-900">Flor Margarida</h3>
                <p className="text-xs text-stone-500">Flor de Margarida Pratas</p>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              <h4 className="text-xs font-semibold text-stone-800 uppercase tracking-wider">
                Como instalar na tela do iPhone:
              </h4>

              <div className="flex items-start gap-3 p-2.5 bg-stone-50 rounded-xl border border-stone-100">
                <div className="w-6 h-6 rounded-lg bg-stone-200 flex items-center justify-center text-stone-700 shrink-0 mt-0.5">
                  <Share2 className="w-3.5 h-3.5" />
                </div>
                <div className="text-xs text-stone-700">
                  <strong className="text-stone-900 block font-semibold">Passo 1</strong>
                  No Safari, toque no ícone de <strong>Compartilhar</strong> (quadrado com seta para cima na barra inferior).
                </div>
              </div>

              <div className="flex items-start gap-3 p-2.5 bg-stone-50 rounded-xl border border-stone-100">
                <div className="w-6 h-6 rounded-lg bg-stone-200 flex items-center justify-center text-stone-700 shrink-0 mt-0.5">
                  <PlusSquare className="w-3.5 h-3.5" />
                </div>
                <div className="text-xs text-stone-700">
                  <strong className="text-stone-900 block font-semibold">Passo 2</strong>
                  Role a lista e toque em <strong>"Adicionar à Tela de Início"</strong>.
                </div>
              </div>

              <div className="flex items-start gap-3 p-2.5 bg-stone-50 rounded-xl border border-stone-100">
                <div className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold">
                  ✓
                </div>
                <div className="text-xs text-stone-700">
                  <strong className="text-stone-900 block font-semibold">Passo 3</strong>
                  Confirme tocando em <strong>Adicionar</strong> no canto superior direito. O ícone oficial da Flor de Margarida aparecerá na tela do seu iPhone!
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 w-full rounded-xl bg-stone-900 py-2.5 text-xs font-semibold text-white hover:bg-stone-800 transition-colors shadow-xs"
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </>
  );
};
