const stats = [
  { value: 'AI', label: 'Financial Assistant' },
  { value: 'Smart', label: 'Transaction Categorization' },
  { value: 'Live', label: 'Analytics Dashboard' },
  { value: 'Auto', label: 'Subscription Detection' },
  { value: 'Secure', label: 'Google Authentication' },
  { value: 'PDF/Excel', label: 'Report Export' },
]

export default function StatsBar() {
  return <dl className="metric-strip">{stats.map(stat => <div key={stat.value}><dt>{stat.value}</dt><dd>{stat.label}</dd></div>)}</dl>
}
