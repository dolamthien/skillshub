import { collection, query, orderBy, limit, getDocs, startAfter, QueryDocumentSnapshot, DocumentData, getCountFromServer, writeBatch } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/error-handler';

export const ActivityService = {
  async fetchActivityCount(): Promise<number> {
    try {
      const q = collection(db, 'login_activities');
      const snapshot = await getCountFromServer(q);
      return snapshot.data().count;
    } catch (err) {
      console.error(err);
      return 0;
    }
  },

  async fetchActivities(pageSize: number, lastDoc: QueryDocumentSnapshot<DocumentData> | null) {
    try {
      let q = query(
        collection(db, 'login_activities'),
        orderBy('timestamp', 'desc'),
        limit(pageSize)
      );

      if (lastDoc) {
        q = query(q, startAfter(lastDoc));
      }

      const snapshot = await getDocs(q);
      return snapshot;
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'login_activities');
      throw err;
    }
  },

  async clearAllActivities(): Promise<void> {
    try {
      const q = query(collection(db, 'login_activities'), limit(500));
      let snapshot = await getDocs(q);
      
      while (snapshot.size > 0) {
        const batch = writeBatch(db);
        snapshot.docs.forEach(doc => batch.delete(doc.ref));
        await batch.commit();
        snapshot = await getDocs(q);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'login_activities');
      throw err;
    }
  }
};
