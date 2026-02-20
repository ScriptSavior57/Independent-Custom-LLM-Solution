import { useState, useEffect } from 'react';
import api from '../../services/api';
import toast from 'react-hot-toast';
import { Card, CardContent } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';

export default function AdminSettings() {
  const [settings, setSettings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const response = await api.get('/admin/settings');
      setSettings(response.data.settings);
    } catch (error) {
      console.error('Error fetching settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const updateSetting = async (key, value) => {
    try {
      await api.post('/admin/settings', { key, value });
      toast.success('Configuración actualizada');
      fetchSettings();
    } catch (error) {
      toast.error('Error al actualizar configuración');
    }
  };

  if (loading) {
    return <div className="text-center py-12 text-foreground">Cargando...</div>;
  }

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-semibold text-foreground">Configuración del Sistema</h2>

      <Card>
        <CardContent className="pt-6 space-y-4">
          {settings.map((setting) => (
            <div key={setting.id} className="flex items-center justify-between border-b border-border pb-4 last:border-0 last:pb-0">
              <div className="flex-1">
                <Label className="mb-1">{setting.key}</Label>
                {setting.description && (
                  <p className="text-xs text-muted-foreground">{setting.description}</p>
                )}
              </div>
              <Input
                type="text"
                defaultValue={setting.value}
                className="w-48"
                onBlur={(e) => {
                  if (e.target.value !== setting.value) {
                    updateSetting(setting.key, e.target.value);
                  }
                }}
              />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
