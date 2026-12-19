import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import { ConfigProvider, Layout, Menu, Button, Spin, Switch, theme } from 'antd';
import arEG from 'antd/locale/ar_EG';
import enUS from 'antd/locale/en_US';
import api from './api';
import { translations } from './i18n';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import WarehousesPage from './pages/WarehousesPage';
import MerchantsPage from './pages/MerchantsPage';
import ItemsPage from './pages/ItemsPage';
import StockPage from './pages/StockPage';
import CountsPage from './pages/CountsPage';
import IncidentsPage from './pages/IncidentsPage';
import OrdersPage from './pages/OrdersPage';
import UsersPage from './pages/UsersPage';
import AccountingPage from './pages/AccountingPage';

function AppLayout({ user, onLogout, lang, setLang, isDark, setIsDark, t }) {
  const location = useLocation();
  const canViewOps = ['ADMIN', 'WAREHOUSE_MANAGER', 'WAREHOUSE_STAFF', 'AUDITOR'].includes(user.role);
  const canViewAccounting = ['ADMIN', 'ACCOUNTANT', 'AUDITOR', 'COURIER', 'MERCHANT'].includes(user.role);
  const canViewMerchants = ['ADMIN', 'WAREHOUSE_MANAGER', 'WAREHOUSE_STAFF', 'ACCOUNTANT', 'AUDITOR'].includes(user.role);
  const isAdmin = user.role === 'ADMIN';
  const menuItems = [
    { key: '/', label: <Link to="/">{t.common.appTitle}</Link> },
    { key: '/warehouses', label: <Link to="/warehouses">{t.warehouses.title}</Link> },
    ...(canViewMerchants
      ? [{ key: '/merchants', label: <Link to="/merchants">{t.merchants.title}</Link> }]
      : []),
    { key: '/items', label: <Link to="/items">{t.items.title}</Link> },
    { key: '/stock', label: <Link to="/stock">{t.stock.title}</Link> },
    ...(canViewOps
  ? [
      { key: '/counts', label: <Link to="/counts">{t.counts.title}</Link> },
      { key: '/incidents', label: <Link to="/incidents">{t.incidents.title}</Link> },
    ]
  : []),
  { key: '/orders', label: <Link to="/orders">{t.orders.title}</Link> },
  ...(isAdmin ? [{ key: '/users', label: <Link to="/users">{t.users.title}</Link> }] : []),
  ...(canViewAccounting ? [{ key: '/accounting', label: <Link to="/accounting">{t.accounting.title}</Link> }] : []),

  ];

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Layout.Sider breakpoint="lg" collapsedWidth="0" theme={isDark ? 'dark' : 'light'}>
        <Menu
          mode="inline"
          selectedKeys={[location.pathname]}
          items={menuItems}
          style={{ height: '100%', paddingTop: 16 }}
        />
      </Layout.Sider>

      <Layout>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, padding: 16 }}>
          <Switch
            checked={isDark}
            onChange={setIsDark}
            checkedChildren={t.common.darkMode}
            unCheckedChildren={t.common.lightMode}
          />
          <Button size="small" onClick={() => setLang((p) => (p === 'ar' ? 'en' : 'ar'))}>
            {t.common.switchLang}
          </Button>
          <Button size="small" danger onClick={onLogout}>
            {t.auth.logout}
          </Button>
        </div>

        <Layout.Content style={{ padding: '0 24px 24px' }}>
          <Routes>
            <Route path="/" element={<LandingPage user={user} onLogout={onLogout} t={t} />} />
            <Route path="/warehouses" element={<WarehousesPage user={user} t={t} />} />
            <Route path="/merchants" element={canViewMerchants ? <MerchantsPage user={user} t={t} /> : <Navigate to="/" />} />
            <Route path="/items" element={<ItemsPage user={user} t={t} />} />
            <Route path="*" element={<Navigate to="/" />} />
            <Route path="/stock" element={<StockPage user={user} t={t} />} />
            <Route path="/counts" element={canViewOps ? <CountsPage user={user} t={t} /> : <Navigate to="/" />} />
            <Route path="/incidents" element={canViewOps ? <IncidentsPage user={user} t={t} /> : <Navigate to="/" />} />
            <Route path="/orders" element={<OrdersPage user={user} t={t} />} />
            <Route path="/users" element={isAdmin ? <UsersPage t={t} /> : <Navigate to="/" />} />
            <Route path="/accounting" element={canViewAccounting ? <AccountingPage user={user} t={t} /> : <Navigate to="/" />} />
          </Routes>
        </Layout.Content>
      </Layout>
    </Layout>
  );
}

export default function App() {
  const [lang, setLang] = useState(() => localStorage.getItem('lang') || 'ar');
  const [isDark, setIsDark] = useState(() => localStorage.getItem('theme') === 'dark');
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(() => Boolean(localStorage.getItem('token')));

  const t = translations[lang];

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    localStorage.setItem('lang', lang);
  }, [lang]);

  useEffect(() => {
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
  }, [isDark]);

  useEffect(() => {
    if (!localStorage.getItem('token')) return;

    api.get('/auth/me')
      .then((res) => setUser(res.data.user))
      .catch(() => localStorage.removeItem('token'))
      .finally(() => setChecking(false));
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('token');
    setUser(null);
  };

  return (
    <ConfigProvider
      direction={lang === 'ar' ? 'rtl' : 'ltr'}
      locale={lang === 'ar' ? arEG : enUS}
      theme={{ algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm }}
    >
      <BrowserRouter>
        {checking ? (
          <Layout style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
            <Spin size="large" />
          </Layout>
        ) : user ? (
          <AppLayout
            user={user}
            onLogout={handleLogout}
            lang={lang}
            setLang={setLang}
            isDark={isDark}
            setIsDark={setIsDark}
            t={t}
          />
        ) : (
          <Layout style={{ minHeight: '100vh', padding: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginBottom: 16 }}>
              <Switch
                checked={isDark}
                onChange={setIsDark}
                checkedChildren={t.common.darkMode}
                unCheckedChildren={t.common.lightMode}
              />
              <Button size="small" onClick={() => setLang((p) => (p === 'ar' ? 'en' : 'ar'))}>
                {t.common.switchLang}
              </Button>
            </div>
            <div style={{ flex: 1, display: 'grid', placeItems: 'center' }}>
              <Routes>
                <Route path="/login" element={<LoginPage onLoginSuccess={setUser} t={t} />} />
                <Route path="*" element={<Navigate to="/login" />} />
              </Routes>
            </div>
          </Layout>
        )}
      </BrowserRouter>
    </ConfigProvider>
  );
}