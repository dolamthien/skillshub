import { useEffect, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { collection, query, orderBy, onSnapshot, limit, Timestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Bell } from 'lucide-react';
import toast from 'react-hot-toast';

export function PushNotificationListener() {
  const { user, activeClientId } = useAuth();
  
  // Lưu thời điểm render đầu tiên để bỏ qua các notification cũ.
  const mountTime = useRef(Timestamp.now());

  useEffect(() => {
    if (!user) return;
    
    // Nếu chưa cấp quyền thì xin quyền ngầm hoặc bỏ qua (đã xin lúc login hay click).
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }

    const q = query(
      collection(db, 'system_notifications'),
      orderBy('createdAt', 'desc'),
      limit(5)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      snapshot.docChanges().forEach((change) => {
        if (change.type === 'added') {
          const notification = change.doc.data();
          const createdAt = notification.createdAt as Timestamp;
          
          if (!createdAt) return;
          
          // Chỉ show các notify TẠO SAU khi start listener
          if (createdAt.toMillis() > mountTime.current.toMillis()) {
            
            // Check target audience
            if (notification.clientId && notification.clientId !== activeClientId) {
               return; // Bỏ qua nếu bị lock clientId
            }
            if (notification.createdBy === user.email) {
               // Optional: Bỏ qua nếu tự gửi mình
            }
            
            // 1. Show in-app Toast
            toast.custom((t) => (
              <div
                className={`${
                  t.visible ? 'animate-enter' : 'animate-leave'
                } max-w-md w-full bg-white shadow-lg rounded-2xl pointer-events-auto flex ring-1 ring-black/5 overflow-hidden border border-blue-500/10`}
              >
                <div className="flex-1 w-0 p-4">
                  <div className="flex items-start">
                    <div className="flex-shrink-0 pt-0.5">
                      <div className="w-10 h-10 bg-gradient-to-br from-blue-500/20 to-indigo-500/20 rounded-full flex items-center justify-center ring-1 ring-blue-500/30">
                        <Bell className="w-5 h-5 text-blue-600 animate-pulse" />
                      </div>
                    </div>
                    <div className="ml-3 flex-1">
                      <p className="text-sm font-bold text-slate-900">
                        {notification.title}
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        {notification.body}
                      </p>
                    </div>
                  </div>
                </div>
                <div className="flex border-l border-slate-200">
                  <button
                    onClick={() => toast.dismiss(t.id)}
                    className="w-full border border-transparent rounded-none rounded-r-2xl p-4 flex items-center justify-center text-sm font-medium text-slate-600 hover:bg-slate-50 focus:outline-none transition-colors"
                  >
                    Đóng
                  </button>
                </div>
              </div>
            ), { duration: 10000 });

            // 2. Tùy chọn Native System Window Notification
            if ('Notification' in window && Notification.permission === 'granted') {
              try {
                // If service worker active, use showNotification for Native feel on Android
                navigator.serviceWorker.ready.then((registration) => {
                   registration.showNotification(notification.title, {
                     body: notification.body,
                     icon: '/icon-192.png',
                     vibrate: [200, 100, 200, 100, 200, 100, 200],
                     badge: '/icon-192.png',
                     tag: change.doc.id,
                   } as any);
                }).catch(() => {
                   // Fallback Web Notification API (Desktop)
                   new Notification(notification.title, {
                     body: notification.body,
                     icon: '/icon-192.png'
                   });
                });
              } catch (e) {
                 console.log("Native notification failed:", e);
              }
            }
          }
        }
      });
    });

    return () => unsubscribe();
  }, [user, activeClientId]);

  return null;
}
