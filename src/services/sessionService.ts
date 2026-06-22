import { collection, getDocs, doc, getDoc, query, where, documentId, writeBatch } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/error-handler';
import { TestSession, Question } from '../types';
import { normalizeQuestion } from '../lib/utils';

export const SessionService = {
  async fetchSessionDetails(session: TestSession): Promise<{ questions: Question[], ordered: boolean, testDoc: any }> {
    try {
      const testDoc = await getDoc(doc(db, 'tests', session.testId));
      if (!testDoc.exists()) throw new Error('Test not found');

      const tData = testDoc.data();
      const questionIds = tData.questionIds as string[];
      let orderedQs: Question[] = [];

      if (questionIds.length > 0) {
        // limit 'in' clause batching (max 30 per batch in firestore)
        const batches = [];
        for (let i = 0; i < questionIds.length; i += 30) {
          batches.push(questionIds.slice(i, i + 30));
        }

        const qData: Question[] = [];
        for (const batchIds of batches) {
          const qSnap = await getDocs(query(collection(db, 'questions'), where(documentId(), 'in', batchIds)));
          qData.push(...qSnap.docs.map(d => normalizeQuestion({ id: d.id, ...d.data() })));
        }

        orderedQs = questionIds.map(id => qData.find(q => q.id === id)!).filter(Boolean);

        if ((session as any).questionOrder) {
          orderedQs = ((session as any).questionOrder as string[]).map(id => orderedQs.find(q => q.id === id)!).filter(Boolean);
        }

        if ((session as any).optionShuffles) {
          const shuffles = (session as any).optionShuffles;
          orderedQs.forEach(q => {
             if (shuffles[q.id] && q.options && q.options.length > 0) {
                const indices = shuffles[q.id];
                const oldOptions = [...q.options];
                q.options = indices.map((i: number) => oldOptions[i]);
                if (q.correctAnswer && Array.isArray(q.correctAnswer)) {
                   q.correctAnswer = q.correctAnswer.map(ans => {
                      const ansStr = String(ans);
                      if (ansStr.startsWith('option_')) {
                        const oldIdxStr = ansStr.replace('option_', '');
                        const oldIdx = parseInt(oldIdxStr, 10);
                        const newIdx = indices.indexOf(oldIdx);
                        if (newIdx !== -1) return `option_${newIdx}`;
                      }
                      return ans;
                   }) as any;
                } else if (q.correctAnswer && typeof q.correctAnswer === 'string' && q.correctAnswer.startsWith('option_')) {
                   const oldIdx = parseInt(q.correctAnswer.replace('option_', ''), 10);
                   const newIdx = indices.indexOf(oldIdx);
                   if (newIdx !== -1) {
                     q.correctAnswer = `option_${newIdx}`;
                   }
                }
             }
          });
        }
      }

      return { questions: orderedQs, ordered: true, testDoc: tData };
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `testSessions/${session.id}`);
      throw err;
    }
  },

  async bulkDeleteSessions(ids: string[]): Promise<void> {
    try {
      const batch = writeBatch(db);
      for (const id of ids) {
        batch.delete(doc(db, 'testSessions', id));
      }
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'testSessions');
    }
  }
};
