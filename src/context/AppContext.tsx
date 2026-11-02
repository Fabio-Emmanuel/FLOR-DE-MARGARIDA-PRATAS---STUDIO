import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import {
  Piece,
  Customer,
  Sale,
  Reservation,
  User,
  AuditLog,
  StoreSettings,
  PieceStatus,
  Installment,
  SalesChannel,
  PaymentMethod,
  SaleType,
} from '../types';
import {
  INITIAL_CATEGORIES,
  INITIAL_USERS,
  INITIAL_CUSTOMERS,
  INITIAL_PIECES,
  INITIAL_SALES,
  INITIAL_RESERVATIONS,
  INITIAL_AUDIT_LOGS,
  INITIAL_STORE_SETTINGS,
} from '../data/initialData';
import {
  getCurrentDateBR,
  getCurrentDateTimeBR,
  isDateOverdue,
} from '../utils/formatters';
import {
  reconstructPiecesFromHistoryAndDrive,
  mergePiecesSafely,
  sanitizeDeletedPieceIds,
} from '../utils/pieceRecovery';
import {
  isGoogleDriveConnected,
  saveDatabaseBackupToGoogleDrive,
  recoverFromGoogleDrive,
} from '../services/googleDriveService';

interface AppContextType {
  currentUser: User | null;
  users: User[];
  login: (emailOrUser: string, senha: string) => { success: boolean; message?: string };
  logout: () => void;
  recoverPassword: (email: string) => { success: boolean; message: string };
  toggleUserActive: (userId: string) => void;
  resetUserPassword: (userId: string, novaSenha: string) => void;

  // Peças e Estoque
  pieces: Piece[];
  categories: string[];
  addCategory: (name: string) => boolean;
  removeCategory: (name: string) => void;
  addPiece: (piece: Omit<Piece, 'id' | 'codigoInterno' | 'historico'>) => Piece;
  addBatchPieces: (
    basePiece: Omit<Piece, 'id' | 'codigoInterno' | 'historico' | 'tamanho'>,
    variations: { tamanho: string; quantidade?: number; precoVenda?: number; custoAquisicao?: number }[]
  ) => Piece[];
  updatePiece: (id: string, updates: Partial<Piece>) => void;
  deleteOrInactivatePiece: (id: string, reason?: string) => void;
  deletePiece: (id: string) => { success: boolean; message: string };

  // Clientes
  customers: Customer[];
  addCustomer: (customer: Omit<Customer, 'id' | 'dataCadastro'>) => Customer;
  updateCustomer: (id: string, updates: Partial<Customer>) => void;

  // Vendas
  sales: Sale[];
  createSale: (saleData: {
    clienteId?: string;
    clienteNome?: string;
    clienteWhatsapp?: string;
    canalVenda: SalesChannel;
    tipoVenda: SaleType;
    itensVenda?: { peca: Piece; quantidade: number }[];
    pecasSelecionadas?: Piece[];
    desconto: number;
    formaPagamento: PaymentMethod;
    observacoes?: string;
    // À vista
    dataPagamento?: string;
    // Parcelada
    numeroParcelas?: number;
    valorEntrada?: number;
    primeiroVencimento?: string;
    intervaloDias?: number;
  }) => { success: boolean; message: string; sale?: Sale };
  cancelSale: (saleId: string, motivo: string) => { success: boolean; message: string };
  returnPieces: (
    saleId: string,
    pecasDevolvidas: { pecaId: string; motivo: string; novoStatus: PieceStatus }[]
  ) => { success: boolean; message: string };
  returnPieceFromSale: (
    saleId: string,
    pecaId: string,
    motivo: string,
    novoStatus: PieceStatus
  ) => { success: boolean; message: string };

  // Parcelas
  payInstallment: (
    vendaId: string,
    parcelaId: string,
    valorPago: number,
    dataPagamento: string,
    formaPagamento?: PaymentMethod,
    observacoes?: string
  ) => void;
  cancelInstallment: (vendaId: string, parcelaId: string, motivo: string) => void;
  updateInstallment: (
    vendaId: string,
    parcelaId: string,
    updates: Partial<Installment>
  ) => void;

  // Reservas
  reservations: Reservation[];
  createReservation: (
    pecaIdOrOptions:
      | string
      | {
          pecaId: string;
          clienteId: string;
          canalOrigem?: 'Instagram' | 'WhatsApp' | 'Presencial';
          dataLimite?: string;
          dataExpiracao?: string;
          observacoes?: string;
          observacao?: string;
        },
    clienteId?: string,
    dataExpiracao?: string,
    observacao?: string
  ) => { success: boolean; message: string };
  cancelReservation: (reservationId: string, motivo: string) => void;
  convertReservationToSale: (reservationId: string) => Piece | null;

  // Usuários
  addUser: (userData: Omit<User, 'id'>) => void;
  updateUserStatus: (userId: string, active: boolean) => void;
  updateUserPassword: (userId: string, novaSenha: string) => void;

  // Auditoria
  auditLogs: AuditLog[];
  addAuditLog: (
    acao: AuditLog['acao'],
    registroAfetado: string,
    valoresAnteriores?: string,
    valoresNovos?: string,
    observacao?: string
  ) => void;

  // Configurações & Backup
  storeSettings: StoreSettings;
  updateStoreSettings: (newSettings: Partial<StoreSettings>) => void;
  resetToDemoData: () => void;
  resetToInitialData: () => void;
  exportBackupJSON: () => string;
  exportSystemBackup: () => void;
  importBackupJSON: (jsonStr: string) => { success: boolean; message: string };
  importSystemBackup: (jsonStr: string) => { success: boolean; message: string };

  // Sincronização em Nuvem, Recuperação e Atualização do App
  syncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  lastSyncTime: string | null;
  serverPiecesCount: number;
  syncWithServer: (forceUpload?: boolean, isManualClick?: boolean) => Promise<{ success: boolean; message: string; count?: number }>;
  forceCloudUpload: () => Promise<{ success: boolean; message: string }>;
  recoverLostPieces: (connectDriveIfNeeded?: boolean) => Promise<{
    success: boolean;
    message: string;
    totalPieces: number;
    recoveredCount: number;
  }>;

