import { Routes, Route, Link, useLocation } from 'react-router-dom';
import AdminOverview from './AdminOverview';
import AdminUsers from './AdminUsers';
import AdminSubscriptions from './AdminSubscriptions';
import AdminSettings from './AdminSettings';
import { Card, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';

export default function AdminDashboard() {
  const location = useLocation();

  const navItems = [
    { path: '/admin', label: 'Resumen', exact: true },
    { path: '/admin/users', label: 'Usuarios' },
    { path: '/admin/subscriptions', label: 'Suscripciones' },
    { path: '/admin/settings', label: 'Configuración' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Panel de Administración</h1>
      </div>

      {/* Admin Nav */}
      <Card>
        <CardContent className="p-4">
          <nav className="flex flex-wrap gap-2">
            {navItems.map((item) => {
              const isActive = (item.exact && location.pathname === item.path) || (!item.exact && location.pathname.startsWith(item.path));
              return (
                <Button
                  key={item.path}
                  variant={isActive ? 'default' : 'ghost'}
                  size="sm"
                  asChild
                >
                  <Link to={item.path}>{item.label}</Link>
                </Button>
              );
            })}
          </nav>
        </CardContent>
      </Card>

      {/* Admin Content */}
      <Routes>
        <Route path="/" element={<AdminOverview />} />
        <Route path="/users" element={<AdminUsers />} />
        <Route path="/subscriptions" element={<AdminSubscriptions />} />
        <Route path="/settings" element={<AdminSettings />} />
      </Routes>
    </div>
  );
}
