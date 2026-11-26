import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api';
import TemperatureChart from '../TemperatureChart';
import ClientProfileBlock from './ClientProfileBlock';
import { AddDeviceForm } from './DeviceForms';
import { timeAgo } from './helpers';

// Detalhe de um cliente: as suas arcas + mini-gráficos de leituras
export default function ClientDetail({ client, onClientUpdated, onClientDeleted }) {
  const [devices, setDevices] = useState(null);
  const [logsByDevice, setLogsByDevice] = useState({});
  const [error, setError] = useState('');
  const [showAddDevice, setShowAddDevice] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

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

  async function handleDelete() {
    const confirmed = window.confirm(
      `Tem a certeza que pretende eliminar o cliente "${client.name}"?\n\nEsta ação é irreversível e irá eliminar:\n- Todas as arcas deste cliente\n- Todos os utilizadores associados\n- Todos os registos e alertas\n\nDeseja continuar?`
    );
    if (!confirmed) return;

    setDeleting(true);
    setDeleteError('');
    try {
      await api.deleteClient(client.id);
      onClientDeleted?.(client.id);
    } catch (err) {
      setDeleteError(err.message);
      setDeleting(false);
    }
  }

  if (devices === null && !error) {
    return <p className="light-sub">A carregar arcas…</p>;
  }

  return (
    <div className="admin-devices">
      <ClientProfileBlock client={client} onSaved={onClientUpdated} />
      {error && <p className="error-text">{error}</p>}
      {deleteError && <p className="error-text">{deleteError}</p>}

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

      <div className="client-danger-zone" style={{ marginTop: '2rem', paddingTop: '1.5rem', borderTop: '1px solid var(--border)' }}>
        <h4 style={{ color: 'var(--danger, #dc2626)', marginBottom: '0.5rem' }}>Zona de perigo</h4>
        <p className="light-sub" style={{ marginBottom: '1rem' }}>
          Eliminar este cliente removerá permanentemente a sua conta, arcas, leituras e utilizadores associados.
        </p>
        <button
          className="ghost-button"
          style={{ color: 'var(--danger, #dc2626)', borderColor: 'var(--danger, #dc2626)' }}
          onClick={handleDelete}
          disabled={deleting}
        >
          {deleting ? 'A eliminar…' : '🗑 Eliminar cliente'}
        </button>
      </div>
    </div>
  );
}
