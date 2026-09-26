import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { Customer, Sale } from '../types';
import { Modal } from '../components/common/Modal';
import {
  formatCurrency,
  formatPhoneBR,
  cleanPhoneForWhatsApp,
} from '../utils/formatters';
import {
  Users,
  Search,
  Plus,
  Edit,
  Eye,
  ShoppingBag,
  Clock,
  Instagram,
  Phone,
  MapPin,
  FileText,
  ExternalLink,
  MessageCircle,
} from 'lucide-react';

interface CustomersViewProps {
  onOpenNewSaleForCustomer: (customer: Customer) => void;
  onOpenNewReservationForCustomer: (customer: Customer) => void;
}

export const CustomersView: React.FC<CustomersViewProps> = ({
  onOpenNewSaleForCustomer,
  onOpenNewReservationForCustomer,
}) => {
  const { customers, sales, reservations, addCustomer, updateCustomer } = useApp();

  const [search, setSearch] = useState('');
  const [selectedCustomerDetails, setSelectedCustomerDetails] = useState<Customer | null>(null);
  const [isNewCustomerOpen, setIsNewCustomerOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);

  // Formulário
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [instagram, setInstagram] = useState('');
  const [cidade, setCidade] = useState('');
  const [estado, setEstado] = useState('');
  const [endereco, setEndereco] = useState('');
  const [cpf, setCpf] = useState('');
  const [observacoes, setObservacoes] = useState('');

  // Filtragem
  const filteredCustomers = useMemo(() => {
    return customers.filter((c) => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      const matchName = c.nomeCompleto.toLowerCase().includes(q);
      const matchInsta = c.usuarioInstagram?.toLowerCase().includes(q) || false;
      const matchPhone = c.telefone.includes(q) || c.whatsapp?.includes(q) || false;
      const matchCity = c.cidade?.toLowerCase().includes(q) || false;
      return matchName || matchInsta || matchPhone || matchCity;
    });
  }, [customers, search]);

  const handleCreateCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim()) return;

    addCustomer({
      nomeCompleto: nome.trim(),
      telefone: telefone.trim() || whatsapp.trim() || '-',
      whatsapp: whatsapp.trim() || telefone.trim() || undefined,
      usuarioInstagram: instagram.trim() ? (instagram.startsWith('@') ? instagram : `@${instagram}`) : undefined,
      cidade: cidade.trim() || undefined,
      estado: estado.trim() || undefined,
      endereco: endereco.trim() || undefined,
      cpf: cpf.trim() || undefined,
      observacoes: observacoes.trim() || undefined,
    });

    setIsNewCustomerOpen(false);
    resetForm();
  };

  const handleUpdateCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCustomer) return;

    updateCustomer(editingCustomer.id, {
      nomeCompleto: editingCustomer.nomeCompleto,
      telefone: editingCustomer.telefone,
      whatsapp: editingCustomer.whatsapp,
      usuarioInstagram: editingCustomer.usuarioInstagram,
      cidade: editingCustomer.cidade,
      estado: editingCustomer.estado,
      endereco: editingCustomer.endereco,
      cpf: editingCustomer.cpf,
      observacoes: editingCustomer.observacoes,
    });

    setEditingCustomer(null);
  };

  const resetForm = () => {
    setNome('');
    setTelefone('');
    setWhatsapp('');
    setInstagram('');
    setCidade('');
    setEstado('');
    setEndereco('');
    setCpf('');
    setObservacoes('');
  };

  // Histórico do Cliente Selecionado
  const customerHistory = useMemo(() => {
    if (!selectedCustomerDetails) return { sales: [], reservations: [], totalGasto: 0, saldoPendente: 0 };

    const cSales = sales.filter((s) => s.clienteId === selectedCustomerDetails.id);
    const cReservations = reservations.filter((r) => r.clienteId === selectedCustomerDetails.id);

    const totalGasto = cSales
      .filter((s) => s.status !== 'Cancelada')
      .reduce((acc, s) => acc + s.valorFinal, 0);

    let saldoPendente = 0;
    cSales.forEach((s) => {
      if (s.status === 'Cancelada' || !s.parcelas) return;
      s.parcelas.forEach((p) => {
        if (p.status === 'Pendente' || p.status === 'Vencida') {
          saldoPendente += p.valor;
        }
      });
    });

    return {
      sales: cSales,
      reservations: cReservations,
      totalGasto,
      saldoPendente,
    };
  }, [selectedCustomerDetails, sales, reservations]);

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* Topo */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-stone-200">
        <div>
          <h1
            className="text-xl sm:text-2xl font-serif font-bold text-stone-900 tracking-tight"
            style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
          >
            Base de Clientes & Relacionamento
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
            Cadastro otimizado com perfis do Instagram, medidas de aro frequentes e histórico completo de compras.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            resetForm();
            setIsNewCustomerOpen(true);
          }}
          className="px-4 py-2.5 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-xs flex items-center gap-2 self-start sm:self-auto cursor-pointer transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>+ Cadastrar Cliente</span>
        </button>
      </div>

      {/* Busca */}
      <div className="p-4 bg-white rounded-2xl border border-stone-200 shadow-xs">
        <div className="relative">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-3 pointer-events-none" />
          <input
            type="text"
            placeholder="Buscar clientes por nome, @instagram, telefone ou cidade..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full text-xs sm:text-sm pl-9 pr-3 py-2 rounded-xl border border-stone-300 text-stone-900 focus:outline-none focus:ring-2 focus:ring-stone-900"
          />
        </div>
      </div>

      {/* Grid de Clientes */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredCustomers.map((customer) => {
          const cSales = sales.filter((s) => s.clienteId === customer.id && s.status !== 'Cancelada');
          const totalComprado = cSales.reduce((acc, s) => acc + s.valorFinal, 0);

          return (
            <div
              key={customer.id}
              className="p-4 rounded-2xl border border-stone-200 bg-white shadow-xs hover:shadow-md transition-all flex flex-col justify-between space-y-3"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-stone-100 border border-stone-200 flex items-center justify-center text-stone-800 font-bold text-sm shrink-0">
                      {customer.nomeCompleto.charAt(0)}
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-stone-900 leading-snug">
                        {customer.nomeCompleto}
                      </h3>
                      {customer.usuarioInstagram && (
                        <div className="text-xs text-pink-600 font-medium flex items-center gap-1 mt-0.5">
                          <Instagram className="w-3.5 h-3.5" />
                          <span>{customer.usuarioInstagram}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setEditingCustomer(customer)}
                    className="p-1 text-stone-400 hover:text-stone-700 rounded-lg hover:bg-stone-100"
                    title="Editar Cliente"
                  >
                    <Edit className="w-4 h-4" />
                  </button>
                </div>

                <div className="mt-3 space-y-1.5 text-xs text-stone-600">
                  {customer.whatsapp && (
                    <div className="flex items-center justify-between">
                      <span className="text-stone-400 flex items-center gap-1">
                        <Phone className="w-3.5 h-3.5" /> WhatsApp:
                      </span>
                      <a
                        href={`https://wa.me/${cleanPhoneForWhatsApp(customer.whatsapp)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="font-medium text-emerald-700 hover:underline flex items-center gap-1"
                      >
                        <span>{customer.whatsapp}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}

                  {customer.cidade && (
                    <div className="flex items-center justify-between">
                      <span className="text-stone-400 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" /> Cidade:
                      </span>
                      <span>
                        {customer.cidade}
                        {customer.estado ? ` - ${customer.estado}` : ''}
                      </span>
                    </div>
                  )}

                  {customer.observacoes && (
                    <div className="p-2 rounded-lg bg-stone-50 text-[11px] text-stone-500 line-clamp-2">
                      {customer.observacoes}
                    </div>
                  )}
                </div>

                <div className="mt-3 pt-2.5 border-t border-stone-100 flex items-center justify-between text-xs">
                  <span className="text-stone-500">{cSales.length} compra(s)</span>
                  <span className="font-bold text-stone-900">{formatCurrency(totalComprado)}</span>
                </div>
              </div>

              {/* Ações */}
              <div className="pt-2 border-t border-stone-100 flex items-center justify-between gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedCustomerDetails(customer)}
                  className="px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-lg text-xs font-medium flex items-center gap-1 transition-colors"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Histórico</span>
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onOpenNewReservationForCustomer(customer)}
                    className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg text-xs font-semibold"
                    title="Criar reserva para este cliente"
                  >
                    Reservar
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenNewSaleForCustomer(customer)}
                    className="px-3 py-1.5 bg-stone-900 hover:bg-stone-800 text-white rounded-lg text-xs font-bold flex items-center gap-1 shadow-xs"
                    title="Vender joia para este cliente"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Vender</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {filteredCustomers.length === 0 && (
        <div className="p-8 bg-white rounded-2xl border border-stone-200 text-center text-xs text-stone-400">
          Nenhum cliente encontrado com os termos pesquisados.
        </div>
      )}

      {/* MODAL: HISTÓRICO COMPLETO DO CLIENTE */}
      <Modal
        isOpen={!!selectedCustomerDetails}
        onClose={() => setSelectedCustomerDetails(null)}
        title={
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-stone-800" />
            <span>Perfil: {selectedCustomerDetails?.nomeCompleto}</span>
          </div>
        }
        subtitle={`${selectedCustomerDetails?.usuarioInstagram || ''} • Cadastrado em ${selectedCustomerDetails?.dataCadastro}`}
        maxWidth="3xl"
      >
        {selectedCustomerDetails && (
          <div className="space-y-5">
            {/* Resumo Financeiro do Cliente */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 bg-stone-50 rounded-xl border border-stone-200">
                <div className="text-[11px] text-stone-500 uppercase font-semibold">Total em Compras</div>
                <div className="text-lg font-bold text-stone-900 mt-0.5">
                  {formatCurrency(customerHistory.totalGasto)}
                </div>
              </div>

              <div className="p-3.5 bg-stone-50 rounded-xl border border-stone-200">
                <div className="text-[11px] text-stone-500 uppercase font-semibold">Saldo Pendente</div>
                <div className={`text-lg font-bold mt-0.5 ${customerHistory.saldoPendente > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                  {formatCurrency(customerHistory.saldoPendente)}
                </div>
              </div>

              <div className="p-3.5 bg-stone-50 rounded-xl border border-stone-200">
                <div className="text-[11px] text-stone-500 uppercase font-semibold">Pedidos Registrados</div>
                <div className="text-lg font-bold text-stone-900 mt-0.5">
                  {customerHistory.sales.length} vendas
                </div>
              </div>
            </div>

            {/* Vendas Feitas */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-stone-800 uppercase tracking-wider">
                Histórico de Vendas
              </h4>
              {customerHistory.sales.length > 0 ? (
                <div className="border border-stone-200 rounded-xl divide-y divide-stone-100 overflow-hidden bg-white text-xs">
                  {customerHistory.sales.map((s) => (
                    <div key={s.id} className="p-3 flex items-center justify-between">
                      <div>
                        <span className="font-mono font-bold text-stone-900">{s.numeroVenda}</span>
                        <span className="text-stone-400 ml-2">{s.dataHora}</span>
                        <div className="text-stone-600 mt-0.5">
                          {s.itens.map((i) => `${(i.quantidade && i.quantidade > 1) ? `${i.quantidade}x ` : ''}${i.nome}`).join(', ')}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-stone-900">{formatCurrency(s.valorFinal)}</div>
                        <div className="text-[10px] text-stone-400">{s.tipoVenda} ({s.formaPagamento})</div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 text-center text-xs text-stone-400 border border-dashed border-stone-200 rounded-xl">
                  Nenhuma compra vinculada a este cliente ainda.
                </div>
              )}
            </div>

            {/* Observações e Medidas */}
            {selectedCustomerDetails.observacoes && (
              <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 text-xs">
                <strong className="text-stone-700 block mb-1">Observações e Preferências:</strong>
                <p className="text-stone-600 leading-relaxed">{selectedCustomerDetails.observacoes}</p>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* MODAL: NOVO CLIENTE */}
      <Modal
        isOpen={isNewCustomerOpen}
        onClose={() => setIsNewCustomerOpen(false)}
        title="Cadastrar Novo Cliente"
        subtitle="Adicione informações para envio de pedidos e mensagens personalizadas"
        maxWidth="lg"
      >
        <form onSubmit={handleCreateCustomer} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Nome Completo *
              </label>
              <input
                type="text"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                required
                placeholder="Ex: Amanda Silva Castro"
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                WhatsApp *
              </label>
              <input
                type="text"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="Ex: 11987654321"
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                @ Instagram
              </label>
              <input
                type="text"
                value={instagram}
                onChange={(e) => setInstagram(e.target.value)}
                placeholder="@perfil_cliente"
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Cidade</label>
              <input
                type="text"
                value={cidade}
                onChange={(e) => setCidade(e.target.value)}
                placeholder="Ex: São Paulo"
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Estado (UF)</label>
              <input
                type="text"
                maxLength={2}
                value={estado}
                onChange={(e) => setEstado(e.target.value.toUpperCase())}
                placeholder="SP"
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Endereço de Entrega (opcional)
              </label>
              <input
                type="text"
                value={endereco}
                onChange={(e) => setEndereco(e.target.value)}
                placeholder="Rua, número, complemento, bairro, CEP"
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Observações (preferência de aro, estilo, etc.)
              </label>
              <textarea
                rows={2}
                value={observacoes}
                onChange={(e) => setObservacoes(e.target.value)}
                placeholder="Ex: Usa anel aro 16; prefere brincos delicados em Prata 925."
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-100">
            <button
              type="button"
              onClick={() => setIsNewCustomerOpen(false)}
              className="px-4 py-2 text-xs font-medium text-stone-600 hover:bg-stone-100 rounded-xl"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-xs"
            >
              Salvar Cliente
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: EDITAR CLIENTE */}
      <Modal
        isOpen={!!editingCustomer}
        onClose={() => setEditingCustomer(null)}
        title="Editar Cadastro do Cliente"
        maxWidth="lg"
      >
        {editingCustomer && (
          <form onSubmit={handleUpdateCustomer} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Nome Completo
                </label>
                <input
                  type="text"
                  value={editingCustomer.nomeCompleto}
                  onChange={(e) =>
                    setEditingCustomer({ ...editingCustomer, nomeCompleto: e.target.value })
                  }
                  required
                  className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  WhatsApp / Telefone
                </label>
                <input
                  type="text"
                  value={editingCustomer.whatsapp || editingCustomer.telefone}
                  onChange={(e) =>
                    setEditingCustomer({
                      ...editingCustomer,
                      whatsapp: e.target.value,
                      telefone: e.target.value,
                    })
                  }
                  className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  @ Instagram
                </label>
                <input
                  type="text"
                  value={editingCustomer.usuarioInstagram || ''}
                  onChange={(e) =>
                    setEditingCustomer({ ...editingCustomer, usuarioInstagram: e.target.value })
                  }
                  className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Cidade</label>
                <input
                  type="text"
                  value={editingCustomer.cidade || ''}
                  onChange={(e) =>
                    setEditingCustomer({ ...editingCustomer, cidade: e.target.value })
                  }
                  className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Estado</label>
                <input
                  type="text"
                  value={editingCustomer.estado || ''}
                  onChange={(e) =>
                    setEditingCustomer({ ...editingCustomer, estado: e.target.value })
                  }
                  className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Observações
                </label>
                <textarea
                  rows={2}
                  value={editingCustomer.observacoes || ''}
                  onChange={(e) =>
                    setEditingCustomer({ ...editingCustomer, observacoes: e.target.value })
                  }
                  className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-100">
              <button
                type="button"
                onClick={() => setEditingCustomer(null)}
                className="px-4 py-2 text-xs font-medium text-stone-600 hover:bg-stone-100 rounded-xl"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-xs"
              >
                Salvar Alterações
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
