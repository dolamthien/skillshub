import { doc, writeBatch, serverTimestamp, deleteDoc, deleteField, collection, updateDoc, addDoc, getDocs, query, orderBy, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/error-handler';
import { Question } from '../types';

export const QuestionService = {
  async fetchQuestions(clientId: string | null): Promise<Question[]> {
    try {
      let q = query(collection(db, 'questions'), orderBy('createdAt', 'desc'));
      if (clientId) {
        q = query(collection(db, 'questions'), where('clientId', '==', clientId), orderBy('createdAt', 'desc'));
      }
      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Question));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'questions');
      return [];
    }
  },

  async saveQuestion(id: string | null, data: Partial<Question>): Promise<string> {
    try {
      if (id) {
        await updateDoc(doc(db, 'questions', id), { ...data, updatedAt: serverTimestamp() });
        return id;
      } else {
        const payload = { ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
        const docRef = await addDoc(collection(db, 'questions'), payload);
        return docRef.id;
      }
    } catch (err) {
      handleFirestoreError(err, id ? OperationType.UPDATE : OperationType.CREATE, 'questions');
      throw err;
    }
  },

  async bulkUpdate(
    questionIds: string[],
    updates: {
      clientId?: string;
      categoryId?: string;
      levelId?: string;
      status?: string;
      tags?: string[];
    }
  ): Promise<void> {
    try {
      const batch = writeBatch(db);
      questionIds.forEach(id => {
        const ref = doc(db, 'questions', id);
        const data: any = {};
        if (updates.clientId !== undefined) {
          data.clientId = updates.clientId === 'SYSTEM' ? deleteField() : updates.clientId;
        }
        if (updates.categoryId) data.categoryId = updates.categoryId;
        if (updates.levelId) data.levelId = updates.levelId;
        if (updates.status) data.status = updates.status;
        if (updates.tags) data.tags = updates.tags;
        
        batch.update(ref, { ...data, updatedAt: serverTimestamp() });
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'questions');
    }
  },

  async bulkDelete(questionIds: string[]): Promise<void> {
    try {
      const batch = writeBatch(db);
      questionIds.forEach(id => {
        const ref = doc(db, 'questions', id);
        batch.delete(ref);
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'questions');
    }
  },

  async delete(questionId: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'questions', questionId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `questions/${questionId}`);
    }
  },

  async bulkSaveQuestions(questions: Partial<Question>[], clientId: string | null): Promise<void> {
    try {
      const batches = [];
      for (let i = 0; i < questions.length; i += 500) {
        batches.push(questions.slice(i, i + 500));
      }
      
      for (const b of batches) {
        const batch = writeBatch(db);
        b.forEach(qData => {
          const newRef = doc(collection(db, 'questions'));
          const payload: any = { ...qData, createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
          if (clientId) payload.clientId = clientId;
          batch.set(newRef, payload);
        });
        await batch.commit();
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'questions');
      throw err;
    }
  }
};
