import React, { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { LoginView } from './views/LoginView';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { DashboardView } from './views/DashboardView';
import { InventoryView } from './views/InventoryView';
import { SalesView } from './views/SalesView';
import { ReservationsView } from './views/ReservationsView';
import { InstallmentsView } from './views/InstallmentsView';
import { CustomersView } from './views/CustomersView';
import { ReportsView } from './views/ReportsView';
import { UsersView } from './views/UsersView';
import { AuditView } from './views/AuditView';
import { SettingsView } from './views/SettingsView';
import { NewSaleModal } from './views/NewSaleModal';
import { CustomerMessageModal } from './views/CustomerMessageModal';
import { Piece, Sale, Installment, Customer } from './types';

const MainAppContent: React.FC = () => {
  const { currentUser } = useApp();

  // Navegação ativa
  const [currentView, setCurrentView] = useState<string>('dashboard');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Modal Global de Nova Venda
  const [isNewSaleOpen, setIsNewSaleOpen] = useState(false);
  const [salePreSelectedPiece, setSalePreSelectedPiece] = useState<Piece | null>(null);

  // Modal Global de Mensagem para Cliente
  const [isMessageModalOpen, setIsMessageModalOpen] = useState(false);
  const [messageTargetSale, setMessageTargetSale] = useState<Sale | null>(null);
  const [messageTargetInstallment, setMessageTargetInstallment] = useState<Installment | null>(null);

  // Peça pré-selecionada para Reservar
  const [reservationPreSelectedPiece, setReservationPreSelectedPiece] = useState<Piece | null>(null);

  // Se não estiver autenticado, exibe tela de login elegante sem expor usuários
  if (!currentUser) {
    return <LoginView />;
  }

  // Ações de Venda
  const handleOpenNewSale = (piece?: Piece) => {
    setSalePreSelectedPiece(piece || null);
    setIsNewSaleOpen(true);
  };

  // Ações de Reserva
  const handleReservePiece = (piece: Piece) => {
    setReservationPreSelectedPiece(piece);
    setCurrentView('reservas');
  };

  // Converter Reserva em Venda
  const handleConvertReservationToSale = (piece: Piece) => {
    setSalePreSelectedPiece(piece);
    setIsNewSaleOpen(true);
  };

  // Abertura do Modal de Mensagens
  const handleOpenMessageModal = (sale: Sale, installment?: Installment) => {
    setMessageTargetSale(sale);
    setMessageTargetInstallment(installment || null);
    setIsMessageModalOpen(true);
  };

  // Callback ao criar venda: já sugere gerar mensagem
  const handleSaleCreated = (newSale: Sale) => {
    setMessageTargetSale(newSale);
    setMessageTargetInstallment(null);
    setIsMessageModalOpen(true);
  };

  return (
    <div className="flex h-screen bg-[#FDFCFB] text-stone-900 overflow-hidden font-sans selection:bg-stone-200">
      {/* Sidebar Lateral Responsiva */}
      <Sidebar
        currentView={currentView}
        onNavigate={(view) => setCurrentView(view)}
        isMobileOpen={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
      />

      {/* Área Central de Conteúdo */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Header Superior Fixo */}
        <Header
          onToggleMobileMenu={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          onOpenNewSale={() => handleOpenNewSale()}
          onNavigate={(view) => setCurrentView(view)}
          currentView={currentView}
          onOpenMessageModal={handleOpenMessageModal}
          onOpenReminderSettings={() => setCurrentView('parcelas')}
        />

        {/* Conteúdo Principal com Scroll */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          {currentView === 'dashboard' && (
            <DashboardView
              onNavigate={(view) => setCurrentView(view)}
              onOpenNewSale={() => handleOpenNewSale()}
              onOpenMessageModal={handleOpenMessageModal}
            />
          )}

          {currentView === 'vendas' && (
            <SalesView
              onOpenNewSale={() => handleOpenNewSale()}
              onOpenMessageModal={handleOpenMessageModal}
            />
          )}

          {currentView === 'reservas' && (
            <ReservationsView
              onConvertReservationToSale={handleConvertReservationToSale}
              preSelectedPiece={reservationPreSelectedPiece}
              onClearPreSelectedPiece={() => setReservationPreSelectedPiece(null)}
            />
          )}

          {currentView === 'parcelas' && (
            <InstallmentsView onOpenMessageModal={handleOpenMessageModal} />
          )}

          {currentView === 'estoque' && (
            <InventoryView
              onSellPiece={(piece) => handleOpenNewSale(piece)}
              onReservePiece={handleReservePiece}
            />
          )}

          {currentView === 'clientes' && (
            <CustomersView
              onOpenNewSaleForCustomer={(c) => {
                handleOpenNewSale();
              }}
              onOpenNewReservationForCustomer={(c) => {
                setCurrentView('reservas');
              }}
            />
          )}

          {currentView === 'relatorios' && <ReportsView />}

          {currentView === 'usuarios' && <UsersView />}

          {currentView === 'auditoria' && <AuditView />}

          {currentView === 'configuracoes' && <SettingsView />}
        </main>
      </div>

      {/* Modal Global: Registrar Nova Venda */}
      <NewSaleModal
        isOpen={isNewSaleOpen}
        onClose={() => {
          setIsNewSaleOpen(false);
          setSalePreSelectedPiece(null);
        }}
        preSelectedPiece={salePreSelectedPiece}
        onSaleCreated={handleSaleCreated}
      />

      {/* Modal Global: Gerar Mensagem para Cliente */}
      <CustomerMessageModal
        isOpen={isMessageModalOpen}
        onClose={() => {
          setIsMessageModalOpen(false);
          setMessageTargetSale(null);
          setMessageTargetInstallment(null);
        }}
        sale={messageTargetSale}
        targetInstallment={messageTargetInstallment}
      />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <MainAppContent />
    </AppProvider>
  );
}
