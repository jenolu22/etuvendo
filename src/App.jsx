import React, { useEffect, useMemo, useRef, useState } from 'react';
import Admin, { AdminLogin } from './Admin.jsx';
import {
  ChatPage,
  DetailPage,
  HomePage,
  LandingPage,
  LoginPage,
  MessagesPage,
  NewPage,
  NotificationsPage,
  OtpPage,
  ProfilePage,
  RegisterPage,
  SearchPage,
  Shell,
} from './Screens.jsx';
import { MarketplaceProvider } from './Layout.jsx';
import { api, clearSession, getToken, getUser } from './api.js';

const publicRoutes = new Set(['landing', 'login', 'register', 'otp', 'admin-login']);

function routeFromLocation() {
  const hashRoute = window.location.hash.slice(1).split('?')[0];
  return hashRoute || (getToken() ? 'home' : 'landing');
}

export default function App() {
  const [route, setRoute] = useState(routeFromLocation);
  const [user, setUser] = useState(getUser);
  const [schools, setSchools] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selected, setSelected] = useState(null);
  const [message, setMessage] = useState('');
  const [unread, setUnread] = useState(0);
  const toastTimer = useRef(null);

  const toast = value => {
    setMessage(String(value || ''));
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setMessage(''), 3200);
  };

  const go = (target, data) => {
    if (data !== undefined) setSelected(data);
    setRoute(target);
    window.history.replaceState(null, '', `#${target}`);
  };

  const logout = async () => {
    try {
      await api('/auth/deconnexion', { method: 'POST', body: {} });
    } catch {}
    clearSession();
    setUser(null);
    setUnread(0);
    setSelected(null);
    go('landing');
    toast('Tu es déconnecté.');
  };

  useEffect(() => {
    const onHashChange = () => setRoute(routeFromLocation());
    const onSessionExpired = () => {
      clearSession();
      setUser(null);
      setUnread(0);
      setSelected(null);
      setRoute('landing');
      window.history.replaceState(null, '', '#landing');
      toast('Ta session a expiré. Reconnecte-toi pour continuer.');
    };
    window.addEventListener('hashchange', onHashChange);
    window.addEventListener('etuvendo:session-expired', onSessionExpired);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener('etuvendo:session-expired', onSessionExpired);
      window.clearTimeout(toastTimer.current);
    };
  }, []);

  useEffect(() => {
    let active = true;
    api('/institutions').then(rows => active && setSchools(Array.isArray(rows) ? rows : [] )).catch(() => {});
    api('/categories').then(rows => active && setCategories(Array.isArray(rows) ? rows : [])).catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!user && !publicRoutes.has(route) && route !== 'admin') go('landing');
  }, [route, user]);

  useEffect(() => {
    if (!getToken()) return undefined;
    let active = true;
    const refreshUnread = async () => {
      try {
        if (route === 'messages' || route === 'chat') {
          await api('/notifications/lire', { method: 'POST', body: {} });
          if (active) setUnread(0);
          return;
        }
        const response = await api('/notifications');
        const rows = Array.isArray(response) ? response : (response?.notifications || []);
        if (active) setUnread(rows.filter(item => !item.lu && item.type === 'message').length);
      } catch {}
    };
    refreshUnread();
    const timer = window.setInterval(refreshUnread, 20000);
    return () => { active = false; window.clearInterval(timer); };
  }, [route, user]);

  const context = useMemo(() => ({ selected, user, setUser, toast, go, schools, categories }), [selected, user, schools, categories]);

  let page;
  if (route === 'landing') page = <LandingPage />;
  else if (route === 'login') page = <LoginPage />;
  else if (route === 'register') page = <RegisterPage />;
  else if (route === 'otp') page = <OtpPage />;
  else if (route === 'admin-login') page = <AdminLogin onLogin={() => { setUser(getUser()); go('admin'); }} />;
  else if (route === 'admin') page = getToken()
    ? <Admin onLogout={() => { clearSession(); setUser(null); go('admin-login'); }} />
    : <AdminLogin onLogin={() => { setUser(getUser()); go('admin'); }} />;
  else if (route === 'search') page = <SearchPage />;
  else if (route === 'detail') page = selected ? <DetailPage /> : <HomePage />;
  else if (route === 'messages') page = <MessagesPage />;
  else if (route === 'chat') page = <ChatPage />;
  else if (route === 'new') page = <NewPage />;
  else if (route === 'profile') page = <ProfilePage />;
  else if (route === 'notifications') page = <NotificationsPage />;
  else page = <HomePage />;

  const showShell = Boolean(user) && ['home', 'search', 'detail', 'messages', 'chat', 'new', 'profile', 'notifications'].includes(route);

  return (
    <MarketplaceProvider value={context}>
      {showShell ? <Shell user={user} route={route} go={go} unread={unread} onLogout={logout}>{page}</Shell> : page}
      {message && <div className="toast" role="status" aria-live="polite">{message}</div>}
    </MarketplaceProvider>
  );
}
