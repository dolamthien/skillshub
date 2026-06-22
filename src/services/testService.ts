import { collection, query, orderBy, getDocs, doc, setDoc, updateDoc, deleteDoc, serverTimestamp, writeBatch, where, getDoc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/error-handler';
import { Test, TestBlueprint } from '../types';

export const TestService = {
  async fetchTests(clientId: string | null): Promise<Test[]> {
    try {
      let q = query(collection(db, 'tests'), orderBy('createdAt', 'desc'));
      if (clientId) {
        q = query(collection(db, 'tests'), where('clientId', '==', clientId), orderBy('createdAt', 'desc'));
      }
      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Test));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'tests');
      return [];
    }
  },

  async saveTest(id: string | null, data: Partial<Test>): Promise<string> {
    try {
      if (id) {
        await updateDoc(doc(db, 'tests', id), { ...data, updatedAt: serverTimestamp() });
        return id;
      } else {
        const payload = { ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
        const newRef = doc(collection(db, 'tests'));
        await setDoc(newRef, payload);
        return newRef.id;
      }
    } catch (err) {
      handleFirestoreError(err, id ? OperationType.UPDATE : OperationType.CREATE, 'tests');
      throw err;
    }
  },

  async deleteTest(id: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'tests', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `tests/${id}`);
    }
  },

  async bulkDeleteTests(ids: string[]): Promise<void> {
    try {
      const batch = writeBatch(db);
      for (const id of ids) {
        batch.delete(doc(db, 'tests', id));
      }
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'tests');
    }
  },

  async bulkUpdateTests(ids: string[], data: { clientId?: string | null; categoryId?: string | null; status?: string }): Promise<void> {
    try {
      const batch = writeBatch(db);
      for (const id of ids) {
        batch.update(doc(db, 'tests', id), {
          ...data,
          updatedAt: serverTimestamp()
        });
      }
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'tests');
      throw err;
    }
  },
  
  async fetchBlueprints(clientId: string | null): Promise<TestBlueprint[]> {
    try {
      let q = query(collection(db, 'testBlueprints'), orderBy('createdAt', 'desc'));
      if (clientId) {
        q = query(collection(db, 'testBlueprints'), where('clientId', '==', clientId), orderBy('createdAt', 'desc'));
      }
      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as TestBlueprint));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'testBlueprints');
      return [];
    }
  },

  async saveBlueprint(id: string | null, data: Partial<TestBlueprint>): Promise<string> {
    try {
      if (id) {
        await updateDoc(doc(db, 'testBlueprints', id), { ...data, updatedAt: serverTimestamp() });
        return id;
      } else {
        const payload = { ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
        const newRef = doc(collection(db, 'testBlueprints'));
        await setDoc(newRef, payload);
        return newRef.id;
      }
    } catch (err) {
      handleFirestoreError(err, id ? OperationType.UPDATE : OperationType.CREATE, 'testBlueprints');
      throw err;
    }
  },

  async deleteBlueprint(id: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'testBlueprints', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `testBlueprints/${id}`);
    }
  },

  async bulkDeleteBlueprints(ids: string[]): Promise<void> {
    try {
      const batch = writeBatch(db);
      for (const id of ids) {
        batch.delete(doc(db, 'testBlueprints', id));
      }
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'testBlueprints');
    }
  },

  subscribeToBlueprints(clientId: string | null, onData: (data: TestBlueprint[]) => void, onError: (err: any) => void): () => void {
    const q: any = collection(db, 'testBlueprints');
    return onSnapshot(q, (snapshot: any) => {
      let data: TestBlueprint[] = [];
      snapshot.forEach((doc: any) => data.push({ id: doc.id, ...doc.data() } as TestBlueprint));
      
      if (clientId) {
        data = data.filter(d => !d.clientId || d.clientId === clientId);
      }
      
      onData(data.sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0)));
    }, onError);
  },

  async cloneBlueprint(blueprint: TestBlueprint): Promise<string> {
    try {
      const newRef = doc(collection(db, 'testBlueprints'));
      const { id: _, ...rest } = blueprint;
      const payload = {
        ...rest,
        name: `${blueprint.name} (Copy)`,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };
      await setDoc(newRef, payload);
      return newRef.id;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'testBlueprints');
      throw err;
    }
  }
};
