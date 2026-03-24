import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { User } from '../types';
import { authService } from '../services/api';
import { auth, firebaseConfigError } from '../lib/firebase';

const LOCAL_TEST_MODE = import.meta.env.VITE_LOCAL_TEST_MODE === 'true';

const getLocalTestUser = (): User => ({
  id: 'local-adm',
  name: 'Admin Local',
  role: 'ADM',
  email: 'local@alianca.com',
  atividade: 5,
  batizado: true,
  g12: true,
  universidadeDaVida: 'Sim',
  capacitacaoDestino: 'Concluído',
  sexo: 'M',
});

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, senha: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Verificar autenticacao via Firebase ao carregar o app
  useEffect(() => {
    if (LOCAL_TEST_MODE) {
      setToken('local-test-token');
      setUser(getLocalTestUser());
      setIsLoading(false);
      return;
    }

    if (!auth) {
      console.error(firebaseConfigError || 'Firebase nao configurado.');
      setToken(null);
      setUser(null);
      setIsLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setToken(null);
        setUser(null);
        setIsLoading(false);
        return;
      }

      try {
        const freshToken = await firebaseUser.getIdToken();
        setToken(freshToken);

        const response = await authService.me();
        setUser(response.usuario);
      } catch (error) {
        console.error('Erro ao verificar autenticacao:', error);
        setToken(null);
        setUser(null);
      } finally {
        setIsLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const login = async (email: string, senha: string) => {
    if (LOCAL_TEST_MODE) {
      void email;
      void senha;
      setToken('local-test-token');
      setUser(getLocalTestUser());
      return;
    }

    try {
      const response = await authService.login(email, senha);
      setToken(response.token);
      setUser(response.usuario);
    } catch (error) {
      console.error('Erro ao fazer login:', error);
      throw error instanceof Error
        ? error
        : new Error(firebaseConfigError || 'Erro ao fazer login.');
    }
  };

  const logout = async () => {
    if (LOCAL_TEST_MODE) {
      setToken(null);
      setUser(null);
      return;
    }

    try {
      await authService.logout();
    } catch (error) {
      console.error('Erro ao fazer logout:', error);
    } finally {
      setToken(null);
      setUser(null);
    }
  };

  const refreshUser = async () => {
    if (LOCAL_TEST_MODE) {
      setToken('local-test-token');
      setUser(getLocalTestUser());
      return;
    }

    if (!auth) {
      throw new Error(firebaseConfigError || 'Firebase nao configurado.');
    }

    try {
      const freshToken = await auth.currentUser?.getIdToken();
      setToken(freshToken ?? null);

      const response = await authService.me();
      setUser(response.usuario);
    } catch (error) {
      console.error('Erro ao atualizar usuário:', error);
      throw error;
    }
  };

  return (
    <AuthContext.Provider value={{ user, token, isLoading, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
};

// Hook customizado para usar o contexto de autenticação
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth deve ser usado dentro de um AuthProvider');
  }
  return context;
};
