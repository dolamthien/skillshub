import { setDoc, deleteDoc, doc, writeBatch, serverTimestamp, getDocs, collection, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/error-handler';
import { UserProfile } from '../types';

export const UserService = {
  async saveUser(uid: string, userData: Partial<UserProfile>, isNew?: boolean): Promise<void> {
    try {
      const payload: any = { ...userData, updatedAt: serverTimestamp() };
      if (isNew) payload.createdAt = serverTimestamp();
      await setDoc(doc(db, 'users', uid), payload, { merge: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
    }
  },

  async deleteUser(uid: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'users', uid));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
    }
  },

  async bulkUpdateRole(uids: string[], newRole: string): Promise<void> {
    try {
      const batch = writeBatch(db);
      for (const id of uids) {
        batch.set(doc(db, 'users', id), { role: newRole }, { merge: true });
      }
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'users');
    }
  },

  async bulkDeleteUsers(uids: string[]): Promise<void> {
    try {
      const batch = writeBatch(db);
      for (const id of uids) {
        batch.delete(doc(db, 'users', id));
      }
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'users');
    }
  }
};
