import React, { useState } from 'react';
import { Modal } from './Modal';
import { AlertTriangle } from 'lucide-react';

interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (motivo: string) => void;
  title: string;
  message: string;
  requireReason?: boolean;
  reasonPlaceholder?: string;
  confirmButtonText?: string;
  confirmButtonVariant?: 'danger' | 'warning' | 'primary';
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  requireReason = false,
  reasonPlaceholder = 'Informe o motivo detalhado...',
  confirmButtonText = 'Confirmar',
  confirmButtonVariant = 'danger',
}) => {
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState('');

  const handleConfirm = () => {
    if (requireReason && !motivo.trim()) {
      setError('Por favor, informe o motivo para prosseguir.');
      return;
    }
    onConfirm(motivo);
    setMotivo('');
    setError('');
    onClose();
  };

  const getButtonClass = () => {
    switch (confirmButtonVariant) {
      case 'danger':
        return 'bg-rose-600 hover:bg-rose-700 text-white focus:ring-rose-500';
      case 'warning':
        return 'bg-amber-600 hover:bg-amber-700 text-white focus:ring-amber-500';
      default:
        return 'bg-stone-900 hover:bg-stone-800 text-white focus:ring-stone-700';
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} maxWidth="md" zIndexClass="z-[70]">
      <div className="space-y-4">
        <div className="flex items-start gap-3.5">
          <div className="p-2.5 bg-rose-50 text-rose-600 rounded-xl shrink-0">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="text-sm text-stone-600 leading-relaxed pt-0.5">
            {message}
          </div>
        </div>

        {requireReason && (
          <div className="space-y-1.5 pt-2">
            <label className="block text-xs font-semibold text-stone-700">
              Motivo obrigatório:
            </label>
            <textarea
              value={motivo}
              onChange={(e) => {
                setMotivo(e.target.value);
                if (error) setError('');
              }}
              rows={3}
              placeholder={reasonPlaceholder}
              className="w-full text-sm rounded-xl border border-stone-300 p-3 text-stone-800 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-800 focus:border-transparent transition-all"
            />
            {error && <p className="text-xs text-rose-600">{error}</p>}
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-stone-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-stone-600 hover:text-stone-900 hover:bg-stone-100 rounded-xl transition-colors"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className={`px-4 py-2 text-sm font-medium rounded-xl shadow-xs focus:ring-2 focus:ring-offset-2 transition-all ${getButtonClass()}`}
          >
            {confirmButtonText}
          </button>
        </div>
      </div>
    </Modal>
  );
};
