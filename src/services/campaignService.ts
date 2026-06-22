import { collection, query, orderBy, getDocs, doc, setDoc, updateDoc, deleteDoc, serverTimestamp, writeBatch, where, addDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/error-handler';
import { Campaign } from '../types';

export const CampaignService = {
  async fetchCampaigns(clientId: string | null): Promise<Campaign[]> {
    try {
      let q = query(collection(db, 'campaigns'), orderBy('createdAt', 'desc'));
      if (clientId) {
        q = query(collection(db, 'campaigns'), where('clientId', '==', clientId), orderBy('createdAt', 'desc'));
      }
      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Campaign));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'campaigns');
      return [];
    }
  },

  async saveCampaign(id: string | null, data: Partial<Campaign>, isNew: boolean = false): Promise<string> {
    try {
      if (id) {
        if (isNew) {
           await setDoc(doc(db, 'campaigns', id), { createdAt: serverTimestamp(), ...data, updatedAt: serverTimestamp() });
        } else {
           await updateDoc(doc(db, 'campaigns', id), { ...data, updatedAt: serverTimestamp() });
        }
        return id;
      } else {
        const payload = { createdAt: serverTimestamp(), ...data, updatedAt: serverTimestamp() };
        const newRef = doc(collection(db, 'campaigns'));
        await setDoc(newRef, payload);
        return newRef.id;
      }
    } catch (err) {
      handleFirestoreError(err, (id && !isNew) ? OperationType.UPDATE : OperationType.CREATE, 'campaigns');
      throw err;
    }
  },

  async deleteCampaign(id: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'campaigns', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `campaigns/${id}`);
    }
  },

  async bulkDeleteCampaigns(ids: string[]): Promise<void> {
    try {
      const batch = writeBatch(db);
      for (const id of ids) {
        batch.delete(doc(db, 'campaigns', id));
      }
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'campaigns');
    }
  },

  async bulkUpdateClient(ids: string[], clientId: string | null): Promise<void> {
    try {
      const batch = writeBatch(db);
      for (const id of ids) {
        batch.update(doc(db, 'campaigns', id), { clientId, updatedAt: serverTimestamp() });
      }
      await batch.commit();
    } catch (e) {
      console.error("Error bulk updating campaign client: ", e);
      throw e;
    }
  },

  async bulkUpdateStatus(ids: string[], isActive: boolean): Promise<void> {
    try {
      const batch = writeBatch(db);
      for (const id of ids) {
        batch.update(doc(db, 'campaigns', id), { isActive, updatedAt: serverTimestamp() });
      }
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'campaigns');
    }
  }
};
