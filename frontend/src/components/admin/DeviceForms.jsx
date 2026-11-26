import { useState } from 'react';
import { api } from '../../api';

// Formulário de "nova arca" para um cliente (mostra o token uma única vez)
export function AddDeviceForm({ restaurantId, onCreated }) {
  const [name, setName] = useState('');
  const [deviceType, setDeviceType] = useState('refrigeration');
  const [minTemp, setMinTemp] = useState(0);
  const [maxTemp, setMaxTemp] = useState(5);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [created, setCreated] = useState(null);

  function handleTypeChange(type) {
    setDeviceType(type);
    if (type === 'freezer') {
      setMinTemp(-30);
      setMaxTemp(-18);
    } else {
      setMinTemp(0);
      setMaxTemp(5);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!name.trim()) {
      setError('Dá um nome à arca (ex: "Arca 1 - Cozinha").');
      return;
    }
    const min = Number(minTemp);
    const max = Number(maxTemp);
    if (!Number.isFinite(min) || !Number.isFinite(max)) {
      setError('As temperaturas têm de ser números válidos.');
      return;
    }
    if (min >= max) {
      setError('O limite mínimo tem de ser menor que o máximo.');
      return;
    }
    setLoading(true);
    try {
      const device = await api.adminCreateDevice(restaurantId, {
        name: name.trim(),
        deviceType,
        minTemp: Number(minTemp),
        maxTemp: Number(maxTemp),
      });
      setCreated(device);
      setName('');
      onCreated?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (created) {
    return (
      <div className="add-fridge-card">
        <h2>Arca "{created.name}" criada</h2>
        <p className="device-range">
          Copia este token agora — não voltará a ser mostrado. Cola-o em <code>DEVICE_TOKEN</code> no
          firmware do ESP32.
        </p>
        <code className="token-box">{created.device_token}</code>
        <button className="primary-button" onClick={() => setCreated(null)}>
          Concluído
        </button>
      </div>
    );
  }

  return (
    <form className="add-fridge-card" onSubmit={handleSubmit}>
      <h2>Nova arca</h2>

      <label htmlFor="admin-fridge-name">Nome</label>
      <input
        id="admin-fridge-name"
        type="text"
        placeholder="Arca 1 - Cozinha"
        value={name}
        onChange={(e) => setName(e.target.value)}
        required
      />

      <label>Tipo de equipamento</label>
      <div className="type-toggle">
        <button
          type="button"
          className={deviceType === 'refrigeration' ? 'active' : ''}
          onClick={() => handleTypeChange('refrigeration')}
        >
          Refrigeração (0°C–5°C)
        </button>
        <button
          type="button"
          className={deviceType === 'freezer' ? 'active' : ''}
          onClick={() => handleTypeChange('freezer')}
        >
          Congelação (≤ -18°C)
        </button>
      </div>

      <div className="range-fields">
        <div>
          <label htmlFor="admin-fridge-min">Temp. mínima (°C)</label>
          <input
            id="admin-fridge-min"
            type="number"
            step="0.5"
            value={minTemp}
            onChange={(e) => setMinTemp(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="admin-fridge-max">Temp. máxima (°C)</label>
          <input
            id="admin-fridge-max"
            type="number"
            step="0.5"
            value={maxTemp}
            onChange={(e) => setMaxTemp(e.target.value)}
          />
        </div>
      </div>

      {error && <p className="error-text">{error}</p>}

      <button type="submit" className="primary-button" disabled={loading}>
        {loading ? 'A criar…' : 'Criar arca'}
      </button>
    </form>
  );
}

// Provisionar uma arca de fábrica (sem dono). Mostra o código de
// emparelhamento (para a etiqueta) e o device_token (para o firmware).
export function ProvisionDeviceForm({ onProvisioned }) {
  const [label, setLabel] = useState('');
  const [deviceType, setDeviceType] = useState('refrigeration');
  const [created, setCreated] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const device = await api.adminProvisionDevice({ label: label.trim(), deviceType });
      setCreated(device);
      setLabel('');
      onProvisioned?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (created) {
    return (
      <div className="add-fridge-card">
        <h2>Arca de fábrica #{created.id} criada</h2>
        <p className="device-range">
          Imprime o <strong>código de emparelhamento</strong> na etiqueta do equipamento e grava o{' '}
          <strong>device token</strong> no firmware. O token nunca vai para o cliente.
        </p>
        <label>Código de emparelhamento (etiqueta)</label>
        <code className="token-box">{created.pairing_code}</code>
        <label>Device token (firmware)</label>
        <code className="token-box">{created.device_token}</code>
        <button className="primary-button" onClick={() => setCreated(null)}>Concluído</button>
      </div>
    );
  }

  return (
    <form className="add-fridge-card" onSubmit={handleSubmit}>
      <h2>Provisionar arca (fábrica)</h2>
      <p className="device-range">
        Cria uma arca sem dono, pronta a ser emparelhada por um cliente com o código da etiqueta.
      </p>

      <label htmlFor="prov-label">Etiqueta interna (opcional)</label>
      <input
        id="prov-label"
        type="text"
        placeholder="Lote 2026-01 / caixa 12"
        value={label}
        onChange={(e) => setLabel(e.target.value)}
      />

      <label>Tipo de equipamento</label>
      <div className="type-toggle">
        <button
          type="button"
          className={deviceType === 'refrigeration' ? 'active' : ''}
          onClick={() => setDeviceType('refrigeration')}
        >
          Refrigeração
        </button>
        <button
          type="button"
          className={deviceType === 'freezer' ? 'active' : ''}
          onClick={() => setDeviceType('freezer')}
        >
          Congelação
        </button>
      </div>

      {error && <p className="error-text">{error}</p>}

      <button type="submit" className="primary-button" disabled={loading}>
        {loading ? 'A gerar…' : 'Gerar código + token'}
      </button>
    </form>
  );
}
