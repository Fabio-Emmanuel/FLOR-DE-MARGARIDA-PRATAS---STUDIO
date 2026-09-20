import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Logo } from '../components/Logo';
import {
  Settings,
  Save,
  Instagram,
  Phone,
  CreditCard,
  MessageSquare,
  Plus,
  Trash2,
  Download,
  Upload,
  RotateCcw,
  Sparkles,
  CheckCircle,
} from 'lucide-react';
import { ConfirmDialog } from '../components/common/ConfirmDialog';

export const SettingsView: React.FC = () => {
  const {
    storeSettings,
    updateStoreSettings,
    categories,
    addCategory,
    removeCategory,
    exportSystemBackup,
    importSystemBackup,
    resetToInitialData,
  } = useApp();

  const [nomeLoja, setNomeLoja] = useState(storeSettings.nomeLoja);
  const [instagram, setInstagram] = useState(storeSettings.instagram);
  const [whatsapp, setWhatsapp] = useState(storeSettings.whatsapp || storeSettings.telefoneWhatsapp || '');
  const [chavePix, setChavePix] = useState(storeSettings.chavePix || '');
  const [bancoPix, setBancoPix] = useState(storeSettings.bancoPix || '');
  const [titularPix, setTitularPix] = useState(storeSettings.titularPix || '');
  const [mensagemAgradecimento, setMensagemAgradecimento] = useState(
    storeSettings.mensagemPadraoAgradecimento
  );
  const [mensagemLembrete, setMensagemLembrete] = useState(
    storeSettings.mensagemPadraoLembrete || ''
  );
  const [diasReserva, setDiasReserva] = useState<number>(storeSettings.diasPadraoReserva ?? 3);

  const [savedSuccess, setSavedSuccess] = useState(false);
  const [novaCategoria, setNovaCategoria] = useState('');
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    updateStoreSettings({
      nomeLoja: nomeLoja.trim(),
      instagram: instagram.trim(),
      whatsapp: (whatsapp || '').trim(),
      chavePix: chavePix.trim(),
      bancoPix: bancoPix.trim(),
      titularPix: titularPix.trim(),
      mensagemPadraoAgradecimento: mensagemAgradecimento.trim(),
      mensagemPadraoLembrete: (mensagemLembrete || '').trim(),
      diasPadraoReserva: Number(diasReserva) || 3,
    });

    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!novaCategoria.trim()) return;
    addCategory(novaCategoria.trim());
    setNovaCategoria('');
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const content = event.target?.result;
        if (typeof content === 'string') {
          const res = importSystemBackup(content);
          if (res.success) {
            alert('Backup restaurado com sucesso!');
          } else {
            alert(`Erro ao restaurar backup: ${res.message}`);
          }
        }
      };
      reader.readAsText(file);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Topo */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-stone-200">
        <div>
          <h1
            className="text-xl sm:text-2xl font-serif font-bold text-stone-900 tracking-tight"
            style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
          >
            Configurações da Loja
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
            Dados da marca, chaves de pagamento Pix, mensagens de atendimento e backup de dados.
          </p>
        </div>

        {savedSuccess && (
          <div className="px-3.5 py-2 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-bold flex items-center gap-1.5 animate-in fade-in">
            <CheckCircle className="w-4 h-4" />
            <span>Configurações salvas!</span>
          </div>
        )}
      </div>

      {/* Formulário de Configurações */}
      <form onSubmit={handleSaveSettings} className="space-y-6">
        {/* Bloco 1: Identidade da Loja */}
        <div className="p-5 bg-white rounded-2xl border border-stone-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-stone-900">
            <Logo size="sm" showText={false} />
            <span>Dados da Loja & Canais de Atendimento</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Nome da Marca / Loja *
              </label>
              <input
                type="text"
                value={nomeLoja}
                onChange={(e) => setNomeLoja(e.target.value)}
                required
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900 font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1 flex items-center gap-1">
                <Instagram className="w-3.5 h-3.5 text-pink-600" />
                <span>Instagram Oficial *</span>
              </label>
              <input
                type="text"
                value={instagram}
                onChange={(e) => setInstagram(e.target.value)}
                required
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1 flex items-center gap-1">
                <Phone className="w-3.5 h-3.5 text-emerald-600" />
                <span>WhatsApp de Atendimento *</span>
              </label>
              <input
                type="text"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                required
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Prazo Padrão de Reserva (em dias)
              </label>
              <input
                type="number"
                min="1"
                max="30"
                value={diasReserva}
                onChange={(e) => setDiasReserva(parseInt(e.target.value, 10) || 3)}
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
              />
            </div>
          </div>
        </div>

        {/* Bloco 2: Chave Pix para Recebimentos */}
        <div className="p-5 bg-white rounded-2xl border border-stone-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-stone-900">
            <CreditCard className="w-4 h-4 text-stone-700" />
            <span>Dados de Recebimento via Pix</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Chave Pix Principal
              </label>
              <input
                type="text"
                value={chavePix}
                onChange={(e) => setChavePix(e.target.value)}
                placeholder="CNPJ, E-mail, Celular ou Aleatória"
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900 font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Banco / Instituição
              </label>
              <input
                type="text"
                value={bancoPix}
                onChange={(e) => setBancoPix(e.target.value)}
                placeholder="Ex: Nubank, Itaú, Inter"
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Nome do Titular
              </label>
              <input
                type="text"
                value={titularPix}
                onChange={(e) => setTitularPix(e.target.value)}
                placeholder="Flor de Margarida Joias"
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
              />
            </div>
          </div>
        </div>

        {/* Bloco 3: Modelos de Mensagens para Clientes */}
        <div className="p-5 bg-white rounded-2xl border border-stone-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-stone-900">
            <MessageSquare className="w-4 h-4 text-stone-700" />
            <span>Modelos de Mensagens Padrão</span>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Frase de Agradecimento Pós-Venda
              </label>
              <input
                type="text"
                value={mensagemAgradecimento}
                onChange={(e) => setMensagemAgradecimento(e.target.value)}
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Texto Padrão de Lembrete de Parcela
              </label>
              <input
                type="text"
                value={mensagemLembrete}
                onChange={(e) => setMensagemLembrete(e.target.value)}
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="px-6 py-2.5 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-xs flex items-center gap-2 cursor-pointer transition-all"
          >
            <Save className="w-4 h-4" />
            <span>Salvar Configurações</span>
          </button>
        </div>
      </form>

      {/* Bloco 4: Categorias de Joias em Prata */}
      <div className="p-5 bg-white rounded-2xl border border-stone-200 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-stone-900">Categorias de Joias em Prata</h3>
          <span className="text-xs text-stone-500">{categories.length} cadastradas</span>
        </div>

        <form onSubmit={handleAddCategory} className="flex gap-2">
          <input
            type="text"
            placeholder="Nova Categoria (ex: Tornozeleiras, Braceletes...)"
            value={novaCategoria}
            onChange={(e) => setNovaCategoria(e.target.value)}
            className="flex-1 text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
          />
          <button
            type="submit"
            className="px-4 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-1"
          >
            <Plus className="w-4 h-4" />
            <span>Adicionar</span>
          </button>
        </form>

        <div className="flex flex-wrap gap-2 pt-2">
          {categories.map((cat) => (
            <div
              key={cat}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-stone-100 text-stone-800 text-xs font-medium border border-stone-200"
            >
              <span>{cat}</span>
              {categories.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeCategory(cat)}
                  className="text-stone-400 hover:text-rose-600"
                  title="Remover categoria"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Bloco 5: Backup & Segurança dos Dados */}
      <div className="p-5 bg-white rounded-2xl border border-stone-200 shadow-xs space-y-4">
        <h3 className="text-sm font-bold text-stone-900">Backup & Restauração dos Dados</h3>
        <p className="text-xs text-stone-500 leading-relaxed">
          Os dados do sistema ficam salvos com segurança no armazenamento local. Você pode exportar uma cópia completa de segurança em arquivo JSON a qualquer momento para guardar em seu computador ou nuvem.
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={exportSystemBackup}
            className="px-4 py-2.5 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 shadow-xs cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Fazer Download do Backup (JSON)</span>
          </button>

          <label className="px-4 py-2.5 bg-white hover:bg-stone-50 text-stone-800 border border-stone-300 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 cursor-pointer transition-colors">
            <Upload className="w-4 h-4 text-stone-600" />
            <span>Restaurar Backup de Arquivo</span>
            <input
              type="file"
              accept=".json"
              className="hidden"
              onChange={handleFileImport}
            />
          </label>

          <button
            type="button"
            onClick={() => setIsResetConfirmOpen(true)}
            className="px-4 py-2.5 text-rose-700 hover:bg-rose-50 border border-rose-200 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Restaurar Dados Iniciais de Demonstração</span>
          </button>
        </div>
      </div>

      {/* Confirmação de Reset de Dados */}
      <ConfirmDialog
        isOpen={isResetConfirmOpen}
        onClose={() => setIsResetConfirmOpen(false)}
        onConfirm={() => {
          resetToInitialData();
          setIsResetConfirmOpen(false);
          alert('Dados originais de demonstração restaurados com sucesso.');
        }}
        title="Restaurar Dados de Demonstração"
        message="Esta ação substituirá os dados atuais pelo conjunto de testes inicial de joias em prata. Certifique-se de ter feito backup caso deseje guardar os dados atuais."
        confirmButtonText="Restaurar Demonstração"
        confirmButtonVariant="danger"
      />
    </div>
  );
};
