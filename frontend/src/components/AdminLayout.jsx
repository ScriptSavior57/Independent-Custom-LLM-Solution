import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { LogOut, LayoutDashboard, Shield } from 'lucide-react';
import ThemeToggle from './ThemeToggle';

export default function AdminLayout({ children }) {
  const navigate = useNavigate();
  const { logout, user } = useAuthStore();

  const handleLogout = () => {
    logout();
    navigate('/admin/login', { replace: true });
  };

  const roleLabel = {
    super_admin: 'Super Admin',
    support: 'Soporte',
    finance: 'Finanzas'
  }[user?.adminRole] || 'Admin';

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-14">
            <div className="flex items-center gap-6">
              <Link to="/admin" className="flex items-center gap-2 text-foreground font-semibold">
                <Shield size={20} className="text-primary" />
                Admin
              </Link>
              <Link
                to="/dashboard"
                className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
              >
                <LayoutDashboard size={16} />
                Ir a la app
              </Link>
            </div>
            <div className="flex items-center gap-4">
              <ThemeToggle />
              <span className="text-sm text-muted-foreground">
                {user?.adminEmail || user?.phoneNumber} <span className="text-muted-foreground/70">·</span>{' '}
                <span className="font-medium text-foreground">{roleLabel}</span>
              </span>
              <button
                onClick={handleLogout}
                className="flex items-center gap-2 text-muted-foreground hover:text-foreground text-sm"
              >
                <LogOut size={16} />
                Salir
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>
    </div>
  );
}