  // Auditoria de Consistência e Cargas de Alta Volumetria
  runConsistencyCheck: () => Promise<{
    success: boolean;
    healthy: boolean;
    summary: any;
    issues: string[];
    repaired: string[];
    message: string;
  }>;
  seedFullCatalog: () => Promise<{ success: boolean; message: string; count?: number }>;
  seedContacts: () => Promise<{ success: boolean; message: string; count?: number }>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const STORAGE_KEYS = {
  CURRENT_USER: 'fmp_current_user',
  USERS: 'fmp_users',
  PIECES: 'fmp_pieces',
  PIECES_VAULT: 'fmp_pieces_vault',
  CATEGORIES: 'fmp_categories',
  CUSTOMERS: 'fmp_customers',
  SALES: 'fmp_sales',
  RESERVATIONS: 'fmp_reservations',
  AUDIT_LOGS: 'fmp_audit_logs',
  SETTINGS: 'fmp_settings',
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Usuário Atual
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.CURRENT_USER);
    return saved ? JSON.parse(saved) : null;
  });

  // Lista de Usuários
  const [users, setUsers] = useState<User[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.USERS);
    return saved ? JSON.parse(saved) : INITIAL_USERS;
  });

  // Peças (com recuperação automática do Cofre Local e Histórico de Auditoria/Vendas)
  const [pieces, setPieces] = useState<Piece[]>(() => {
    try {
      // Limpa qualquer código FMP-xxxx antigo da lista de exclusão que bloqueava peças reais
      let safeDeleted: string[] = [];
      try {
        const delRaw = localStorage.getItem('fmp_deleted_piece_ids');
        if (delRaw) {
          safeDeleted = sanitizeDeletedPieceIds(JSON.parse(delRaw));
          localStorage.setItem('fmp_deleted_piece_ids', JSON.stringify(safeDeleted));
        }
      } catch {}

      const savedRaw = localStorage.getItem(STORAGE_KEYS.PIECES);
      const vaultRaw = localStorage.getItem(STORAGE_KEYS.PIECES_VAULT);
      const parsedSaved = savedRaw ? JSON.parse(savedRaw) : [];
      const parsedVault = vaultRaw ? JSON.parse(vaultRaw) : [];

      const mergedLocal = mergePiecesSafely(
        Array.isArray(parsedSaved) ? parsedSaved : [],
        Array.isArray(parsedVault) ? parsedVault : [],
        safeDeleted
      );

      // Verifica se há peças nos logs locais, vendas ou reservas que precisam ser reconstruídas
      const logsRaw = localStorage.getItem(STORAGE_KEYS.AUDIT_LOGS);
      const salesRaw = localStorage.getItem(STORAGE_KEYS.SALES);
      const resRaw = localStorage.getItem(STORAGE_KEYS.RESERVATIONS);

      const rec = reconstructPiecesFromHistoryAndDrive({
        existingPieces: mergedLocal,
        auditLogs: logsRaw ? JSON.parse(logsRaw) : [],
        sales: salesRaw ? JSON.parse(salesRaw) : [],
        reservations: resRaw ? JSON.parse(resRaw) : [],
        deletedIds: safeDeleted,
      });

      return rec.pieces;
    } catch {}
    return INITIAL_PIECES;
  });

  // Categorias
  const [categories, setCategories] = useState<string[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.CATEGORIES);
    return saved ? JSON.parse(saved) : INITIAL_CATEGORIES;
  });

  // Clientes (apenas contatos reais cadastrados manualmente)
  const [customers, setCustomers] = useState<Customer[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.CUSTOMERS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter(
            (c: any) => c && c.id && (!c.id.startsWith('cli_') || c.id.length > 8)
          );
        }
      }
    } catch {}
    return INITIAL_CUSTOMERS;
  });

  // Vendas
  const [sales, setSales] = useState<Sale[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.SALES);
    return saved ? JSON.parse(saved) : INITIAL_SALES;
  });

  // Reservas
  const [reservations, setReservations] = useState<Reservation[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.RESERVATIONS);
    return saved ? JSON.parse(saved) : INITIAL_RESERVATIONS;
  });

  // Logs de Auditoria
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.AUDIT_LOGS);
    return saved ? JSON.parse(saved) : INITIAL_AUDIT_LOGS;
  });

  // Configurações
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    return saved ? JSON.parse(saved) : INITIAL_STORE_SETTINGS;
  });

  // Função segura para persistência no LocalStorage com proteção contra estouro de cota
  const safeSetItem = (key: string, value: string) => {
    try {
      localStorage.setItem(key, value);
    } catch (err) {
      console.warn(`[LocalStorage] Aviso de cota ao gravar chave "${key}":`, err);
      try {
        const logsStr = localStorage.getItem(STORAGE_KEYS.AUDIT_LOGS);
        if (logsStr) {
          const logs = JSON.parse(logsStr);
          if (Array.isArray(logs) && logs.length > 10) {
            localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(logs.slice(0, 5)));
          }
        }
        localStorage.setItem(key, value);
      } catch (e) {
        console.warn(`[LocalStorage] Cota excedida no navegador para "${key}". Os dados estão preservados no servidor central.`, e);
      }
    }
  };

  // Sincronização com LocalStorage + Cofre de Segurança (PIECES_VAULT nunca é limpo acidentalmente)
  useEffect(() => {
    safeSetItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(currentUser));
  }, [currentUser]);

  useEffect(() => {
    safeSetItem(STORAGE_KEYS.USERS, JSON.stringify(users));
  }, [users]);

  useEffect(() => {
    safeSetItem(STORAGE_KEYS.PIECES, JSON.stringify(pieces));
    if (pieces.length > 0) {
      try {
        const delRaw = localStorage.getItem('fmp_deleted_piece_ids');
        const safeDeleted = delRaw ? sanitizeDeletedPieceIds(JSON.parse(delRaw)) : [];
        const vaultRaw = localStorage.getItem(STORAGE_KEYS.PIECES_VAULT);
        const vaultPieces = vaultRaw ? JSON.parse(vaultRaw) : [];
        const mergedVault = mergePiecesSafely(pieces, Array.isArray(vaultPieces) ? vaultPieces : [], safeDeleted);
        safeSetItem(STORAGE_KEYS.PIECES_VAULT, JSON.stringify(mergedVault));
      } catch {}
    }
  }, [pieces]);

  useEffect(() => {
    safeSetItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(categories));
  }, [categories]);

  useEffect(() => {
    safeSetItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(customers));
  }, [customers]);

  useEffect(() => {
    safeSetItem(STORAGE_KEYS.SALES, JSON.stringify(sales));
  }, [sales]);

  useEffect(() => {
    safeSetItem(STORAGE_KEYS.RESERVATIONS, JSON.stringify(reservations));
  }, [reservations]);

  useEffect(() => {
    safeSetItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(auditLogs));
  }, [auditLogs]);

  useEffect(() => {
    safeSetItem(STORAGE_KEYS.SETTINGS, JSON.stringify(storeSettings));
  }, [storeSettings]);

  // Estados de Sincronização em Nuvem e Atualização do App
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);
  const [serverPiecesCount, setServerPiecesCount] = useState<number>(() => pieces.length);
  const serverLastModifiedRef = useRef<string | null>(null);
  const saveTimeoutRef = useRef<any>(null);
  const isSyncingRef = useRef<boolean>(false);
  const isApplyingServerUpdateRef = useRef<boolean>(false);
  const hasLocalPendingChangesRef = useRef<boolean>(false);

  const markLocalChange = () => {
    hasLocalPendingChangesRef.current = true;
  };

  // Refs de estado para garantir estabilidade e evitar loops infinitos de renderização
  const piecesRef = useRef(pieces);
  piecesRef.current = pieces;
  const customersRef = useRef(customers);
  customersRef.current = customers;
  const salesRef = useRef(sales);
  salesRef.current = sales;
  const reservationsRef = useRef(reservations);
  reservationsRef.current = reservations;
  const categoriesRef = useRef(categories);
  categoriesRef.current = categories;
  const auditLogsRef = useRef(auditLogs);
  auditLogsRef.current = auditLogs;
  const storeSettingsRef = useRef(storeSettings);
  storeSettingsRef.current = storeSettings;
  const usersRef = useRef(users);
  usersRef.current = users;
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;

  // Sincronização Inteligente e Não-Destrutiva com o Servidor Central
  const syncWithServer = useCallback(
    async (
      forceUpload: boolean = false,
      isManualClick: boolean = false
    ): Promise<{ success: boolean; message: string; count?: number }> => {
      if (isSyncingRef.current) {
        return { success: true, message: 'Sincronização já em andamento...' };
      }
      isSyncingRef.current = true;

      if (isManualClick) {
        setSyncStatus('syncing');
      }

      try {
        // Obter lista de peças excluídas higienizada (apenas IDs peca_..., nunca códigos FMP-xxxx)
        let deletedPieceIds: string[] = [];
        try {
          const storedDelStr = localStorage.getItem('fmp_deleted_piece_ids');
          if (storedDelStr) {
            deletedPieceIds = sanitizeDeletedPieceIds(JSON.parse(storedDelStr));
            localStorage.setItem('fmp_deleted_piece_ids', JSON.stringify(deletedPieceIds));
          }
        } catch {
          // Fallback
        }

        // Unir peças em memória + localStorage + cofre local (vault)
        let localPieces: Piece[] = mergePiecesSafely(piecesRef.current, [], deletedPieceIds);
        try {
          const savedPiecesStr = localStorage.getItem(STORAGE_KEYS.PIECES);
          if (savedPiecesStr) {
            const parsed = JSON.parse(savedPiecesStr);
            if (Array.isArray(parsed)) {
              localPieces = mergePiecesSafely(localPieces, parsed, deletedPieceIds);
            }
          }
          const vaultStr = localStorage.getItem(STORAGE_KEYS.PIECES_VAULT);
          if (vaultStr) {
            const vaultParsed = JSON.parse(vaultStr);
            if (Array.isArray(vaultParsed)) {
              localPieces = mergePiecesSafely(localPieces, vaultParsed, deletedPieceIds);
            }
          }
        } catch {
          // Fallback
        }

        // Também reconstrói peças eventualmente presentes nos logs/vendas/reservas locais
        const localReconstructed = reconstructPiecesFromHistoryAndDrive({
          existingPieces: localPieces,
          auditLogs: auditLogsRef.current,
          sales: salesRef.current,
          reservations: reservationsRef.current,
          deletedPieceIds,
        });
        localPieces = localReconstructed.pieces;

        const localCustomers = customersRef.current.filter(
          (c) => !c.id?.startsWith('cli_00') && !c.id?.startsWith('cli_01') && !c.id?.startsWith('cli_02')
        );

        const payload = {
          clientPieces: localPieces,
          clientCustomers: localCustomers,
          clientSales: salesRef.current,
          clientReservations: reservationsRef.current,
          clientCategories: categoriesRef.current,
          clientAuditLogs: auditLogsRef.current.slice(0, 200),
          clientStoreSettings: storeSettingsRef.current,
          deletedPieceIds,
          modifiedBy: currentUserRef.current ? currentUserRef.current.nome : 'Gerência',
          force: forceUpload,
        };

        const res = await fetch('/api/database/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        if (!res.ok) {
          throw new Error(`Servidor respondeu com código HTTP ${res.status}`);
        }

        const data = await res.json();
        if (data && data.success && data.database) {
          const db = data.database;

          // Atualiza lista de exclusões com dados higienizados do servidor
          if (Array.isArray(db.deletedPieceIds)) {
            try {
              const merged = sanitizeDeletedPieceIds([...deletedPieceIds, ...db.deletedPieceIds]);
              localStorage.setItem('fmp_deleted_piece_ids', JSON.stringify(merged));
              deletedPieceIds = merged;
            } catch {
              // Fallback
            }
          }

          isApplyingServerUpdateRef.current = true;

          // CRÍTICO: Nunca apagar peças locais se o servidor tiver reiniciado vazio!
          // Sempre fazer união aditiva (mergePiecesSafely) entre servidor e cliente.
          const serverPieces = Array.isArray(db.pieces) ? db.pieces : [];
          const mergedPieces = mergePiecesSafely(serverPieces, localPieces, deletedPieceIds);

          if (JSON.stringify(piecesRef.current) !== JSON.stringify(mergedPieces)) {
            setPieces(mergedPieces);
            safeSetItem(STORAGE_KEYS.PIECES, JSON.stringify(mergedPieces));
            safeSetItem(STORAGE_KEYS.PIECES_VAULT, JSON.stringify(mergedPieces));
          }
          setServerPiecesCount(mergedPieces.length);

          if (
            Array.isArray(db.categories) &&
            JSON.stringify(categoriesRef.current) !== JSON.stringify(db.categories)
          ) {
            setCategories(db.categories);
            safeSetItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(db.categories));
          }
          if (Array.isArray(db.customers)) {
            const cleanCustomers = db.customers.filter(
              (c: any) =>
                !c.id?.startsWith('cli_00') &&
                !c.id?.startsWith('cli_01') &&
                !c.id?.startsWith('cli_02')
            );
            if (JSON.stringify(customersRef.current) !== JSON.stringify(cleanCustomers)) {
              setCustomers(cleanCustomers);
              safeSetItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(cleanCustomers));
            }
          }
          if (
            Array.isArray(db.sales) &&
            JSON.stringify(salesRef.current) !== JSON.stringify(db.sales)
          ) {
            setSales(db.sales);
            safeSetItem(STORAGE_KEYS.SALES, JSON.stringify(db.sales));
          }
          if (
            Array.isArray(db.reservations) &&
            JSON.stringify(reservationsRef.current) !== JSON.stringify(db.reservations)
          ) {
            setReservations(db.reservations);
            safeSetItem(STORAGE_KEYS.RESERVATIONS, JSON.stringify(db.reservations));
          }
          if (
            Array.isArray(db.users) &&
            JSON.stringify(usersRef.current) !== JSON.stringify(db.users)
          ) {
            setUsers(db.users);
            safeSetItem(STORAGE_KEYS.USERS, JSON.stringify(db.users));
          }
          if (
            Array.isArray(db.auditLogs) &&
            JSON.stringify(auditLogsRef.current) !== JSON.stringify(db.auditLogs)
          ) {
            setAuditLogs(db.auditLogs);
            safeSetItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(db.auditLogs));
          }
          if (
            db.storeSettings &&
            JSON.stringify(storeSettingsRef.current) !== JSON.stringify(db.storeSettings)
          ) {
            setStoreSettings(db.storeSettings);
            safeSetItem(STORAGE_KEYS.SETTINGS, JSON.stringify(db.storeSettings));
          }

          serverLastModifiedRef.current = db.lastModified || new Date().toISOString();
          const nowStr = new Date().toLocaleTimeString('pt-BR', {
            hour: '2-digit',
            minute: '2-digit',
          });
          setLastSyncTime(nowStr);

          // Salva cópia de segurança na pasta do Google Drive se estiver conectado e houver peças
          if (mergedPieces.length > 0 && isGoogleDriveConnected()) {
            saveDatabaseBackupToGoogleDrive({
              ...db,
              pieces: mergedPieces,
              lastModified: new Date().toISOString(),
            }).catch(() => {});
          }

          if (isManualClick) {
            setSyncStatus('synced');
            setTimeout(() => {
              setSyncStatus('idle');
            }, 2500);
          }

          return {
            success: true,
            message:
              data.message ||
              `App atualizado! ${mergedPieces.length} joias sincronizadas entre todos os dispositivos.`,
            count: mergedPieces.length,
          };
        }

        if (isManualClick) {
          setSyncStatus('error');
          setTimeout(() => setSyncStatus('idle'), 3000);
        }
        return { success: false, message: 'Dados inválidos recebidos do servidor.' };
      } catch (err: any) {
        console.warn('[Sync] Falha na sincronização:', err);
        if (isManualClick) {
          setSyncStatus('error');
          setTimeout(() => setSyncStatus('idle'), 3000);
        }
        return {
          success: false,
          message:
            'Não foi possível conectar ao servidor central no momento. Seus dados continuam preservados localmente.',
        };
      } finally {
        isSyncingRef.current = false;
      }
    },
    []
  );

  const forceCloudUpload = useCallback(async () => {
    return syncWithServer(true, true);
  }, [syncWithServer]);

  // Recuperação Profunda de Joias (Cofre Local + Histórico + Vendas + Google Drive + Servidor)
  const recoverLostPieces = useCallback(
    async (
      connectDriveIfNeeded: boolean = false
    ): Promise<{
      success: boolean;
      message: string;
      recoveredCount: number;
      totalPieces: number;
    }> => {
      setSyncStatus('syncing');
      try {
        let deletedPieceIds: string[] = [];
        try {
          const storedDel = localStorage.getItem('fmp_deleted_piece_ids');
          if (storedDel) {
            deletedPieceIds = sanitizeDeletedPieceIds(JSON.parse(storedDel));
            localStorage.setItem('fmp_deleted_piece_ids', JSON.stringify(deletedPieceIds));
          }
        } catch {}

        // 1. Coleta todas as peças locais possíveis (memória, storage principal e cofre local)
        let candidatePieces = mergePiecesSafely(piecesRef.current, [], deletedPieceIds);
        try {
          const pStr = localStorage.getItem(STORAGE_KEYS.PIECES);
          if (pStr) {
            const pArr = JSON.parse(pStr);
            if (Array.isArray(pArr)) {
              candidatePieces = mergePiecesSafely(candidatePieces, pArr, deletedPieceIds);
            }
          }
          const vStr = localStorage.getItem(STORAGE_KEYS.PIECES_VAULT);
          if (vStr) {
            const vArr = JSON.parse(vStr);
            if (Array.isArray(vArr)) {
              candidatePieces = mergePiecesSafely(candidatePieces, vArr, deletedPieceIds);
            }
          }
        } catch {}

        // 2. Se Google Drive estiver conectado ou o usuário solicitou conexão, busca backup e fotos do Google Drive
        let drivePhotos: any[] = [];
        let driveDatabase: any = null;
        if (connectDriveIfNeeded || isGoogleDriveConnected()) {
          try {
            const driveResult = await recoverFromGoogleDrive(connectDriveIfNeeded);
            drivePhotos = driveResult.photos || [];
            driveDatabase = driveResult.backupDatabase || null;
          } catch (driveErr) {
            console.warn('[Recovery] Aviso ao consultar Google Drive do usuário:', driveErr);
          }
        }

        // 3. Chama o endpoint de recuperação profunda no servidor (que também varre a pasta pública do Drive, backups em disco e logs)
        const res = await fetch('/api/database/recover', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            clientPieces: candidatePieces,
            clientAuditLogs: auditLogsRef.current,
            clientSales: salesRef.current,
            clientReservations: reservationsRef.current,
            clientCustomers: customersRef.current,
            drivePhotos,
            driveDatabase,
            modifiedBy: currentUserRef.current ? currentUserRef.current.nome : 'Recuperação',
          }),
        });

        if (!res.ok) {
          throw new Error(`Servidor retornou HTTP ${res.status}`);
        }

        const data = await res.json();
        if (data && data.success && data.database) {
          const db = data.database;
          isApplyingServerUpdateRef.current = true;

          const finalPieces = mergePiecesSafely(
            Array.isArray(db.pieces) ? db.pieces : [],
            candidatePieces,
            deletedPieceIds
          );

          setPieces(finalPieces);
          safeSetItem(STORAGE_KEYS.PIECES, JSON.stringify(finalPieces));
          safeSetItem(STORAGE_KEYS.PIECES_VAULT, JSON.stringify(finalPieces));
          setServerPiecesCount(finalPieces.length);

          if (Array.isArray(db.customers) && db.customers.length > 0) {
            setCustomers(db.customers);
            safeSetItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(db.customers));
          }
          if (Array.isArray(db.sales) && db.sales.length > 0) {
            setSales(db.sales);
            safeSetItem(STORAGE_KEYS.SALES, JSON.stringify(db.sales));
          }
          if (Array.isArray(db.reservations) && db.reservations.length > 0) {
            setReservations(db.reservations);
            safeSetItem(STORAGE_KEYS.RESERVATIONS, JSON.stringify(db.reservations));
          }
          if (Array.isArray(db.auditLogs) && db.auditLogs.length > 0) {
            setAuditLogs(db.auditLogs);
            safeSetItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(db.auditLogs));
          }

          // Se encontrou peças e o Google Drive está conectado, já salva o backup atualizado na nuvem
          if (finalPieces.length > 0 && isGoogleDriveConnected()) {
            saveDatabaseBackupToGoogleDrive({
              ...db,
              pieces: finalPieces,
              lastModified: new Date().toISOString(),
            }).catch(() => {});
          }

          setSyncStatus('synced');
          setTimeout(() => setSyncStatus('idle'), 2500);

          return {
            success: true,
            message:
              data.message ||
              `Recuperação concluída: ${finalPieces.length} joia(s) ativa(s) no acervo.`,
            recoveredCount: data.recoveredCount || 0,
            totalPieces: finalPieces.length,
          };
        }

        setSyncStatus('idle');
        return {
          success: false,
          message: 'Não foi possível concluir a recuperação no servidor.',
          recoveredCount: 0,
          totalPieces: piecesRef.current.length,
        };
      } catch (err: any) {
        console.error('[RecoverLostPieces] Erro:', err);
        setSyncStatus('error');
        setTimeout(() => setSyncStatus('idle'), 3000);
        return {
          success: false,
          message: err?.message || 'Erro ao tentar recuperar joias.',
          recoveredCount: 0,
          totalPieces: piecesRef.current.length,
        };
      }
    },
    []
  );

  // Envio automático em segundo plano para o banco central e Google Drive quando o usuário adiciona/edita itens
  useEffect(() => {
    if (!hasLocalPendingChangesRef.current || isApplyingServerUpdateRef.current) {
      if (isApplyingServerUpdateRef.current) {
        isApplyingServerUpdateRef.current = false;
      }
      return;
    }

    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => {
      let deletedPieceIds: string[] = [];
      try {
        const stored = localStorage.getItem('fmp_deleted_piece_ids');
        if (stored) deletedPieceIds = sanitizeDeletedPieceIds(JSON.parse(stored));
      } catch {}

      const payloadToSave = {
        pieces: piecesRef.current,
        categories: categoriesRef.current,
        customers: customersRef.current,
        sales: salesRef.current,
        reservations: reservationsRef.current,
        users: usersRef.current,
        auditLogs: auditLogsRef.current.slice(0, 200),
        storeSettings: storeSettingsRef.current,
        deletedPieceIds,
        modifiedBy: currentUserRef.current ? currentUserRef.current.nome : 'Administrador',
      };

      fetch('/api/database/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payloadToSave),
      })
        .then((res) => res.json())
        .then((res) => {
          if (res && res.success) {
            hasLocalPendingChangesRef.current = false;
            serverLastModifiedRef.current = res.lastModified;
            setLastSyncTime(
              new Date().toLocaleTimeString('pt-BR', {
                hour: '2-digit',
                minute: '2-digit',
              })
            );
            setServerPiecesCount(piecesRef.current.length);
          }
        })
        .catch((err) => {
          console.warn('[AutoSave] Aviso: alteração mantida localmente, aguardando servidor:', err);
        });

      // Salva backup automático na pasta do Google Drive se conectado
      if (piecesRef.current.length > 0 && isGoogleDriveConnected()) {
        saveDatabaseBackupToGoogleDrive({
          ...payloadToSave,
          lastModified: new Date().toISOString(),
        }).catch(() => {});
      }
    }, 1500);

    return () => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    };
  }, [pieces, categories, customers, sales, reservations, users, auditLogs, storeSettings]);

  // Sincronização inicial e verificação periódica segura (NUNCA sobrescreve estoque local com array vazio!)
  useEffect(() => {
    const runInitialSyncAndRecovery = async () => {
      const res = await syncWithServer(false, false);
      if ((res.count === 0 || piecesRef.current.length === 0)) {
        await recoverLostPieces(false);
      }
    };
    runInitialSyncAndRecovery();

    // Verificação periódica leve a cada 20 segundos usando syncWithServer aditivo
    const interval = setInterval(async () => {
      try {
        const res = await fetch('/api/health');
        if (res.ok) {
          const data = await res.json();
          if (
            data.lastModified &&
            serverLastModifiedRef.current &&
            data.lastModified !== serverLastModifiedRef.current
          ) {
            await syncWithServer(false, false);
          }
        }
      } catch {
        // Ignora erros momentâneos de rede
      }
    }, 20000);

    let lastFocusSync = 0;
    const handleWindowFocus = () => {
      const now = Date.now();
      if (now - lastFocusSync > 15000) {
        lastFocusSync = now;
        syncWithServer(false, false);
      }
    };

    window.addEventListener('focus', handleWindowFocus);
    window.addEventListener('online', handleWindowFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', handleWindowFocus);
      window.removeEventListener('online', handleWindowFocus);
    };
  }, [syncWithServer, recoverLostPieces]);

  // Auditoria Helper
  const addAuditLog = (
    acao: AuditLog['acao'],
    registroAfetado: string,
    valoresAnteriores?: string,
    valoresNovos?: string,
    observacao?: string
  ) => {
    const newLog: AuditLog = {
      id: 'log_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
      dataHora: getCurrentDateTimeBR(),
      usuario: currentUser ? currentUser.nome : 'Sistema',
      acao,
      registroAfetado,
      valoresAnteriores,
      valoresNovos,
      observacao,
    };
    setAuditLogs((prev) => [newLog, ...prev]);
  };

  // Gerador de código sequencial para peças FMP-0001, FMP-0002...
  const getNextPieceCode = (): string => {
    let maxNum = 0;
    const piecesPool = Array.isArray(piecesRef.current) && piecesRef.current.length > 0 ? piecesRef.current : pieces;
    if (Array.isArray(piecesPool)) {
      for (const p of piecesPool) {
        if (p && typeof p.codigoInterno === 'string') {
          const match = p.codigoInterno.match(/FMP-(\d+)/);
          if (match && match[1]) {
            const num = parseInt(match[1], 10);
            if (!isNaN(num) && num > maxNum) maxNum = num;
          }
        }
      }
    }
    // Também inspeciona códigos excluídos para nunca reutilizar código excluído que colida com sincronização
    try {
      const storedDelStr = localStorage.getItem('fmp_deleted_piece_ids');
      if (storedDelStr) {
        const deletedIds = JSON.parse(storedDelStr);
        if (Array.isArray(deletedIds)) {
          for (const did of deletedIds) {
            if (typeof did === 'string') {
              const match = did.match(/FMP-(\d+)/);
              if (match && match[1]) {
                const num = parseInt(match[1], 10);
                if (!isNaN(num) && num > maxNum) maxNum = num;
              }
            }
          }
        }
      }
    } catch {}

    const nextNum = maxNum + 1;
    return `FMP-${String(nextNum).padStart(4, '0')}`;
  };

  // Gerador de número de venda VND-2026-001
  const getNextSaleNumber = (): string => {
    const year = new Date().getFullYear();
    let maxNum = 0;
    if (Array.isArray(sales)) {
      for (const s of sales) {
        if (s && typeof s.numeroVenda === 'string') {
          const match = s.numeroVenda.match(/VND-\d{4}-(\d+)/);
          if (match && match[1]) {
            const num = parseInt(match[1], 10);
            if (!isNaN(num) && num > maxNum) maxNum = num;
          }
        }
      }
    }
    const nextNum = maxNum + 1;
    return `VND-${year}-${String(nextNum).padStart(3, '0')}`;
  };

  // Autenticação
  const login = (emailOrUser: string, senha: string) => {
    const cleanInput = emailOrUser.trim().toLowerCase();
    const user = users.find(
      (u) =>
        u.email.toLowerCase() === cleanInput ||
        u.nome.toLowerCase() === cleanInput
    );

    if (!user) {
      return { success: false, message: 'Usuário ou senha incorretos.' };
    }

    if (!user.ativo) {
      return { success: false, message: 'Usuário inativo. Entre em contato com outro administrador.' };
    }

    if (user.senha !== senha) {
      return { success: false, message: 'Usuário ou senha incorretos.' };
    }

    const updatedUser = {
      ...user,
      ultimoAcesso: getCurrentDateTimeBR(),
    };

    setUsers((prev) => prev.map((u) => (u.id === user.id ? updatedUser : u)));
    setCurrentUser(updatedUser);

    addAuditLog('Login', `Acesso do usuário ${user.nome}`, undefined, undefined, 'Login efetuado com sucesso.');

    return { success: true };
  };

  const logout = () => {
    if (currentUser) {
      addAuditLog('Alteração de usuário', `Logout do usuário ${currentUser.nome}`, undefined, undefined, 'Sessão encerrada.');
    }
    setCurrentUser(null);
  };

  const recoverPassword = (email: string) => {
    const cleanEmail = email.trim().toLowerCase();
    const user = users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (!user) {
      return {
        success: false,
        message: 'E-mail não encontrado no cadastro de administradores.',
      };
    }
    // Em ambiente local do negócio, reseta para a senha padrão segura temporária
    const tempPass = 'pratas123';
    setUsers((prev) =>
      prev.map((u) => (u.id === user.id ? { ...u, senha: tempPass } : u))
    );
    addAuditLog(
      'Alteração de usuário',
      `Recuperação de senha solicitada para ${user.nome}`,
      undefined,
      'Senha resetada para senha temporária padrão',
      `E-mail: ${user.email}`
    );
    return {
      success: true,
      message: `A senha de acesso foi temporariamente redefinida para: ${tempPass}. Recomendamos alterá-la na aba Usuários após o login.`,
    };
  };

  const toggleUserActive = (userId: string) => {
    if (currentUser && currentUser.id === userId) {
      alert('Você não pode desativar seu próprio usuário logado.');
      return;
    }
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id === userId) {
          const newStatus = !u.ativo;
          addAuditLog(
            'Alteração de usuário',
            `Status do usuário ${u.nome}`,
            u.ativo ? 'Ativo' : 'Inativo',
            newStatus ? 'Ativo' : 'Inativo'
          );
          return { ...u, ativo: newStatus };
        }
        return u;
      })
    );
  };

  const resetUserPassword = (userId: string, novaSenha: string) => {
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id === userId) {
          addAuditLog(
            'Alteração de usuário',
            `Senha alterada para o usuário ${u.nome}`,
            undefined,
            '***'
          );
          return { ...u, senha: novaSenha };
        }
        return u;
      })
    );
  };

  // Categorias
  const addCategory = (name: string): boolean => {
    const trimmed = name.trim();
    if (!trimmed) return false;
    if (categories.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
      return false;
    }
    setCategories((prev) => [...prev, trimmed]);
    addAuditLog('Configuração alterada', `Nova categoria adicionada: ${trimmed}`);
    return true;
  };

  const removeCategory = (name: string) => {
    setCategories((prev) => prev.filter((c) => c !== name));
    addAuditLog('Configuração alterada', `Categoria removida: ${name}`);
  };

  const addUser = (userData: Omit<User, 'id'>) => {
    const newUser: User = {
      id: 'usr_' + Date.now(),
      ...userData,
    };
    setUsers((prev) => [...prev, newUser]);
    addAuditLog('Alteração de usuário', `Novo administrador cadastrado: ${newUser.nome}`);
  };

  const updateUserStatus = (userId: string, active: boolean) => {
    toggleUserActive(userId);
  };

  const updateUserPassword = (userId: string, novaSenha: string) => {
    resetUserPassword(userId, novaSenha);
  };

  // Peças
  const addPiece = (pieceData: Omit<Piece, 'id' | 'codigoInterno' | 'historico'>): Piece => {
    const codigoInterno = getNextPieceCode();
    try {
      const stored = localStorage.getItem('fmp_deleted_piece_ids');
      if (stored) {
        const arr = JSON.parse(stored);
        if (Array.isArray(arr)) {
          const filtered = arr.filter((x: string) => x !== codigoInterno);
          localStorage.setItem('fmp_deleted_piece_ids', JSON.stringify(filtered));
        }
      }
    } catch {}

    const quantidade = pieceData.quantidade !== undefined ? Math.max(1, Number(pieceData.quantidade) || 1) : 1;
    const precoVenda = Number(pieceData.precoVenda) || 0;
    const custoAquisicao = Number(pieceData.custoAquisicao) || 0;

    const newPiece: Piece = {
      ...pieceData,
      quantidade,
      precoVenda,
      custoAquisicao,
      id: 'peca_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
      codigoInterno,
      historico: [
        {
          id: 'hist_' + Date.now(),
          data: getCurrentDateTimeBR(),
          tipo: 'Cadastro',
          descricao: `Peça cadastrada no estoque com saldo inicial de ${quantidade} unidade(s).`,
          usuario: currentUser ? currentUser.nome : 'Sistema',
          valorNovo: `R$ ${precoVenda.toFixed(2)}`,
        },
      ],
    };

    setPieces((prev) => [newPiece, ...prev]);
    markLocalChange();
    addAuditLog(
      'Cadastro de peça',
      `${newPiece.codigoInterno} - ${newPiece.nome}`,
      undefined,
      `Preço: R$ ${precoVenda.toFixed(2)} | Custo: R$ ${custoAquisicao.toFixed(2)} | Qtd: ${newPiece.quantidade} un. | Status: ${newPiece.status}`
    );
    return newPiece;
  };

  // Cadastro de Modelo com Múltiplas Peças Individuais
  const addBatchPieces = (
    basePiece: Omit<Piece, 'id' | 'codigoInterno' | 'historico' | 'tamanho'>,
    variations: { tamanho: string; quantidade?: number; precoVenda?: number; custoAquisicao?: number }[]
  ): Piece[] => {
    const created: Piece[] = [];
    let currentPieces = [...pieces];

    variations.forEach((v, index) => {
      // Calcular próximo código com segurança
      let maxNum = 0;
      for (const p of currentPieces) {
        if (p && typeof p.codigoInterno === 'string') {
          const match = p.codigoInterno.match(/FMP-(\d+)/);
          if (match && match[1]) {
            const num = parseInt(match[1], 10);
            if (!isNaN(num) && num > maxNum) maxNum = num;
          }
        }
      }
      const nextCode = `FMP-${String(maxNum + 1).padStart(4, '0')}`;
      try {
        const stored = localStorage.getItem('fmp_deleted_piece_ids');
        if (stored) {
          const arr = JSON.parse(stored);
          if (Array.isArray(arr)) {
            const filtered = arr.filter((x: string) => x !== nextCode);
            localStorage.setItem('fmp_deleted_piece_ids', JSON.stringify(filtered));
          }
        }
      } catch {}
      const qtd = v.quantidade !== undefined ? Math.max(1, Number(v.quantidade) || 1) : Math.max(1, Number((basePiece as any).quantidade) || 1);
      const precoVenda = Number(v.precoVenda ?? basePiece.precoVenda) || 0;
      const custoAquisicao = Number(v.custoAquisicao ?? basePiece.custoAquisicao) || 0;

      const piece: Piece = {
        ...basePiece,
        id: 'peca_' + (Date.now() + index) + '_' + Math.random().toString(36).substring(2, 6),
        codigoInterno: nextCode,
        tamanho: v.tamanho,
        quantidade: qtd,
        precoVenda,
        custoAquisicao,
        historico: [
          {
            id: 'hist_' + (Date.now() + index),
            data: getCurrentDateTimeBR(),
            tipo: 'Cadastro',
            descricao: `Peça individual criada a partir do modelo ${basePiece.nome} (${v.tamanho}) com ${qtd} un.`,
            usuario: currentUser ? currentUser.nome : 'Sistema',
            valorNovo: `R$ ${precoVenda.toFixed(2)}`,
          },
        ],
      };

      created.push(piece);
      currentPieces = [piece, ...currentPieces];
    });

    setPieces(currentPieces);
    markLocalChange();
    addAuditLog(
      'Cadastro de peça',
      `Lote do modelo: ${basePiece.nome}`,
      undefined,
      `${created.length} peças individuais geradas (${created.map((c) => `${c.codigoInterno} [${c.tamanho}]`).join(', ')})`
    );
    return created;
  };

  const updatePiece = (id: string, updates: Partial<Piece>) => {
    markLocalChange();
    setPieces((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;

        const newHistory = [...p.historico];
        const now = getCurrentDateTimeBR();
        const user = currentUser ? currentUser.nome : 'Sistema';

        // Detectar alteração de quantidade em estoque
        if (updates.quantidade !== undefined && updates.quantidade !== p.quantidade) {
          newHistory.unshift({
            id: 'hist_' + Date.now() + '_qtd',
            data: now,
            tipo: 'Edição',
            descricao: `Estoque ajustado de ${p.quantidade ?? 0} para ${updates.quantidade} unidade(s).`,
            usuario: user,
            valorAnterior: p.quantidade,
            valorNovo: updates.quantidade,
          });
          addAuditLog(
            'Alteração de peça',
            `${p.codigoInterno} - ${p.nome} (Estoque)`,
            `${p.quantidade ?? 0} un.`,
            `${updates.quantidade} un.`
          );

          // Se a quantidade for zerada e status era Disponível, atualiza para Vendida
          if (updates.quantidade === 0 && (!updates.status || updates.status === 'Disponível')) {
            updates.status = 'Vendida';
          } else if (updates.quantidade > 0 && p.status === 'Vendida' && !updates.status) {
            updates.status = 'Disponível';
          }
        }

        // Detectar alteração de preço
        if (updates.precoVenda !== undefined && updates.precoVenda !== p.precoVenda) {
          newHistory.unshift({
            id: 'hist_' + Date.now(),
            data: now,
            tipo: 'Alteração de Preço',
            descricao: `Preço de venda alterado de R$ ${p.precoVenda.toFixed(2)} para R$ ${updates.precoVenda.toFixed(2)}.`,
            usuario: user,
            valorAnterior: p.precoVenda,
            valorNovo: updates.precoVenda,
          });
          addAuditLog(
            'Alteração de preço',
            `${p.codigoInterno} - ${p.nome}`,
            `R$ ${p.precoVenda.toFixed(2)}`,
            `R$ ${updates.precoVenda.toFixed(2)}`
          );
        }

        // Detectar alteração de status manual
        if (updates.status !== undefined && updates.status !== p.status) {
          newHistory.unshift({
            id: 'hist_' + Date.now() + '_status',
            data: now,
            tipo: updates.status === 'Perdida ou avariada' ? 'Perda ou Avaria' : 'Edição',
            descricao: `Status alterado de "${p.status}" para "${updates.status}".`,
            usuario: user,
            valorAnterior: p.status,
            valorNovo: updates.status,
          });
          addAuditLog(
            'Alteração de status',
            `${p.codigoInterno} - ${p.nome}`,
            p.status,
            updates.status
          );
        }

        // Detectar alteração de foto
        if (updates.fotoPrincipal !== undefined && updates.fotoPrincipal !== p.fotoPrincipal) {
          newHistory.unshift({
            id: 'hist_' + Date.now() + '_foto',
            data: now,
            tipo: 'Edição',
            descricao: 'Foto da joia atualizada manualmente.',
            usuario: user,
          });
          addAuditLog(
            'Alteração de peça',
            `${p.codigoInterno} - ${p.nome} (Foto)`,
            undefined,
            'Nova imagem vinculada à joia'
          );
        }

        return {
          ...p,
          ...updates,
          historico: newHistory,
        };
      })
    );
  };

  const deleteOrInactivatePiece = (id: string, reason?: string) => {
    // Regra de negócio: peças não devem ser excluídas fisicamente para preservar histórico!
    updatePiece(id, {
      status: 'Inativa',
      observacoes: reason ? `Inativada: ${reason}` : 'Peça inativada no sistema.',
    });
  };

  const deletePiece = (id: string): { success: boolean; message: string } => {
    const pieceToDelete = pieces.find((p) => p.id === id || p.codigoInterno === id);
    if (!pieceToDelete) {
      return { success: false, message: 'Peça não encontrada no estoque.' };
    }

    const targetId = pieceToDelete.id;
    const targetCode = pieceToDelete.codigoInterno;

    // Remove do estoque local e do cofre imediatamente
    const updatedPieces = pieces.filter((p) => p.id !== targetId);
    setPieces(updatedPieces);
    safeSetItem(STORAGE_KEYS.PIECES, JSON.stringify(updatedPieces));
    safeSetItem(STORAGE_KEYS.PIECES_VAULT, JSON.stringify(updatedPieces));
    markLocalChange();

    // Remove eventuais reservas ativas associadas à peça excluída
    setReservations((prev) =>
      prev.filter((r) => r.pecaId !== targetId && r.pecaCodigo !== targetCode)
    );

    // Registra APENAS o ID único (peca_...) como tombstone, NUNCA o código FMP-xxxx
    let activeDelList: string[] = [];
    try {
      const stored = localStorage.getItem('fmp_deleted_piece_ids') || '[]';
      activeDelList = sanitizeDeletedPieceIds(JSON.parse(stored));
      if (targetId && !activeDelList.includes(targetId)) {
        activeDelList.push(targetId);
      }
      localStorage.setItem('fmp_deleted_piece_ids', JSON.stringify(activeDelList));
    } catch {
      // Fallback
    }

    // Registra log de auditoria
    addAuditLog(
      'Exclusão de peça',
      `${pieceToDelete.codigoInterno} - ${pieceToDelete.nome}`,
      `Status: ${pieceToDelete.status} | Qtd: ${pieceToDelete.quantidade}`,
      'Excluída do cadastro de estoque e replicada no servidor',
      `Excluída por ${currentUser ? currentUser.nome : 'Administrador'}`
    );

    // Envia DELETE imediatamente para o servidor central
    fetch(`/api/pieces/${encodeURIComponent(targetId)}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        codigoInterno: targetCode,
        deletedBy: currentUser ? currentUser.nome : 'Administrador',
      }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data && data.success) {
          serverLastModifiedRef.current = data.lastModified;
          setServerPiecesCount(data.piecesCount ?? updatedPieces.length);
          setLastSyncTime(
            new Date().toLocaleTimeString('pt-BR', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            })
          );
        }
      })
      .catch((err) => {
        console.warn('[Exclusão] Aviso ao comunicar exclusão ao servidor:', err);
      });

    return {
      success: true,
      message: `Joia "${pieceToDelete.nome}" (${pieceToDelete.codigoInterno}) excluída com sucesso do estoque!`,
    };
  };

  // Clientes
  const addCustomer = (customerData: Omit<Customer, 'id' | 'dataCadastro'>): Customer => {
    const newCustomer: Customer = {
      ...customerData,
      id: 'cli_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
      dataCadastro: getCurrentDateBR(),
    };
    setCustomers((prev) => [newCustomer, ...prev]);
    addAuditLog('Cadastro de cliente', `${newCustomer.nomeCompleto} (${newCustomer.whatsapp})`);
    return newCustomer;
  };

  const updateCustomer = (id: string, updates: Partial<Customer>) => {
    setCustomers((prev) =>
      prev.map((c) => {
        if (c.id === id) {
          addAuditLog('Cadastro de cliente', `Atualização cadastral de ${c.nomeCompleto}`);
          return { ...c, ...updates };
        }
        return c;
      })
    );
  };

  // Vendas
  const createSale = ({
    clienteId,
    clienteNome,
    clienteWhatsapp,
    canalVenda,
    tipoVenda,
    itensVenda,
    pecasSelecionadas,
    desconto,
    formaPagamento,
    observacoes,
    dataPagamento,
    numeroParcelas = 1,
    valorEntrada = 0,
    primeiroVencimento,
    intervaloDias = 30,
  }: {
    clienteId?: string;
    clienteNome?: string;
    clienteWhatsapp?: string;
    canalVenda: SalesChannel;
    tipoVenda: SaleType;
    itensVenda?: { peca: Piece; quantidade: number }[];
    pecasSelecionadas?: Piece[];
    desconto: number;
    formaPagamento: PaymentMethod;
    observacoes?: string;
    dataPagamento?: string;
    numeroParcelas?: number;
    valorEntrada?: number;
    primeiroVencimento?: string;
    intervaloDias?: number;
  }) => {
    // Normalizar itens recebidos (com suporte a quantidade por peça)
    const normalizedItems: { peca: Piece; quantidade: number }[] =
      itensVenda && itensVenda.length > 0
        ? itensVenda
        : (pecasSelecionadas || []).map((p) => ({ peca: p, quantidade: 1 }));

    if (normalizedItems.length === 0) {
      return { success: false, message: 'Nenhuma peça foi selecionada para a venda.' };
    }

    // Validar status e estoque disponível de cada peça
    for (const item of normalizedItems) {
      const pieceCurrent = pieces.find((p) => p.id === item.peca.id);
      if (!pieceCurrent) {
        return { success: false, message: `Peça ${item.peca.codigoInterno} não encontrada no cadastro.` };
      }

      // Permitir venda de peças Disponíveis ou Reservadas (a reserva ativa será concluída automaticamente abaixo)
      if (pieceCurrent.status !== 'Disponível' && pieceCurrent.status !== 'Reservada') {
        return {
          success: false,
          message: `A peça ${pieceCurrent.codigoInterno} (${pieceCurrent.nome}) não está disponível para venda (Status: ${pieceCurrent.status}).`,
        };
      }

      // Validar saldo em estoque
      const saldoDisponivel = pieceCurrent.quantidade ?? 1;
      if (saldoDisponivel < item.quantidade) {
        return {
          success: false,
          message: `Saldo insuficiente para ${pieceCurrent.codigoInterno} - ${pieceCurrent.nome}. Em estoque: ${saldoDisponivel} un., solicitado: ${item.quantidade} un.`,
        };
      }
    }

    const valorProdutos = normalizedItems.reduce(
      (acc, item) => acc + item.peca.precoVenda * item.quantidade,
      0
    );
    const valorFinal = Math.max(0, valorProdutos - desconto);
    const numeroVenda = getNextSaleNumber();
    const dataHora = getCurrentDateTimeBR();
    const usuarioResponsavel = currentUser ? currentUser.nome : 'Administrador';

    // Gerar parcelas se for parcelada
    const parcelas: Installment[] = [];
    if (tipoVenda === 'Parcelada' && numeroParcelas > 0) {
      const valorRestante = valorFinal - (valorEntrada || 0);
      const valorPorParcelaBase = valorRestante / (valorEntrada ? numeroParcelas - 1 : numeroParcelas);
      
      let parcelaIndex = 1;

      // Parcela de entrada (se houver)
      if (valorEntrada && valorEntrada > 0) {
        parcelas.push({
          id: `parc_${Date.now()}_entrada`,
          vendaId: '',
          numeroParcela: parcelaIndex++,
          totalParcelas: numeroParcelas,
          dataVencimento: getCurrentDateBR(),
          valor: valorEntrada,
          status: 'Paga',
          dataPagamento: getCurrentDateBR(),
          valorPago: valorEntrada,
          formaPagamento,
          observacoes: 'Entrada paga no ato da compra.',
        });
      }

      // Próximas parcelas
      const numParcelasRestantes = valorEntrada ? numeroParcelas - 1 : numeroParcelas;
      const baseDate = primeiroVencimento
        ? new Date(primeiroVencimento.includes('/') ? primeiroVencimento.split('/').reverse().join('-') : primeiroVencimento)
        : new Date();

      for (let i = 0; i < numParcelasRestantes; i++) {
        const dueDate = new Date(baseDate);
        if (!primeiroVencimento) {
          dueDate.setDate(dueDate.getDate() + (i + 1) * intervaloDias);
        } else {
          dueDate.setDate(dueDate.getDate() + i * intervaloDias);
        }

        const d = String(dueDate.getDate()).padStart(2, '0');
        const m = String(dueDate.getMonth() + 1).padStart(2, '0');
        const y = dueDate.getFullYear();
        const dateStr = `${d}/${m}/${y}`;

        parcelas.push({
          id: `parc_${Date.now()}_${i + 1}`,
          vendaId: '',
          numeroParcela: parcelaIndex++,
          totalParcelas: numeroParcelas,
          dataVencimento: dateStr,
          valor: Number(valorPorParcelaBase.toFixed(2)),
          status: 'Pendente',
          observacoes: `Parcela referente à venda ${numeroVenda}.`,
        });
      }
    }

    const saleId = 'sale_' + Date.now();
    parcelas.forEach((p) => {
      p.vendaId = saleId;
    });

    const newSale: Sale = {
      id: saleId,
      numeroVenda,
      dataHora,
      clienteId,
      clienteNome: clienteNome || 'Cliente não identificado',
      clienteWhatsapp,
      canalVenda,
      tipoVenda,
      itens: normalizedItems.map((item) => ({
        pecaId: item.peca.id,
        codigoInterno: item.peca.codigoInterno,
        nome: item.peca.nome,
        categoria: item.peca.categoria,
        tamanho: item.peca.tamanho,
        quantidade: item.quantidade,
        precoUnitario: item.peca.precoVenda,
        custoUnitario: item.peca.custoAquisicao,
        foto: item.peca.fotoPrincipal,
      })),
      valorProdutos,
      desconto,
      valorFinal,
      formaPagamento,
      status: 'Concluída',
      observacoes,
      usuarioResponsavel,
      dataPagamento: tipoVenda === 'À vista' ? dataPagamento || getCurrentDateBR() : undefined,
      numeroParcelas: tipoVenda === 'Parcelada' ? numeroParcelas : undefined,
      valorEntrada: tipoVenda === 'Parcelada' ? valorEntrada : undefined,
      intervaloDias: tipoVenda === 'Parcelada' ? intervaloDias : undefined,
      parcelas: tipoVenda === 'Parcelada' ? parcelas : undefined,
    };

    // 1. Atualizar estoque e status de cada peça
    setPieces((prev) =>
      prev.map((p) => {
        const itemVendido = normalizedItems.find((it) => it.peca.id === p.id);
        if (itemVendido) {
          const saldoAtual = p.quantidade ?? 1;
          const novaQuantidade = Math.max(0, saldoAtual - itemVendido.quantidade);
          const novoStatus: PieceStatus = novaQuantidade === 0 ? 'Vendida' : p.status;

          return {
            ...p,
            quantidade: novaQuantidade,
            status: novoStatus,
            historico: [
              {
                id: 'hist_' + Date.now() + '_' + p.id,
                data: dataHora,
                tipo: 'Venda',
                descricao: `Venda ${numeroVenda} (${canalVenda}) de ${itemVendido.quantidade} unidade(s) para ${newSale.clienteNome}. Estoque restante: ${novaQuantidade} un.`,
                usuario: usuarioResponsavel,
                valorNovo: `R$ ${p.precoVenda.toFixed(2)}`,
              },
              ...p.historico,
            ],
          };
        }
        return p;
      })
    );

    // 2. Se existia reserva para alguma das peças vendidas por completo, marca reserva como concluída
    setReservations((prev) =>
      prev.map((r) => {
        if (normalizedItems.some((it) => it.peca.id === r.pecaId) && r.status === 'Ativa') {
          return { ...r, status: 'Concluída em Venda' };
        }
        return r;
      })
    );

    // 3. Adicionar venda
    setSales((prev) => [newSale, ...prev]);

    // 4. Registrar auditoria
    addAuditLog(
      'Criação de venda',
      `Venda ${numeroVenda} (${canalVenda})`,
      undefined,
      `Total: R$ ${valorFinal.toFixed(2)} | Cliente: ${newSale.clienteNome} | Peças: ${normalizedItems.map((it) => `${it.peca.codigoInterno} (${it.quantidade}x)`).join(', ')}`,
      observacoes
    );

    return { success: true, message: `Venda ${numeroVenda} registrada com sucesso!`, sale: newSale };
  };

  // Cancelamento de Venda
  const cancelSale = (saleId: string, motivo: string) => {
    const sale = sales.find((s) => s.id === saleId);
    if (!sale) return { success: false, message: 'Venda não encontrada.' };
    if (sale.status === 'Cancelada') {
      return { success: false, message: 'Esta venda já está cancelada.' };
    }

    const now = getCurrentDateTimeBR();
    const user = currentUser ? currentUser.nome : 'Administrador';

    // 1. Atualizar status da venda para Cancelada e cancelar parcelas pendentes
    setSales((prev) =>
      prev.map((s) => {
        if (s.id === saleId) {
          const updatedParcelas = s.parcelas?.map((p) =>
            p.status === 'Pendente' || p.status === 'Vencida'
              ? { ...p, status: 'Cancelada' as const, observacoes: `Cancelada com a venda: ${motivo}` }
              : p
          );
          return {
            ...s,
            status: 'Cancelada',
            motivoCancelamento: motivo,
            dataCancelamento: now,
            usuarioCancelamento: user,
            parcelas: updatedParcelas,
          };
        }
        return s;
      })
    );

    // 2. Retornar peças para estoque (restituindo quantidade)
    setPieces((prev) =>
      prev.map((p) => {
        const itemCancelado = sale.itens.find((i) => i.pecaId === p.id);
        if (itemCancelado) {
          const qtdEstorno = itemCancelado.quantidade || 1;
          const novaQuantidade = (p.quantidade ?? 0) + qtdEstorno;
          const novoStatus = p.status === 'Vendida' ? 'Disponível' : p.status;

          return {
            ...p,
            quantidade: novaQuantidade,
            status: novoStatus,
            historico: [
              {
                id: 'hist_' + Date.now() + '_' + p.id,
                data: now,
                tipo: 'Cancelamento de Venda',
                descricao: `Venda ${sale.numeroVenda} cancelada. Motivo: ${motivo}. Estorno de ${qtdEstorno} unidade(s). Saldo atual: ${novaQuantidade} un.`,
                usuario: user,
                valorAnterior: p.status,
                valorNovo: novoStatus,
              },
              ...p.historico,
            ],
          };
        }
        return p;
      })
    );

    // 3. Auditoria
    addAuditLog(
      'Cancelamento de venda',
      `Venda ${sale.numeroVenda}`,
      'Concluída',
      'Cancelada',
      `Motivo: ${motivo}. Peças retornadas ao estoque: ${sale.itens.map((i) => `${i.codigoInterno} (${i.quantidade || 1} un.)`).join(', ')}`
    );

    return { success: true, message: `Venda ${sale.numeroVenda} cancelada com sucesso. Peças e quantidades retornaram ao estoque.` };
  };

  // Devolução Parcial ou Total de Peças
  const returnPieces = (
    saleId: string,
    pecasDevolvidas: { pecaId: string; motivo: string; novoStatus: PieceStatus }[]
  ) => {
    const sale = sales.find((s) => s.id === saleId);
    if (!sale) return { success: false, message: 'Venda não encontrada.' };

    const now = getCurrentDateTimeBR();
    const user = currentUser ? currentUser.nome : 'Administrador';

    // 1. Atualizar estoque de cada peça devolvida
    setPieces((prev) =>
      prev.map((p) => {
        const itemDev = pecasDevolvidas.find((d) => d.pecaId === p.id);
        if (itemDev) {
          const itemVenda = sale.itens.find((i) => i.pecaId === p.id);
          const qtdDevolvida = itemVenda?.quantidade || 1;
          const novaQuantidade = (p.quantidade ?? 0) + qtdDevolvida;

          return {
            ...p,
            quantidade: novaQuantidade,
            status: itemDev.novoStatus,
            historico: [
              {
                id: 'hist_' + Date.now() + '_' + p.id,
                data: now,
                tipo: 'Devolução',
                descricao: `Devolução de ${qtdDevolvida} unidade(s) referente à venda ${sale.numeroVenda}. Motivo: ${itemDev.motivo}. Novo status: ${itemDev.novoStatus}. Saldo atual: ${novaQuantidade} un.`,
                usuario: user,
                valorAnterior: p.status,
                valorNovo: itemDev.novoStatus,
              },
              ...p.historico,
            ],
          };
        }
        return p;
      })
    );

    // 2. Atualizar itens da venda e status da venda
    setSales((prev) =>
      prev.map((s) => {
        if (s.id === saleId) {
          const updatedItens = s.itens.map((item) => {
            const dev = pecasDevolvidas.find((d) => d.pecaId === item.pecaId);
            if (dev) {
              return {
                ...item,
                devolvida: true,
                motivoDevolucao: dev.motivo,
                dataDevolucao: now,
              };
            }
            return item;
          });

          const todasDevolvidas = updatedItens.every((i) => i.devolvida);
          const novoStatusVenda = todasDevolvidas
            ? ('Devolvida Totalmente' as const)
            : ('Devolvida Parcialmente' as const);

          return {
            ...s,
            itens: updatedItens,
            status: novoStatusVenda,
          };
        }
        return s;
      })
    );

    // 3. Auditoria
    addAuditLog(
      'Devolução de peça',
      `Venda ${sale.numeroVenda}`,
      undefined,
      `${pecasDevolvidas.length} peça(s) devolvida(s).`,
      pecasDevolvidas.map((d) => `Peça ID ${d.pecaId}: ${d.motivo} -> ${d.novoStatus}`).join('; ')
    );

    return { success: true, message: 'Devolução registrada com sucesso e estoque atualizado.' };
  };

  const returnPieceFromSale = (
    saleId: string,
    pecaId: string,
    motivo: string,
    novoStatus: PieceStatus
  ) => {
    return returnPieces(saleId, [{ pecaId, motivo, novoStatus }]);
  };

  // Parcelas
  const payInstallment = (
    vendaId: string,
    parcelaId: string,
    valorPago: number,
    dataPagamento: string,
    formaPagamento?: PaymentMethod,
    observacoes?: string
  ) => {
    setSales((prev) =>
      prev.map((s) => {
        if (s.id === vendaId && s.parcelas) {
          const updatedParcelas = s.parcelas.map((p) => {
            if (p.id === parcelaId) {
              const isFullPayment = valorPago >= p.valor;
              return {
                ...p,
                status: isFullPayment ? ('Paga' as const) : p.status,
                valorPago: (p.valorPago || 0) + valorPago,
                dataPagamento: dataPagamento || getCurrentDateBR(),
                formaPagamento: formaPagamento || p.formaPagamento,
                observacoes: observacoes
                  ? `${p.observacoes ? p.observacoes + ' | ' : ''}${observacoes}`
                  : p.observacoes,
              };
            }
            return p;
          });
          return { ...s, parcelas: updatedParcelas };
        }
        return s;
      })
    );

    addAuditLog(
      'Registro de pagamento',
      `Parcela de Venda ID: ${vendaId}`,
      undefined,
      `Valor pago: R$ ${valorPago.toFixed(2)} em ${dataPagamento}`,
      observacoes
    );
  };

  const cancelInstallment = (vendaId: string, parcelaId: string, motivo: string) => {
    setSales((prev) =>
      prev.map((s) => {
        if (s.id === vendaId && s.parcelas) {
          const updatedParcelas = s.parcelas.map((p) => {
            if (p.id === parcelaId) {
              return {
                ...p,
                status: 'Cancelada' as const,
                observacoes: `${p.observacoes ? p.observacoes + ' | ' : ''}Cancelada: ${motivo}`,
              };
            }
            return p;
          });
          return { ...s, parcelas: updatedParcelas };
        }
        return s;
      })
    );

    addAuditLog(
      'Alteração de parcela',
      `Cancelamento de Parcela (Venda ${vendaId})`,
      undefined,
      'Status: Cancelada',
      motivo
    );
  };

  const updateInstallment = (
    vendaId: string,
    parcelaId: string,
    updates: Partial<Installment>
  ) => {
    setSales((prev) =>
      prev.map((s) => {
        if (s.id === vendaId && s.parcelas) {
          const updatedParcelas = s.parcelas.map((p) => {
            if (p.id === parcelaId) {
              return { ...p, ...updates };
            }
            return p;
          });
          return { ...s, parcelas: updatedParcelas };
        }
        return s;
      })
    );

    addAuditLog(
      'Alteração de parcela',
      `Parcela atualizada (Venda ${vendaId})`,
      undefined,
      JSON.stringify(updates)
    );
  };

  // Reservas
  const createReservation = (
    pecaIdOrOptions:
      | string
      | {
          pecaId: string;
          clienteId: string;
          canalOrigem?: 'Instagram' | 'WhatsApp' | 'Presencial';
          dataLimite?: string;
          dataExpiracao?: string;
          observacoes?: string;
          observacao?: string;
        },
    clienteIdParam?: string,
    dataExpiracaoParam?: string,
    observacaoParam?: string
  ) => {
    let pId: string;
    let cId: string;
    let dExp: string | undefined;
    let obs: string | undefined;
    let canal: 'Instagram' | 'WhatsApp' | 'Presencial' = 'Instagram';

    if (typeof pecaIdOrOptions === 'object') {
      pId = pecaIdOrOptions.pecaId;
      cId = pecaIdOrOptions.clienteId;
      dExp = pecaIdOrOptions.dataLimite || pecaIdOrOptions.dataExpiracao;
      obs = pecaIdOrOptions.observacoes || pecaIdOrOptions.observacao;
      if (pecaIdOrOptions.canalOrigem) canal = pecaIdOrOptions.canalOrigem;
    } else {
      pId = pecaIdOrOptions;
      cId = clienteIdParam || '';
      dExp = dataExpiracaoParam;
      obs = observacaoParam;
    }

    const piece = pieces.find((p) => p.id === pId);
    if (!piece) return { success: false, message: 'Peça não encontrada.' };
    if (piece.status !== 'Disponível') {
      return { success: false, message: `Peça não está disponível para reserva (Status: ${piece.status}).` };
    }

    const customer = customers.find((c) => c.id === cId);
    if (!customer) return { success: false, message: 'Cliente não encontrado.' };

    const now = getCurrentDateTimeBR();
    const user = currentUser ? currentUser.nome : 'Administrador';

    const newReservation: Reservation = {
      id: 'res_' + Date.now(),
      pecaId: piece.id,
      pecaCodigo: piece.codigoInterno,
      pecaNome: piece.nome + (piece.tamanho ? ` - ${piece.tamanho}` : ''),
      pecaFoto: piece.fotoPrincipal,
      pecaPreco: piece.precoVenda,
      clienteId: customer.id,
      clienteNome: customer.nomeCompleto,
      clienteWhatsapp: customer.whatsapp || customer.telefone,
      canalOrigem: canal,
      dataHoraReserva: now,
      dataExpiracao: dExp,
      dataLimite: dExp,
      observacao: obs,
      observacoes: obs,
      usuarioResponsavel: user,
      status: 'Ativa',
    };

    setReservations((prev) => [newReservation, ...prev]);

    // Atualizar peça para Reservada
    updatePiece(piece.id, {
      status: 'Reservada',
    });

    addAuditLog(
      'Reserva de peça',
      `${piece.codigoInterno} (${piece.nome})`,
      'Disponível',
      `Reservada para ${customer.nomeCompleto}`,
      `Expira em: ${dExp || 'Sem data definida'}`
    );

    return { success: true, message: `Peça ${piece.codigoInterno} reservada com sucesso para ${customer.nomeCompleto}.` };
  };

  const cancelReservation = (reservationId: string, motivo: string) => {
    const res = reservations.find((r) => r.id === reservationId);
    if (!res) return;

    setReservations((prev) =>
      prev.map((r) => (r.id === reservationId ? { ...r, status: 'Cancelada' as const } : r))
    );

    // Retorna peça para Disponível
    updatePiece(res.pecaId, {
      status: 'Disponível',
    });

    addAuditLog(
      'Liberação de reserva',
      `${res.pecaCodigo} (${res.pecaNome})`,
      'Reservada',
      'Disponível',
      `Reserva cancelada: ${motivo}`
    );
  };

  const convertReservationToSale = (reservationId: string): Piece | null => {
    const res = reservations.find((r) => r.id === reservationId);
    if (!res) return null;
    const piece = pieces.find((p) => p.id === res.pecaId);
    return piece || null;
  };

  // Liberar reservas expiradas automaticamente ao carregar
  useEffect(() => {
    reservations.forEach((res) => {
      if (res.status === 'Ativa' && res.dataExpiracao && isDateOverdue(res.dataExpiracao)) {
        setReservations((prev) =>
          prev.map((r) => (r.id === res.id ? { ...r, status: 'Expirada' as const } : r))
        );
        updatePiece(res.pecaId, { status: 'Disponível' });
        addAuditLog(
          'Liberação de reserva',
          `${res.pecaCodigo} (${res.pecaNome})`,
          'Reservada',
          'Disponível',
          `Reserva expirou automaticamente em ${res.dataExpiracao}.`
        );
      }
    });
  }, []);

  // Configurações & Backup
  const updateStoreSettings = (newSettings: Partial<StoreSettings>) => {
    setStoreSettings((prev) => {
      const updated = { ...prev, ...newSettings };
      addAuditLog('Configuração alterada', 'Dados e preferências da loja atualizados.');
      return updated;
    });
  };

  const resetToDemoData = () => {
    setUsers(INITIAL_USERS);
    setPieces(INITIAL_PIECES);
    setCategories(INITIAL_CATEGORIES);
    setCustomers(INITIAL_CUSTOMERS);
    setSales(INITIAL_SALES);
    setReservations(INITIAL_RESERVATIONS);
    setAuditLogs(INITIAL_AUDIT_LOGS);
    setStoreSettings(INITIAL_STORE_SETTINGS);

    localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
    setCurrentUser(null);

    addAuditLog('Configuração alterada', 'Banco de dados restaurado para os dados originais de demonstração.');
  };

  const resetToInitialData = () => {
    resetToDemoData();
  };

  const exportBackupJSON = (): string => {
    const backup = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      storeSettings,
      users,
      pieces,
      categories,
      customers,
      sales,
      reservations,
      auditLogs,
    };
    return JSON.stringify(backup, null, 2);
  };

  const importBackupJSON = (jsonStr: string): { success: boolean; message: string } => {
    try {
      const data = JSON.parse(jsonStr);
      if (!data.pieces || !data.sales || !data.customers) {
        return { success: false, message: 'Arquivo de backup inválido ou incompatível.' };
      }
      if (data.users) setUsers(data.users);
      if (data.pieces) setPieces(data.pieces);
      if (data.categories) setCategories(data.categories);
      if (data.customers) setCustomers(data.customers);
      if (data.sales) setSales(data.sales);
      if (data.reservations) setReservations(data.reservations);
      if (data.auditLogs) setAuditLogs(data.auditLogs);
      if (data.storeSettings) setStoreSettings(data.storeSettings);

      addAuditLog('Configuração alterada', 'Backup completo restaurado a partir de arquivo JSON.');
      return { success: true, message: 'Backup importado com sucesso!' };
    } catch {
      return { success: false, message: 'Erro ao processar arquivo JSON. Verifique o formato do arquivo.' };
    }
  };

  const exportSystemBackup = () => {
    const json = exportBackupJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `backup_flor_de_margarida_${getCurrentDateBR().replace(/\//g, '-')}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const importSystemBackup = (jsonStr: string) => {
    return importBackupJSON(jsonStr);
  };

  // Diagnóstico e Auditoria de Consistência do Banco
  const runConsistencyCheck = async () => {
    try {
      const res = await fetch('/api/database/consistency-check', { method: 'POST' });
      const data = await res.json();
      if (data && data.success) {
        if (data.summary?.totalPieces) {
          setServerPiecesCount(data.summary.totalPieces);
        }
        return data;
      }
      return {
        success: false,
        healthy: false,
        summary: {},
        issues: [data?.message || 'Falha ao consultar diagnóstico.'],
        repaired: [],
        message: 'Erro ao verificar consistência.',
      };
    } catch (err: any) {
      return {
        success: false,
        healthy: false,
        summary: {},
        issues: [err?.message || 'Falha de conexão com o servidor.'],
        repaired: [],
        message: 'Falha ao conectar com o servidor.',
      };
    }
  };

  // Carga do Catálogo Completo (76 Joias)
  const seedFullCatalog = async () => {
    try {
      const res = await fetch('/api/database/seed-full-catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          modifiedBy: currentUser ? currentUser.nome : 'Administrador',
        }),
      });
      const data = await res.json();
      if (data && data.success && data.database) {
        if (Array.isArray(data.database.pieces)) {
          const cleanPieces = data.database.pieces.filter(
            (p: any) => p && p.id && !p.id.startsWith('seed_fmp_') && !p.id.startsWith('fmp_cat_')
          );
          setPieces(cleanPieces);
          safeSetItem(STORAGE_KEYS.PIECES, JSON.stringify(cleanPieces));
          setServerPiecesCount(cleanPieces.length);
        }
        return {
          success: true,
          message: data.message || 'Catálogo atualizado com sucesso!',
          count: piecesRef.current.length,
        };
      }
      return { success: false, message: data?.message || 'Erro ao carregar catálogo.' };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Falha na requisição ao servidor.' };
    }
  };

  // Carga de Contatos
  const seedContacts = async () => {
    try {
      const res = await fetch('/api/database/seed-contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          modifiedBy: currentUser ? currentUser.nome : 'Administrador',
        }),
      });
      const data = await res.json();
      if (data && data.success && data.database) {
        if (Array.isArray(data.database.customers)) {
          const cleanCust = data.database.customers.filter(
            (c: any) => c && c.id && (!c.id.startsWith('cli_') || c.id.length > 8)
          );
          setCustomers(cleanCust);
          safeSetItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(cleanCust));
        }
        return {
          success: true,
          message: data.message || 'Contatos atualizados com sucesso!',
          count: customersRef.current.length,
        };
      }
      return { success: false, message: data?.message || 'Erro ao carregar contatos.' };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Falha na requisição ao servidor.' };
    }
  };

  return (
    <AppContext.Provider
      value={{
        currentUser,
        users,
        login,
        logout,
        recoverPassword,
        toggleUserActive,
        resetUserPassword,
        addUser,
        updateUserStatus,
        updateUserPassword,

        pieces,
        categories,
        addCategory,
        removeCategory,
        addPiece,
        addBatchPieces,
        updatePiece,
        deleteOrInactivatePiece,
        deletePiece,

        customers,
        addCustomer,
        updateCustomer,

        sales,
        createSale,
        cancelSale,
        returnPieces,
        returnPieceFromSale,

        payInstallment,
        cancelInstallment,
        updateInstallment,

        reservations,
        createReservation,
        cancelReservation,
        convertReservationToSale,

        auditLogs,
        addAuditLog,

        storeSettings,
        updateStoreSettings,
        resetToDemoData,
        resetToInitialData,
        exportBackupJSON,
        exportSystemBackup,
        importBackupJSON,
        importSystemBackup,

        // Sincronização em Nuvem e Atualização do App
        syncStatus,
        lastSyncTime,
        serverPiecesCount,
        syncWithServer,
        forceCloudUpload,
        recoverLostPieces,

        // Auditoria de Consistência e Cargas
        runConsistencyCheck,
        seedFullCatalog,
        seedContacts,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp deve ser utilizado dentro de um AppProvider');
  }
  return context;
};
