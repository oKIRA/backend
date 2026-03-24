import { db } from '@infrastructure/firebase/client';

type Role = 'ADM' | 'PASTOR' | 'DISCIPULADOR' | 'DISCIPULO';

export class DashboardRepository {
  async getRedeIds(userId: string, userRole: Role): Promise<string[]> {
    if (userRole === 'ADM') {
      const snap = await db.collection('usuarios').where('ativo', '==', true).select().get();
      return snap.docs.map((d) => d.id);
    }
    if (userRole === 'PASTOR') {
      return this.getRedeRecursiva(userId);
    }
    if (userRole === 'DISCIPULADOR') {
      const snap = await db
        .collection('usuarios')
        .where('supervisorId', '==', userId)
        .where('ativo', '==', true)
        .select()
        .get();
      return [userId, ...snap.docs.map((d) => d.id)];
    }
    return [userId];
  }

  async getUsuarioById(userId: string): Promise<FirebaseFirestore.DocumentSnapshot> {
    return db.collection('usuarios').doc(userId).get();
  }

  async getDiscipulosDiretos(userId: string): Promise<FirebaseFirestore.QuerySnapshot> {
    return db
      .collection('usuarios')
      .where('supervisorId', '==', userId)
      .where('ativo', '==', true)
      .orderBy('nome')
      .get();
  }

  async fetchBatchUsuarios(ids: string[]): Promise<Record<string, any>[]> {
    const result: Record<string, any>[] = [];
    for (let i = 0; i < ids.length; i += 30) {
      const batch = ids.slice(i, i + 30);
      const refs = batch.map((id) => db.collection('usuarios').doc(id));
      const snaps = await db.getAll(...refs);
      snaps.forEach((snap) => {
        if (snap.exists) {
          const d = snap.data()!;
          result.push({
            id: snap.id,
            genero: d.genero,
            dataNascimento: d.dataNascimento?.toDate?.() ?? null,
            batizado: d.batizado,
            universidadeVida: d.universidadeVida,
            capacitacaoDestino1: d.capacitacaoDestino1,
            capacitacaoDestino2: d.capacitacaoDestino2,
            capacitacaoDestino3: d.capacitacaoDestino3,
            supervisorId: d.supervisorId ?? null,
          });
        }
      });
    }
    return result;
  }

  async batchCountDiscipulos(ids: string[]): Promise<Record<string, number>> {
    if (ids.length === 0) return {};
    const counts: Record<string, number> = {};
    ids.forEach((id) => (counts[id] = 0));
    for (let i = 0; i < ids.length; i += 30) {
      const batch = ids.slice(i, i + 30);
      const snap = await db
        .collection('usuarios')
        .where('supervisorId', 'in', batch)
        .where('ativo', '==', true)
        .select('supervisorId')
        .get();
      snap.docs.forEach((doc) => {
        const supId = doc.data().supervisorId as string;
        if (supId && counts[supId] !== undefined) counts[supId]++;
      });
    }
    return counts;
  }

  private async getRedeRecursiva(userId: string): Promise<string[]> {
    const ids: string[] = [userId];
    const queue: string[] = [userId];
    while (queue.length > 0) {
      const current = queue.shift()!;
      const snap = await db
        .collection('usuarios')
        .where('supervisorId', '==', current)
        .where('ativo', '==', true)
        .select()
        .get();
      for (const doc of snap.docs) {
        ids.push(doc.id);
        queue.push(doc.id);
      }
    }
    return ids;
  }
}
