import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Logo } from '../components/Logo';
import { Lock, Mail, Eye, EyeOff, AlertCircle, CheckCircle, ShieldCheck } from 'lucide-react';
import { Modal } from '../components/common/Modal';

export const LoginView: React.FC = () => {
  const { login, recoverPassword } = useApp();

  const [emailOrUser, setEmailOrUser] = useState('');
  const [senha, setSenha] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [loading, setLoading] = useState(false);

  // Modal de Recuperação de Senha
  const [isRecoverOpen, setIsRecoverOpen] = useState(false);
  const [recoverEmail, setRecoverEmail] = useState('');
  const [recoverResult, setRecoverResult] = useState<{ success?: boolean; message?: string } | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!emailOrUser.trim() || !senha) {
      setErrorMessage('Por favor, informe seu e-mail/usuário e a senha.');
      return;
    }

    setLoading(true);
    setTimeout(() => {
      const result = login(emailOrUser, senha);
      if (!result.success) {
        setErrorMessage(result.message || 'Credenciais inválidas.');
      }
      setLoading(false);
    }, 250);
  };

  const handleRecoverSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recoverEmail.trim()) return;

    const res = recoverPassword(recoverEmail);
    setRecoverResult(res);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-stone-50 via-stone-100 to-stone-200/70 flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md">
        {/* Card Principal */}
        <div className="bg-white rounded-3xl shadow-xl shadow-stone-200/60 border border-stone-200/80 p-8 sm:p-10 relative overflow-hidden">
          {/* Decoração superior de prata sutil */}
          <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-stone-300 via-stone-500 to-stone-300" />

          {/* Logo Centralizada e Apresentação da Marca */}
          <div className="flex flex-col items-center text-center mb-8">
            <Logo size="xl" showText={false} className="mb-3" />
            <h1
              className="text-2xl sm:text-3xl font-serif text-stone-900 tracking-tight"
              style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
            >
              Flor de Margarida
            </h1>
            <p className="text-xs tracking-[0.3em] font-semibold text-stone-500 uppercase mt-0.5">
              Pratas • Sistema de Gestão
            </p>
            <div className="h-px w-16 bg-stone-200 my-3" />
            <p className="text-xs text-stone-500">
              Acesso exclusivo para administradores
            </p>
          </div>

          {/* Mensagem de Erro */}
          {errorMessage && (
            <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200/80 flex items-start gap-2.5 text-rose-700 text-xs sm:text-sm animate-in fade-in duration-150">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Formulário de Login */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                E-mail ou Usuário
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  value={emailOrUser}
                  onChange={(e) => setEmailOrUser(e.target.value)}
                  placeholder="seu.email@exemplo.com"
                  autoComplete="username"
                  required
                  className="w-full text-sm pl-10 pr-4 py-2.5 rounded-xl border border-stone-300 bg-stone-50/50 text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-900 focus:bg-white focus:border-transparent transition-all"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-stone-700">
                  Senha
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setRecoverResult(null);
                    setRecoverEmail('');
                    setIsRecoverOpen(true);
                  }}
                  className="text-xs font-medium text-stone-500 hover:text-stone-900 underline transition-colors"
                >
                  Esqueceu a senha?
                </button>
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  required
                  className="w-full text-sm pl-10 pr-10 py-2.5 rounded-xl border border-stone-300 bg-stone-50/50 text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-900 focus:bg-white focus:border-transparent transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-stone-400 hover:text-stone-700"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3 px-4 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-sm font-semibold shadow-md shadow-stone-900/10 hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70"
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Acessar Painel</span>
                </>
              )}
            </button>
          </form>

          {/* Card Informativo com Credenciais de Demonstração / Acesso Rápido */}
          <div className="mt-6 p-3.5 bg-stone-50 rounded-2xl border border-stone-200/90 text-left">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-stone-700">Contas de Acesso Cadastradas:</span>
              <span className="text-[11px] font-mono text-stone-500 bg-stone-200/70 px-1.5 py-0.5 rounded">
                Senha: pratas123
              </span>
            </div>
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => {
                  setEmailOrUser('admin@flordemargarida.com.br');
                  setSenha('pratas123');
                }}
                className="w-full text-left p-2 rounded-xl bg-white hover:bg-stone-100/80 border border-stone-200 transition-colors flex items-center justify-between text-xs cursor-pointer"
              >
                <div>
                  <span className="font-semibold text-stone-800 block">Camila Margarida (Admin)</span>
                  <span className="text-[11px] text-stone-500">admin@flordemargarida.com.br</span>
                </div>
                <span className="text-[10px] text-stone-600 font-semibold bg-stone-100 px-2 py-1 rounded-lg">
                  Preencher
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setEmailOrUser('gerencia@flordemargarida.com.br');
                  setSenha('pratas123');
                }}
                className="w-full text-left p-2 rounded-xl bg-white hover:bg-stone-100/80 border border-stone-200 transition-colors flex items-center justify-between text-xs cursor-pointer"
              >
                <div>
                  <span className="font-semibold text-stone-800 block">Fernanda Rocha (Gerência)</span>
                  <span className="text-[11px] text-stone-500">gerencia@flordemargarida.com.br</span>
                </div>
                <span className="text-[10px] text-stone-600 font-semibold bg-stone-100 px-2 py-1 rounded-lg">
                  Preencher
                </span>
              </button>
            </div>
          </div>

          {/* Rodapé do Card */}
          <div className="mt-6 pt-4 border-t border-stone-100 text-center">
            <p className="text-[11px] text-stone-400 flex items-center justify-center gap-1.5">
              <span>Controle de Estoque & Vendas</span>
              <span>•</span>
              <span>Joias em Prata 925/950</span>
            </p>
          </div>
        </div>
      </div>

      {/* Modal de Recuperação de Senha */}
      <Modal
        isOpen={isRecoverOpen}
        onClose={() => setIsRecoverOpen(false)}
        title="Recuperação de Senha"
        subtitle="Redefina seu acesso de administrador com segurança"
        maxWidth="md"
      >
        {recoverResult ? (
          <div className="space-y-4 text-center py-2">
            <div
              className={`w-12 h-12 rounded-full mx-auto flex items-center justify-center ${
                recoverResult.success
                  ? 'bg-emerald-100 text-emerald-600'
                  : 'bg-rose-100 text-rose-600'
              }`}
            >
              {recoverResult.success ? (
                <CheckCircle className="w-6 h-6" />
              ) : (
                <AlertCircle className="w-6 h-6" />
              )}
            </div>
            <p className="text-sm text-stone-700">{recoverResult.message}</p>
            <button
              type="button"
              onClick={() => setIsRecoverOpen(false)}
              className="w-full py-2.5 bg-stone-900 text-white text-sm font-medium rounded-xl hover:bg-stone-800 transition-colors"
            >
              Voltar para o Login
            </button>
          </div>
        ) : (
          <form onSubmit={handleRecoverSubmit} className="space-y-4">
            <p className="text-xs text-stone-600 leading-relaxed">
              Digite o e-mail cadastrado de administrador para receber as instruções de recuperação de acesso.
            </p>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                E-mail cadastrado
              </label>
              <input
                type="email"
                value={recoverEmail}
                onChange={(e) => setRecoverEmail(e.target.value)}
                placeholder="admin@flordemargarida.com.br"
                required
                className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-stone-300 text-stone-900 focus:outline-none focus:ring-2 focus:ring-stone-900"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsRecoverOpen(false)}
                className="px-4 py-2 text-xs font-medium text-stone-600 hover:bg-stone-100 rounded-xl"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold bg-stone-900 hover:bg-stone-800 text-white rounded-xl shadow-xs"
              >
                Recuperar Acesso
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
