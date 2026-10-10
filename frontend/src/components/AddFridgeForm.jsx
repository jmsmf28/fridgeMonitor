import { useState } from 'react';
import { api } from '../api';

export default function AddFridgeForm({ onCreated }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [deviceType, setDeviceType] = useState('refrigeration');
  const [minTemp, setMinTemp] = useState(0);
  const [maxTemp, setMaxTemp] = useState(5);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [createdDevice, setCreatedDevice] = useState(null); // mostra o token uma única vez

  function handleTypeChange(type) {
    setDeviceType(type);
    // Aplica automaticamente os limites HACCP — o utilizador pode ainda ajustar.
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
    if (Number(minTemp) >= Number(maxTemp)) {
      setError('O limite mínimo tem de ser menor que o máximo.');
      return;
    }

    setLoading(true);
    try {
      const device = await api.createDevice({
        name: name.trim(),
        deviceType,
        minTemp: Number(minTemp),
        maxTemp: Number(maxTemp),
      });
      setCreatedDevice(device);
      setName('');
      onCreated?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleDone() {
    setCreatedDevice(null);
    setOpen(false);
  }

  // Depois de criar, mostra o device_token uma única vez — é o que vai para o firmware do ESP32.
  if (createdDevice) {
    return (
      <div className="add-fridge-card">
        <h2>Arca "{createdDevice.name}" criada</h2>
        <p className="device-range">
          Copia este token agora — não voltará a ser mostrado. Cola-o em <code>DEVICE_TOKEN</code>{' '}
          no firmware do ESP32.
        </p>
        <code className="token-box">{createdDevice.device_token}</code>
        <button className="primary-button" onClick={handleDone}>Concluído</button>
      </div>
    );
  }

  if (!open) {
    return (
      <button className="ghost-button add-fridge-toggle" onClick={() => setOpen(true)}>
        + Adicionar arca
      </button>
    );
  }

  return (
    <form className="add-fridge-card" onSubmit={handleSubmit}>
      <div className="device-card-header">
        <h2>Nova arca</h2>
        <button type="button" className="ghost-button" onClick={() => setOpen(false)}>
          Cancelar
        </button>
      </div>

      <label htmlFor="fridge-name">Nome</label>
      <input
        id="fridge-name"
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
          <label htmlFor="fridge-min">Temp. mínima (°C)</label>
          <input
            id="fridge-min"
            type="number"
            step="0.5"
            value={minTemp}
            onChange={(e) => setMinTemp(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="fridge-max">Temp. máxima (°C)</label>
          <input
            id="fridge-max"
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
