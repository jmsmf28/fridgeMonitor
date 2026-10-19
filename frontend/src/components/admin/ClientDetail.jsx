import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api';
import TemperatureChart from '../TemperatureChart';
import ClientProfileBlock from './ClientProfileBlock';
import { AddDeviceForm } from './DeviceForms';
import { timeAgo } from './helpers';

// Detalhe de um cliente: as suas arcas + mini-gráficos de leituras
export default function ClientDetail({ client, onClientUpdated }) {
  const [devices, setDevices] = useState(null);
  const [logsByDevice, setLogsByDevice] = useState({});
  const [error, setError] = useState('');
  const [showAddDevice, setShowAddDevice] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const list = await api.adminDevices(client.id);
      setDevices(list);
      const entries = await Promise.all(
        list.map(async (d) => [d.id, await api.adminLogs(client.id, d.id, 60)])
      );
      setLogsByDevice(Object.fromEntries(entries));
    } catch (err) {
      setError(err.message);
    }
  }, [client.id]);

  useEffect(() => {
    load();
  }, [load]);

  if (devices === null && !error) {
    return <p className="light-sub">A carregar arcas…</p>;
  }

  return (
    <div className="admin-devices">
      <ClientProfileBlock client={client} onSaved={onClientUpdated} />
      {error && <p className="error-text">{error}</p>}

      {!showAddDevice && (
        <button
          className="ghost-button add-fridge-toggle"
          onClick={() => setShowAddDevice(true)}
        >
          + Adicionar arca a este cliente
        </button>
      )}
      {showAddDevice && (
        <AddDeviceForm
          restaurantId={client.id}
          onCreated={() => {
            setShowAddDevice(false);
            load();
          }}
        />
      )}

      {devices && devices.length === 0 && (
        <p className="light-sub">Este cliente ainda não tem arcas registadas.</p>
      )}

      {devices && devices.length > 0 && (
        <div className="device-grid">
          {devices.map((device) => {
            const logs = logsByDevice[device.id] || [];
            const latest = logs[logs.length - 1];
            return (
              <article key={device.id} className="device-card">
                <div className="device-card-header">
                  <h2>{device.name}</h2>
                  {!device.is_active && <span className="status-pill tone-warning">Inativa</span>}
                </div>
                <p className="device-range">
                  {device.device_type === 'freezer' ? 'Congelação' : 'Refrigeração'} · Limite:{' '}
                  {device.min_temp}°C a {device.max_temp}°C
                </p>
                <p className="last-read">
                  Última leitura: {latest ? timeAgo(latest.recorded_at) : '—'}
                </p>
                <div className="mini-chart">
                  <TemperatureChart logs={logs} minTemp={device.min_temp} maxTemp={device.max_temp} />
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
