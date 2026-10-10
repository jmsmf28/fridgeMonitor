import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';

export default function TemperatureChart({ logs, minTemp, maxTemp }) {
  const data = logs.map((log) => ({
    time: new Date(log.recorded_at).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }),
    temperature: log.is_valid ? log.temperature : null,
  }));

  return (
    <ResponsiveContainer width="100%" height={180}>
      <LineChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
        <XAxis dataKey="time" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
        <YAxis tick={{ fontSize: 11 }} unit="°C" />
        <Tooltip formatter={(value) => [`${value}°C`, 'Temperatura']} />
        <ReferenceLine y={maxTemp} stroke="#c0392b" strokeDasharray="4 4" />
        <ReferenceLine y={minTemp} stroke="#2980b9" strokeDasharray="4 4" />
        <Line
          type="monotone"
          dataKey="temperature"
          stroke="#1b4965"
          strokeWidth={2}
          dot={false}
          connectNulls={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
