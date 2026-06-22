import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { collection, query, orderBy, onSnapshot, limit, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { Bell, BellRing, Search, Clock, Send, Users, Activity, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';

interface AppNotification {
  id: string;
  title: string;
  body: string;
  clientId: string | null;
  createdBy: string;
  createdAt: any;
  targetCount?: number;
}

export function NotificationsManager() {
  const { activeClientId, user } = useAuth();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const q = query(
      collection(db, 'system_notifications'),
      orderBy('createdAt', 'desc'),
      limit(50)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as AppNotification[];
      
      // Lọc theo clientId nếu cần
      if (activeClientId) {
        setNotifications(data.filter(n => !n.clientId || n.clientId === activeClientId));
      } else {
        setNotifications(data);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, [activeClientId]);

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      toast.error('Vui lòng nhập tiêu đề và nội dung');
      return;
    }

    setSending(true);
    try {
      await addDoc(collection(db, 'system_notifications'), {
        title: title.trim(),
        body: body.trim(),
        clientId: activeClientId,
        createdBy: user?.email || 'Unknown',
        createdAt: serverTimestamp(),
      });
      toast.success('Đã gửi thông báo thành công');
      setTitle('');
      setBody('');
      
      // Xin quyền native notify nếu admin muốn test thử
      if (Notification.permission !== 'granted') {
        await Notification.requestPermission();
      }
    } catch (error) {
      console.error('Error sending notification:', error);
      toast.error('Lỗi gửi thông báo');
    } finally {
      setSending(false);
    }
  };

  const formatDate = (timestamp: any) => {
    if (!timestamp?.toDate) return '';
    const date = timestamp.toDate();
    return new Intl.DateTimeFormat('vi-VN', {
      hour: '2-digit', minute: '2-digit',
      day: '2-digit', month: '2-digit', year: 'numeric'
    }).format(date);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-3">
            <BellRing className="w-8 h-8 text-blue-600" />
            Push Notifications
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Gửi thông báo Push Notification tới tất cả thiết bị (bao gồm Mobile) đang mở ứng dụng.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Form gửi thông báo */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden sticky top-6">
            <div className="p-4 border-b border-slate-100 bg-slate-50">
              <h2 className="font-semibold text-slate-800 flex items-center gap-2">
                <Send className="w-4 h-4 text-blue-600" />
                Soạn & Gửi
              </h2>
            </div>
            <form onSubmit={handleSendNotification} className="p-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Tiêu đề (Title)
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ví dụ: Cập nhật hệ thống mới"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-500 outline-none text-sm"
                  maxLength={60}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Nội dung (Body message)
                </label>
                <textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Chi tiết thông báo..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-500 outline-none text-sm min-h-[100px] resize-none"
                  maxLength={150}
                />
                <div className="text-right text-[11px] text-slate-400 mt-1">
                  {body.length} / 150 ký tự
                </div>
              </div>
              
              <div className="bg-blue-50 px-3 py-2 rounded-lg flex items-start gap-2 border border-blue-100">
                <Activity className="w-4 h-4 text-blue-500 mt-0.5 shrink-0" />
                <p className="text-[11px] text-blue-700 leading-tight">
                  Sử dụng công nghệ Native PWA. Thiết bị đã cấp quyền (Permission: Granted) sẽ nhận thông báo hệ thống realtime.
                </p>
              </div>

              <button
                type="submit"
                disabled={sending || !title.trim() || !body.trim()}
                className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-semibold rounded-xl text-sm transition-colors shadow-sm"
              >
                {sending ? 'Đang gửi...' : 'Gửi Push Notification'}
                {!sending && <Send className="w-4 h-4" />}
              </button>
            </form>
          </div>
        </div>

        {/* Lịch sử gửi */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden min-h-[500px]">
             <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                <h2 className="font-semibold text-slate-800 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-slate-500" />
                  Lịch sử thông báo đã gửi
                </h2>
             </div>
             
             {loading ? (
               <div className="p-8 flex justify-center">
                 <div className="w-8 h-8 rounded-full border-2 border-slate-200 border-t-blue-600 animate-spin" />
               </div>
             ) : notifications.length === 0 ? (
               <div className="p-12 flex flex-col items-center text-center">
                 <div className="w-16 h-16 bg-slate-50 border border-slate-100 rounded-full flex items-center justify-center mb-4">
                   <Bell className="w-6 h-6 text-slate-300" />
                 </div>
                 <h3 className="text-sm font-semibold text-slate-600 mb-1">Chưa có thông báo nào</h3>
                 <p className="text-xs text-slate-400">Các thông báo gửi đi sẽ được lưu trữ tại đây</p>
               </div>
             ) : (
               <div className="divide-y divide-slate-100">
                 {notifications.map(item => (
                   <div key={item.id} className="p-4 hover:bg-slate-50 transition-colors flex items-start gap-4">
                     <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center shrink-0">
                       <BellRing className="w-5 h-5 text-blue-500" />
                     </div>
                     <div className="flex-1 min-w-0">
                       <div className="flex items-center justify-between gap-2 mb-1">
                         <h4 className="font-semibold text-slate-800 text-sm truncate">{item.title}</h4>
                         <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap bg-slate-100 px-2 py-0.5 rounded-full">
                           {formatDate(item.createdAt)}
                         </span>
                       </div>
                       <p className="text-sm text-slate-600 line-clamp-2">{item.body}</p>
                       <div className="flex items-center gap-4 mt-2">
                         <span className="text-xs text-slate-400 flex items-center gap-1.5">
                           <Users className="w-3.5 h-3.5" />
                           Người gửi: {item.createdBy}
                         </span>
                         <span className="text-xs text-emerald-600 font-medium flex items-center gap-1">
                           <CheckCircle2 className="w-3 h-3" />
                           Đã phân phối
                         </span>
                       </div>
                     </div>
                   </div>
                 ))}
               </div>
             )}
          </div>
        </div>
      </div>
    </div>
  );
}
