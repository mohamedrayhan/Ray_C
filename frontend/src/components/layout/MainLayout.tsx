import React, { useState, useEffect, useRef } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Shield, Menu, X, Bell, Sun, Moon, CheckCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';

interface NotificationItem {
  id: number;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: string;
}

export const MainLayout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user } = useAuth();
  const location = useLocation();
  
  const [theme, setTheme] = useState<'light' | 'dark'>(() => 
    (localStorage.getItem('theme') as 'light' | 'dark') || 'dark'
  );

  useEffect(() => {
    if (theme === 'light') {
      document.documentElement.classList.add('light');
    } else {
      document.documentElement.classList.remove('light');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const notificationRef = useRef<HTMLDivElement>(null);

  // Simple Breadcrumbs calculation
  const pathnames = location.pathname.split('/').filter((x) => x);

  useEffect(() => {
    fetchNotifications();
    // Poll notifications every 30 seconds for a real-time reactive feel
    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
  }, []);

  // Click outside notification handler
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notificationRef.current && !notificationRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const fetchNotifications = async () => {
    try {
      const res = await api.get('/notifications/');
      setNotifications(res.data);
      setUnreadCount(res.data.filter((n: any) => !n.is_read).length);
    } catch (err) {
      console.error('Failed to load notifications', err);
    }
  };

  const handleMarkAsRead = async (id: number) => {
    try {
      await api.put(`/notifications/${id}/read/`);
      fetchNotifications();
    } catch (err) {
      console.error(err);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.put('/notifications/read-all/');
      fetchNotifications();
      setShowNotifications(false); // Auto close after marking all as read
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="min-h-screen bg-[#0d0e12] text-gray-100 flex flex-col">
      {/* Top Navbar */}
      <nav className="fixed top-0 z-50 w-full bg-[#16171d] border-b border-gray-800">
        <div className="px-4 py-3 lg:px-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 lg:hidden cursor-pointer"
              >
                {sidebarOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
              <Link to="/dashboard" className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-lg bg-gradient-to-tr from-purple-600 to-blue-500 flex items-center justify-center shadow-lg shadow-purple-500/10">
                  <Shield className="w-5 h-5 text-white" />
                </div>
                <span className="self-center text-xl font-bold bg-gradient-to-r from-white via-gray-100 to-gray-400 bg-clip-text text-transparent">
                  Ray-C CRM
                </span>
              </Link>
            </div>

            {/* Theme Toggle & Tools */}
            <div className="flex items-center gap-4">
              {/* Action Buttons */}
              <button
                onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
                className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg cursor-pointer"
                title={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
              >
                {theme === 'light' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
              </button>
              
              {/* Notification Popover Container */}
              <div className="relative" ref={notificationRef}>
                <button
                  onClick={() => setShowNotifications(!showNotifications)}
                  className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg relative cursor-pointer"
                >
                  <Bell className="w-5 h-5" />
                  {unreadCount > 0 && (
                    <span className="absolute top-1.5 right-1.5 w-4 h-4 bg-purple-600 text-[9px] font-extrabold text-white rounded-full flex items-center justify-center">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {showNotifications && (
                  <div className="absolute right-0 mt-2 w-80 bg-[#16171d] border border-gray-800 rounded-2xl shadow-2xl overflow-hidden z-50">
                    <div className="p-3.5 border-b border-gray-800 flex justify-between items-center bg-[#0d0e12]">
                      <span className="text-xs font-bold text-gray-300">Notifications</span>
                      {unreadCount > 0 && (
                        <button
                          onClick={handleMarkAllRead}
                          className="text-[10px] text-purple-400 hover:text-purple-300 font-bold hover:underline cursor-pointer"
                        >
                          Mark all as read
                        </button>
                      )}
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-gray-800/60">
                      {notifications.length === 0 ? (
                        <div className="p-6 text-center text-xs text-gray-500 italic">
                          No notifications to display.
                        </div>
                      ) : (
                        notifications.map((n) => (
                          <div
                            key={n.id}
                            className={`p-3 text-xs transition-colors hover:bg-gray-800/40 relative ${
                              !n.is_read ? 'bg-purple-950/5 border-l-2 border-purple-500' : ''
                            }`}
                          >
                            <div className="flex justify-between items-start gap-1">
                              <span className="font-semibold text-gray-200">{n.title}</span>
                              {!n.is_read && (
                                <button
                                  onClick={() => handleMarkAsRead(n.id)}
                                  className="text-[10px] text-purple-400 hover:text-purple-300 cursor-pointer flex-shrink-0"
                                  title="Mark as read"
                                >
                                  <CheckCircle className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                            <p className="text-gray-400 mt-1 leading-relaxed text-[11px]">{n.message}</p>
                            <span className="text-[9px] text-gray-600 block mt-2">
                              {new Date(n.created_at).toLocaleString('en-IN', {
                                hour: '2-digit',
                                minute: '2-digit',
                                hour12: true,
                                day: 'numeric',
                                month: 'short'
                              })}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Profile Shortcut */}
              <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-purple-500 to-blue-500 flex items-center justify-center font-bold text-white text-sm uppercase">
                {user?.name?.slice(0, 2)}
              </div>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Sidebar + Content */}
      <div className="flex flex-1 pt-16">
        <Sidebar isOpen={sidebarOpen} />
        
        {/* Main Content Area */}
        <main className="flex-1 p-4 lg:p-8 lg:ml-56 overflow-x-hidden min-h-[calc(100vh-4rem)]">
          {/* Simple Breadcrumbs */}
          <nav className="text-xs text-gray-500 mb-6 flex items-center gap-1.5">
            <Link to="/dashboard" className="hover:text-purple-400 transition-colors">Home</Link>
            {pathnames.map((name, index) => {
              const routeTo = `/${pathnames.slice(0, index + 1).join('/')}`;
              const isLast = index === pathnames.length - 1;
              return (
                <React.Fragment key={name}>
                  <span>/</span>
                  {isLast ? (
                    <span className="text-purple-400 font-medium capitalize">{name}</span>
                  ) : (
                    <Link to={routeTo} className="hover:text-purple-400 transition-colors capitalize">{name}</Link>
                  )}
                </React.Fragment>
              );
            })}
          </nav>

          {/* Renders Current Child Page */}
          <Outlet />
        </main>
      </div>
    </div>
  );
};
