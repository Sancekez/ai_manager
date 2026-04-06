import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceArea,
} from 'recharts';
import styles from './HourlyChart.module.css';

interface HourlyData {
  hour: number;
  bot: number;
  human: number;
}

interface HourlyChartProps {
  data: HourlyData[];
}

export function HourlyChart({ data }: HourlyChartProps) {
  const chartData = data.map((d) => ({
    ...d,
    name: `${d.hour}:00`,
  }));

  return (
    <div className={styles.wrapper}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
          <ReferenceArea x1="21:00" x2="23:00" fill="#f3f4f6" fillOpacity={0.8} />
          <ReferenceArea x1="0:00" x2="9:00" fill="#f3f4f6" fillOpacity={0.8} />
          <XAxis dataKey="name" tick={{ fontSize: 11 }} />
          <YAxis tick={{ fontSize: 11 }} />
          <Tooltip
            contentStyle={{
              border: '1px solid #e5e7eb',
              borderRadius: '6px',
              fontSize: '13px',
            }}
          />
          <Bar dataKey="bot" stackId="a" fill="#2563eb" name="Bot" />
          <Bar dataKey="human" stackId="a" fill="#e5e7eb" name="Human" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
