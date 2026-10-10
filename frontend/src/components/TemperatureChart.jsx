import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
  ReferenceLine,
  Area,
} from 'recharts';

const NAVY = '#1b4965';
const ICE_FILL = '#cfe8f5';

export default function TemperatureChart({ logs, minTemp, maxTemp }) {
  const data = logs.map((log) => ({
    time: new Date(log.recorded_at).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }),
    temperature: log.is_valid ? log.temperature : null,
  }));

  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 12, right: 12, left: -14, bottom: 0 }}>
        <defs>
          <linearGradient id="tempFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={ICE_FILL} stopOpacity={0.5} />
            <stop offset="100%" stopColor={ICE_FILL} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#e3eef6" vertical={false} />
        <XAxis dataKey="time" tick={{ fontSize: 10, fill: '#6b7d8f' }} interval="preserveStartEnd" axisLine={false} tickLine={false} />
        <YAxis tick={{ fontSize: 10, fill: '#6b7d8f' }} unit="°C" width={52} axisLine={false} tickLine={false} />
        <Tooltip
          contentStyle={{
            borderRadius: 10,
            border: '1px solid #e3eef6',
            boxShadow: '0 6px 18px rgba(13,43,69,.12)',
            fontSize: 12,
          }}
          formatter={(value) => [`${value}°C`, 'Temperatura']}
        />
        <ReferenceLine y={maxTemp} stroke="#c0392b" strokeDasharray="4 4" strokeOpacity={0.7} />
        <ReferenceLine y={minTemp} stroke="#2980b9" strokeDasharray="4 4" strokeOpacity={0.7} />
        <Area
          type="monotone"
          dataKey="temperature"
          stroke="none"
          fill="url(#tempFill)"
          connectNulls={false}
        />
        <Line
          type="monotone"
          dataKey="temperature"
          stroke={NAVY}
          strokeWidth={2}
          dot={false}
          activeDot={{ r: 3 }}
          connectNulls={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}