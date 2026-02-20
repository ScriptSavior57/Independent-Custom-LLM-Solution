import { useState, useEffect } from 'react';
import { Users, CreditCard, DollarSign, MessageSquare } from 'lucide-react';
import api from '../../services/api';
import { Card, CardContent } from '../../components/ui/card';

export default function AdminOverview() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const response = await api.get('/admin/dashboard');
      setStats(response.data.stats);
    } catch (error) {
      console.error('Error fetching stats:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="text-center py-12 text-foreground">Cargando...</div>;
  }

  if (!stats) {
    return <div className="text-center py-12 text-foreground">Error al cargar estadísticas</div>;
  }

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-semibold text-foreground">Resumen General</h2>

      {/* Stats Grid */}
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Usuarios Activos</p>
                <p className="text-2xl font-bold text-foreground">{stats.users.active}</p>
              </div>
              <Users className="w-8 h-8 text-primary" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Suscripciones Activas</p>
                <p className="text-2xl font-bold text-foreground">{stats.subscriptions.active}</p>
              </div>
              <CreditCard className="w-8 h-8 text-success" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Ingresos Este Mes</p>
                <p className="text-2xl font-bold text-foreground">${stats.revenue.thisMonth.toFixed(2)}</p>
                {stats.revenue.change !== 0 && (
                  <p className={`text-xs ${stats.revenue.change > 0 ? 'text-success' : 'text-destructive'}`}>
                    {stats.revenue.change > 0 ? '+' : ''}{stats.revenue.change}%
                  </p>
                )}
              </div>
              <DollarSign className="w-8 h-8 text-warning" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Mensajes Este Mes</p>
                <p className="text-2xl font-bold text-foreground">{stats.usage.messagesThisMonth}</p>
                <p className="text-xs text-muted-foreground">
                  Promedio: {stats.usage.avgMessagesPerUser.toFixed(1)} por usuario
                </p>
              </div>
              <MessageSquare className="w-8 h-8 text-primary" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Additional Info */}
      <div className="grid md:grid-cols-2 gap-6">
        <Card>
          <CardContent className="pt-6">
            <h3 className="font-semibold mb-4 text-foreground">Costos de API</h3>
            <p className="text-2xl font-bold text-destructive">
              ${stats.usage.apiCostsThisMonth.toFixed(2)}
            </p>
            <p className="text-sm text-muted-foreground mt-2">Este mes</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <h3 className="font-semibold mb-4 text-foreground">Margen Estimado</h3>
            <p className="text-2xl font-bold text-success">
              ${(stats.revenue.thisMonth - stats.usage.apiCostsThisMonth).toFixed(2)}
            </p>
            <p className="text-sm text-muted-foreground mt-2">
              {stats.revenue.thisMonth > 0
                ? ((1 - stats.usage.apiCostsThisMonth / stats.revenue.thisMonth) * 100).toFixed(1)
                : 0}% margen
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
