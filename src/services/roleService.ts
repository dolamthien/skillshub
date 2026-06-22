import { collection, query, orderBy, getDocs, doc, setDoc, updateDoc, deleteDoc, serverTimestamp, writeBatch, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/error-handler';
import { Role } from '../types';

export const RoleService = {
  async fetchRolesByClient(clientId: string): Promise<Role[]> {
    try {
      const q = query(
        collection(db, 'roles'),
        where('clientId', '==', clientId)
      );
      const snapshot = await getDocs(q);
      const roles = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Role));
      roles.sort((a, b) => a.name.localeCompare(b.name));
      return roles;
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'roles');
      return [];
    }
  },

  async fetchRoles(type: string, activeClientId: string | null): Promise<Role[]> {
    try {
      let q = query(collection(db, 'roles'), where('type', '==', type));
      
      if (type === 'client' && activeClientId) {
        q = query(q, where('clientId', '==', activeClientId));
      }
      
      const snapshot = await getDocs(q);
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Role));
      data.sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));
      return data;
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'roles');
      return [];
    }
  },

  async saveRole(id: string | null, data: Partial<Role>): Promise<void> {
    try {
      if (id) {
        await updateDoc(doc(db, 'roles', id), { ...data, updatedAt: serverTimestamp() });
      } else {
        const payload = { ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
        await setDoc(doc(collection(db, 'roles')), payload);
      }
    } catch (err) {
      handleFirestoreError(err, id ? OperationType.UPDATE : OperationType.CREATE, 'roles');
      throw err;
    }
  },

  async deleteRole(id: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'roles', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `roles/${id}`);
    }
  },

  async bulkDeleteRoles(ids: string[]): Promise<void> {
    try {
      const batch = writeBatch(db);
      for (const id of ids) {
        batch.delete(doc(db, 'roles', id));
      }
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'roles');
    }
  },

  async seedDefaultRoles(clientId: string): Promise<void> {
    try {
      const batch = writeBatch(db);
      const defaults = [
        {
          name: 'Teacher / Editor',
          description: 'Can manage questions, definitions, tests, and smart content',
          type: 'client',
          permissions: [
            'questions:read', 'questions:create', 'questions:update', 'questions:delete',
            'categories:manage', 'tags:manage', 'levels:manage', 'skills:manage',
            'tests:read', 'tests:create', 'tests:update', 'tests:delete',
            'smart_content:manage'
          ]
        },
        {
          name: 'Test Reviewer',
          description: 'Can view questions, tests, and reports without editing',
          type: 'client',
          permissions: [
            'questions:read', 'tests:read', 'reports:view'
          ]
        },
        {
          name: 'Test Coordinator',
          description: 'Can manage users, schedule tests, and view reports',
          type: 'client',
          permissions: [
            'tests:read', 'users:read', 'users:manage', 'reports:view'
          ]
        }
      ];

      defaults.forEach(role => {
        const ref = doc(collection(db, 'roles'));
        batch.set(ref, {
          ...role,
          clientId: clientId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          isSystemDefault: false
        });
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'roles');
    }
  },

  async seedDefaultSystemRoles(): Promise<void> {
    try {
      const batch = writeBatch(db);
      const defaults = [
        {
          name: 'Super Admin',
          description: 'Full access to all system and client data',
          type: 'system',
          permissions: [
            'users:read', 'users:manage',
            'clients:read', 'clients:manage',
            'questions:read', 'questions:create', 'questions:update', 'questions:delete',
            'tests:read', 'tests:create', 'tests:update', 'tests:delete',
            'reports:view',
            'smart_content:manage',
            'system:manage'
          ]
        },
        {
          name: 'Support Agent',
          description: 'Can view data and manage users, but cannot change system settings',
          type: 'system',
          permissions: [
            'users:read', 'users:manage',
            'clients:read',
            'questions:read',
            'tests:read',
            'reports:view'
          ]
        }
      ];

      defaults.forEach(role => {
        const ref = doc(collection(db, 'roles'));
        batch.set(ref, {
          ...role,
          clientId: null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          isSystemDefault: false
        });
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'roles');
    }
  }
};

