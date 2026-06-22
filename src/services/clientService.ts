import { collection, getDocs, query, orderBy, doc, setDoc, updateDoc, deleteDoc, serverTimestamp, writeBatch, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/error-handler';
import { Client } from '../types';

export const ClientService = {
  async fetchClientNames(): Promise<Record<string, string>> {
    try {
      const snap = await getDocs(collection(db, 'clients'));
      const mapping: Record<string, string> = {};
      snap.docs.forEach(doc => {
        mapping[doc.id] = (doc.data() as any).name || 'Unknown Client';
      });
      return mapping;
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'clients');
      return {};
    }
  },

  async fetchClients(): Promise<Client[]> {
    try {
      const q = query(collection(db, 'clients'), orderBy('createdAt', 'desc'));
      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Client));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'clients');
      return [];
    }
  },

  async saveClient(id: string | null, data: Partial<Client>): Promise<string> {
    try {
      if (id) {
        await updateDoc(doc(db, 'clients', id), { ...data, updatedAt: serverTimestamp() });
        return id;
      } else {
        const payload = { ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
        // Determine proper doc ID format from original code
        const newRef = doc(collection(db, 'clients'));
        await setDoc(newRef, payload);
        return newRef.id;
      }
    } catch (err) {
      handleFirestoreError(err, id ? OperationType.UPDATE : OperationType.CREATE, 'clients');
      throw err;
    }
  },

  async deleteClient(id: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'clients', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `clients/${id}`);
    }
  },

  async bulkUpdateStatus(ids: string[], status: 'active' | 'inactive'): Promise<void> {
    try {
      const batch = writeBatch(db);
      for (const id of ids) {
        batch.update(doc(db, 'clients', id), {
          status,
          updatedAt: serverTimestamp()
        });
      }
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'clients');
    }
  },

  async bulkDeleteClients(ids: string[]): Promise<void> {
    try {
      const batch = writeBatch(db);
      for (const id of ids) {
        batch.delete(doc(db, 'clients', id));
      }
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'clients');
    }
  }
};

