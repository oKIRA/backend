import { api } from '../axiosConfig';
import { LoginResponse, AuthMeResponse } from './types';
import { User } from '../../../types';
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { auth, firebaseConfigError } from '../../../lib/firebase';

const resolveSupervisorId = (source: any): string | null => {
  return source?.supervisorId ?? source?.pastorId ?? source?.discipuladorId ?? null;
};

const parseBooleanFlag = (value: unknown): boolean => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value === 1;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    return normalized === 'true' || normalized === '1' || normalized === 'sim' || normalized === 'cursando';
  }
  return false;
};

// Adaptador para converter resposta da API para o tipo User
const adaptUserFromAPI = (apiUser: any): User => {
  if (!apiUser || !apiUser.id) {
    console.error('Dados do usuário inválidos:', apiUser);
    throw new Error('Dados do usuário inválidos');
  }

  // Converter data de nascimento de ISO para YYYY-MM-DD
  let dataNascimento = apiUser.dataNascimento || apiUser.nascimento;
  if (dataNascimento && typeof dataNascimento === 'string') {
    try {
      dataNascimento = dataNascimento.split('T')[0];
    } catch (e) {
      console.error('Erro ao processar data:', e);
    }
  }

  const supervisorId = resolveSupervisorId(apiUser);
  const hasUV =
    parseBooleanFlag(apiUser.universidadeVida) ||
    parseBooleanFlag(apiUser.universidadeDaVida) ||
    parseBooleanFlag(apiUser.universidadeDeVida) ||
    parseBooleanFlag(apiUser.g12);

  return {
    id: apiUser.id,
    name: apiUser.nome || apiUser.name || '',
    role: apiUser.funcao || apiUser.role || 'DISCIPULO',
    email: apiUser.email || '',
    senha: apiUser.senha,
    pastorId: supervisorId,
    discipuladorId: supervisorId,
    contato: apiUser.telefone || apiUser.contato || '',
    ministerio: apiUser.ministerio?.nome || apiUser.ministerio || '',
    atividade: apiUser.nivelAtividade || apiUser.atividade || 3,
    batizado: apiUser.batizado === true || apiUser.batizado === 'true',
    g12: hasUV,
    universidadeDaVida: hasUV ? 'Sim' : 'Não',
    capacitacaoDestino: apiUser.capacitacaoDestino1 ? 'Nível 1' : 
                        apiUser.capacitacaoDestino2 ? 'Nível 2' : 
                        apiUser.capacitacaoDestino3 ? 'Nível 3' : 'Não Iniciou',
    sexo: apiUser.genero || apiUser.sexo || 'M',
    nascimento: dataNascimento,
  };
};

/**
 * Serviço de Autenticação
 */
export const authService = {
  /**
   * Realizar login
   */
  async login(email: string, senha: string): Promise<LoginResponse> {
    if (!auth) {
      throw new Error(firebaseConfigError || 'Firebase nao configurado.');
    }

    await signInWithEmailAndPassword(auth, email, senha);

    const token = await auth.currentUser?.getIdToken();
    if (!token) {
      throw new Error('Nao foi possivel obter o token do Firebase.');
    }

    const profile = await this.me();
    
    return {
      token,
      usuario: profile.usuario
    };
  },

  /**
   * Obter informações do usuário autenticado
   */
  async me(): Promise<AuthMeResponse> {
    try {
      const response = await api.get<any>('/auth/me');
      console.log('Resposta do /auth/me:', response.data);
      
      // A resposta pode vir como {usuario: {...}} ou diretamente {...}
      const userData = response.data.usuario || response.data;
      
      return {
        usuario: adaptUserFromAPI(userData)
      };
    } catch (error) {
      console.error('Erro no authService.me():', error);
      throw error;
    }
  },

  /**
   * Realizar logout
   */
  async logout(): Promise<void> {
    if (!auth) {
      return;
    }

    await signOut(auth);
  },
};
