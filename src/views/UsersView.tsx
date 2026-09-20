import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { User } from '../types';
import { Modal } from '../components/common/Modal';
import {
  UserCheck,
  Plus,
  Key,
  Shield,
  Clock,
  CheckCircle,
  XCircle,
  Mail,
  User as UserIcon,
} from 'lucide-react';

export const UsersView: React.FC = () => {
  const { users, currentUser, addUser, updateUserStatus, updateUserPassword } = useApp();

  const [isAddUserOpen, setIsAddUserOpen] = useState(false);
  const [editingPasswordUser, setEditingPasswordUser] = useState<User | null>(null);

  // Formulário Novo Usuário
  const [novoNome, setNovoNome] = useState('');
  const [novoEmail, setNovoEmail] = useState('');
  const [novoUsuario, setNovoUsuario] = useState('');
  const [novaSenha, setNovaSenha] = useState('');
  const [novoCargo, setNovoCargo] = useState('Administrador');

  // Troca de Senha
  const [novaSenhaInput, setNovaSenhaInput] = useState('');

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoNome || !novoEmail || !novaSenha) return;

    addUser({
      nome: novoNome.trim(),
      email: novoEmail.trim(),
      usuario: novoUsuario.trim() || novoEmail.split('@')[0],
      senha: novaSenha,
      cargo: novoCargo,
      ativo: true,
    });

    setIsAddUserOpen(false);
    setNovoNome('');
    setNovoEmail('');
    setNovoUsuario('');
    setNovaSenha('');
  };

  const handleUpdatePassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPasswordUser || !novaSenhaInput) return;

    updateUserPassword(editingPasswordUser.id, novaSenhaInput);
    setEditingPasswordUser(null);
    setNovaSenhaInput('');
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* Topo */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-stone-200">
        <div>
          <h1
            className="text-xl sm:text-2xl font-serif font-bold text-stone-900 tracking-tight"
            style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
          >
            Administradores & Controle de Acesso
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
            Gerencie os administradores da loja, altere senhas e visualize o registro de último acesso.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsAddUserOpen(true)}
          className="px-4 py-2.5 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-xs flex items-center gap-2 self-start sm:self-auto cursor-pointer transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>+ Novo Administrador</span>
        </button>
      </div>

      {/* Grid de Usuários */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {users.map((u) => {
          const isCurrent = currentUser?.id === u.id;

          return (
            <div
              key={u.id}
              className={`p-5 rounded-2xl border bg-white shadow-xs flex flex-col justify-between space-y-4 ${
                isCurrent ? 'border-stone-400 ring-1 ring-stone-400' : 'border-stone-200'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-stone-900 text-white flex items-center justify-center font-bold text-base shadow-xs">
                      {u.nome.charAt(0)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm sm:text-base font-bold text-stone-900">{u.nome}</h3>
                        {isCurrent && (
                          <span className="text-[10px] bg-stone-100 text-stone-700 px-2 py-0.5 rounded-full font-bold border border-stone-200">
                            Você
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-stone-500 flex items-center gap-1.5 mt-0.5">
                        <Mail className="w-3.5 h-3.5" />
                        <span>{u.email}</span>
                      </div>
                    </div>
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold flex items-center gap-1 ${
                      u.ativo
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-rose-50 text-rose-700 border border-rose-200'
                    }`}
                  >
                    {u.ativo ? <CheckCircle className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                    <span>{u.ativo ? 'Ativo' : 'Inativo'}</span>
                  </span>
                </div>

                <div className="p-3 bg-stone-50 rounded-xl space-y-1.5 text-xs text-stone-600">
                  <div className="flex items-center justify-between">
                    <span className="text-stone-400">Cargo / Função:</span>
                    <strong className="text-stone-800">{u.cargo}</strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-stone-400">Usuário de Login:</span>
                    <span className="font-mono text-stone-700">{u.usuario}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-stone-400">Último Acesso:</span>
                    <span className="text-stone-700">{u.ultimoAcesso || 'Primeiro acesso'}</span>
                  </div>
                </div>
              </div>

              {/* Ações */}
              <div className="pt-3 border-t border-stone-100 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingPasswordUser(u);
                    setNovaSenhaInput('');
                  }}
                  className="px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Key className="w-3.5 h-3.5 text-stone-600" />
                  <span>Alterar Senha</span>
                </button>

                {!isCurrent && (
                  <button
                    type="button"
                    onClick={() => updateUserStatus(u.id, !u.ativo)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      u.ativo
                        ? 'text-rose-700 hover:bg-rose-50 border border-rose-200'
                        : 'text-emerald-700 hover:bg-emerald-50 border border-emerald-200'
                    }`}
                  >
                    {u.ativo ? 'Desativar Usuário' : 'Ativar Usuário'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* MODAL: NOVO USUÁRIO ADMINISTRADOR */}
      <Modal
        isOpen={isAddUserOpen}
        onClose={() => setIsAddUserOpen(false)}
        title="Cadastrar Novo Administrador"
        subtitle="O usuário terá acesso completo às operações da loja."
        maxWidth="md"
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Nome Completo *</label>
            <input
              type="text"
              value={novoNome}
              onChange={(e) => setNovoNome(e.target.value)}
              required
              placeholder="Ex: Mariana Castro"
              className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">E-mail *</label>
            <input
              type="email"
              value={novoEmail}
              onChange={(e) => setNovoEmail(e.target.value)}
              required
              placeholder="mariana@flordemargarida.com.br"
              className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Usuário</label>
              <input
                type="text"
                value={novoUsuario}
                onChange={(e) => setNovoUsuario(e.target.value)}
                placeholder="mariana.castro"
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Cargo</label>
              <input
                type="text"
                value={novoCargo}
                onChange={(e) => setNovoCargo(e.target.value)}
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Senha de Acesso *</label>
            <input
              type="password"
              value={novaSenha}
              onChange={(e) => setNovaSenha(e.target.value)}
              required
              placeholder="••••••••"
              className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-100">
            <button
              type="button"
              onClick={() => setIsAddUserOpen(false)}
              className="px-4 py-2 text-xs font-medium text-stone-600 hover:bg-stone-100 rounded-xl"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-xs"
            >
              Criar Administrador
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: ALTERAR SENHA */}
      <Modal
        isOpen={!!editingPasswordUser}
        onClose={() => setEditingPasswordUser(null)}
        title={`Alterar Senha: ${editingPasswordUser?.nome}`}
        subtitle="A nova senha entrará em vigor imediatamente."
        maxWidth="sm"
      >
        <form onSubmit={handleUpdatePassword} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Nova Senha *</label>
            <input
              type="password"
              value={novaSenhaInput}
              onChange={(e) => setNovaSenhaInput(e.target.value)}
              required
              placeholder="Digite a nova senha"
              className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-100">
            <button
              type="button"
              onClick={() => setEditingPasswordUser(null)}
              className="px-4 py-2 text-xs font-medium text-stone-600 hover:bg-stone-100 rounded-xl"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-xs"
            >
              Salvar Nova Senha
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
