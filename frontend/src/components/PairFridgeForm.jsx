import { useState } from 'react';
import { api } from '../api';

// Emparelhar uma arca pré-provisionada: o dono liga o dispositivo (já traz o
// firmware de fábrica), e introduz aqui o código curto impresso na etiqueta.
// Não há tokens para copiar — a arca é reclamada e fica logo no dashboard.
export default function PairFridgeForm({ onPaired }) {
  const [open, setOpen] = useState(false);
  const [pairingCode, setPairingCode] = useState('');
  const [name, setName] = useState('');
  const [deviceType, setDeviceType] = useState('refrigeration');
  const [minTemp, setMinTemp] = useState(0);
  const [maxTemp, setMaxTemp] = useState(5);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [paired, setPaired] = useState(null);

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
    if (!pairingCode.trim()) {
      setError('Introduz o código impresso na etiqueta da arca (ex: K7M2-9PQR).');
      return;
    }
    if (Number(minTemp) >= Number(maxTemp)) {
      setError('O limite mínimo tem de ser menor que o máximo.');
      return;
    }
    setLoading(true);
    try {
      const device = await api.claimDevice({
        pairingCode: pairingCode.trim(),
        name: name.trim(),
        deviceType,
        minTemp: Number(minTemp),
        maxTemp: Number(maxTemp),
      });
      setPaired(device);
      setPairingCode('');
      setName('');
      onPaired?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleDone() {
    setPaired(null);
    setOpen(false);
  }

  if (paired) {
    return (
      <div className="add-fridge-card">
        <h2>Arca "{paired.name}" emparelhada 🎉</h2>
        <p className="device-range">
          Está tudo pronto. Assim que o sensor enviar a primeira leitura, aparece no teu dashboard.
        </p>
        <button className="primary-button" onClick={handleDone}>Concluído</button>
      </div>
    );
  }

  if (!open) {
    return (
      <button className="ghost-button add-fridge-toggle" onClick={() => setOpen(true)}>
        🔗 Emparelhar arca
      </button>
    );
  }

  return (
    <form className="add-fridge-card" onSubmit={handleSubmit}>
      <div className="device-card-header">
        <h2>Emparelhar arca</h2>
        <button type="button" className="ghost-button" onClick={() => setOpen(false)}>
          Cancelar
        </button>
      </div>

      <label htmlFor="pair-code">Código de emparelhamento</label>
      <input
        id="pair-code"
        type="text"
        placeholder="K7M2-9PQR"
        value={pairingCode}
        onChange={(e) => setPairingCode(e.target.value)}
        autoComplete="off"
        required
      />
      <p className="device-range">Está impresso na etiqueta da arca que recebeste.</p>

      <label htmlFor="pair-name">Nome (opcional)</label>
      <input
        id="pair-name"
        type="text"
        placeholder="Arca 1 - Cozinha"
        value={name}
        onChange={(e) => setName(e.target.value)}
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
          <label htmlFor="pair-min">Temp. mínima (°C)</label>
          <input
            id="pair-min"
            type="number"
            step="0.5"
            value={minTemp}
            onChange={(e) => setMinTemp(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="pair-max">Temp. máxima (°C)</label>
          <input
            id="pair-max"
            type="number"
            step="0.5"
            value={maxTemp}
            onChange={(e) => setMaxTemp(e.target.value)}
          />
        </div>
      </div>

      {error && <p className="error-text">{error}</p>}

      <button type="submit" className="primary-button" disabled={loading}>
        {loading ? 'A emparelhar…' : 'Emparelhar arca'}
      </button>
    </form>
  );
}
