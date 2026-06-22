import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { onAuthStateChanged, User, signOut as firebaseSignOut } from 'firebase/auth';
import { doc, getDoc, updateDoc, setDoc, arrayUnion, Timestamp, collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { UserProfile, UserRole } from '../types';

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  activeRole: UserRole | null;
  setActiveRole: (role: UserRole) => void;
  activeClientId: string | null;
  setActiveClientId: (id: string | null) => void;
  isFluidLayout: boolean;
  setIsFluidLayout: (fluid: boolean) => void;
  loading: boolean;
  pageTitle: string;
  setPageTitle: (title: string) => void;
}

const AuthContext = createContext<AuthContextType>({ 
  user: null, 
  profile: null, 
  activeRole: null, 
  setActiveRole: () => {}, 
  activeClientId: null,
  setActiveClientId: () => {},
  isFluidLayout: false,
  setIsFluidLayout: () => {},
  loading: true,
  pageTitle: '',
  setPageTitle: () => {},
});

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [activeRole, setActiveRole] = useState<UserRole | null>(null);
  const [activeClientId, setActiveClientId] = useState<string | null>(null);
  const [isFluidLayout, setIsFluidLayout] = useState<boolean>(() => {
    return localStorage.getItem('isFluidLayout') === 'true';
  });
  const [loading, setLoading] = useState(true);
  const [pageTitle, setPageTitle] = useState('');

  useEffect(() => {
    localStorage.setItem('isFluidLayout', String(isFluidLayout));
  }, [isFluidLayout]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (!u) {
        setProfile(null);
        setActiveRole(null);
        setLoading(false);
      }
    });
    return () => unsubscribe();
  }, []);

  const syncInProgress = useRef(false);

  useEffect(() => {
    if (!user || user.isAnonymous || syncInProgress.current) {
      if (user && user.isAnonymous) setLoading(false);
      return;
    }

    const syncProfile = async () => {
      syncInProgress.current = true;
      try {
        const docRef = doc(db, 'users', user.uid);
        const docSnap = await getDoc(docRef);
        
        const isAdminEmail = user.email === 'dolamthien@gmail.com';
        const now = Timestamp.now();
        const loginEntry = {
          timestamp: now,
          userAgent: navigator.userAgent.substring(0, 500)
        };

        // Only update Firestore if not already updated in last 5 minutes (to prevent loops)
        let shouldUpdate = true;
        if (docSnap.exists()) {
          const profileData = docSnap.data() as UserProfile;
          const lastUpdate = profileData.updatedAt || profileData.lastLogin;
          if (lastUpdate && (now.toMillis() - lastUpdate.toMillis() < 5 * 60 * 1000)) {
             shouldUpdate = false;
          }

          if (shouldUpdate) {
            const updates: any = {
              lastLogin: now,
              loginHistory: arrayUnion(loginEntry),
              updatedAt: serverTimestamp()
            };

            if (isAdminEmail && profileData.role !== 'admin') {
              updates.role = 'admin';
            }

            try {
              await updateDoc(docRef, updates);
              
              await addDoc(collection(db, 'login_activities'), {
                userId: user.uid,
                email: user.email,
                timestamp: serverTimestamp(),
                userAgent: navigator.userAgent.substring(0, 500)
              });
            } catch (err) {
              console.error('Failed to log login:', err);
            }
          }
          
          const finalProfile = { ...profileData, ...(shouldUpdate ? { lastLogin: now } : {}) };
          if (!profile) setProfile(finalProfile as UserProfile);
          setActiveRole(prev => prev || finalProfile.role);
        } else {
          // New user creation logic...
          const newProfileBase = {
            uid: user.uid,
            email: user.email!,
            role: (isAdminEmail ? 'admin' : 'user') as UserRole,
            lastLogin: now,
            loginHistory: [loginEntry]
          };
          
          await setDoc(docRef, {
            ...newProfileBase,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          });
          
          await addDoc(collection(db, 'login_activities'), {
            userId: user.uid,
            email: user.email,
            timestamp: serverTimestamp(),
            userAgent: navigator.userAgent.substring(0, 500)
          });

          setProfile(newProfileBase as UserProfile);
          setActiveRole(prev => prev || newProfileBase.role);
        }
      } catch (err) {
        console.error('Sync Profile Error:', err);
      } finally {
        setLoading(false);
        syncInProgress.current = false;
      }
    };

    syncProfile();
  }, [user]);

  return (
    <AuthContext.Provider value={{ user, profile, activeRole, setActiveRole, activeClientId, setActiveClientId, isFluidLayout, setIsFluidLayout, loading, pageTitle, setPageTitle }}>
      {children}
    </AuthContext.Provider>
  );
}

export const signOut = async () => {
    await firebaseSignOut(auth);
};
