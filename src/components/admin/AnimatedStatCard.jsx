import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'

const iconBgMap = (gradient = '') => {
  if (gradient.includes('blue')) return 'bg-sky-700'
  if (gradient.includes('cyan')) return 'bg-sky-700'
  if (gradient.includes('purple') || gradient.includes('fuchsia') || gradient.includes('pink')) return 'bg-slate-800'
  if (gradient.includes('emerald')) return 'bg-emerald-700'
  if (gradient.includes('orange') || gradient.includes('amber')) return 'bg-amber-600'
  if (gradient.includes('rose') || gradient.includes('red')) return 'bg-rose-600'
  return 'bg-teal-700'
}

const AnimatedStatCard = ({ icon: Icon, label, value, change, gradient, iconBg, delay = 0, loading = false, onClick }) => {
  const [displayValue, setDisplayValue] = useState(0)
  const numericValue = typeof value === 'number' ? value : parseInt(value, 10) || 0
  const bg = iconBg || iconBgMap(gradient)

  useEffect(() => {
    if (loading) return
    let start = 0
    const duration = 600
    const step = Math.max(1, Math.ceil(numericValue / (duration / 16)))
    const timer = setInterval(() => {
      start += step
      if (start >= numericValue) {
        setDisplayValue(numericValue)
        clearInterval(timer)
      } else {
        setDisplayValue(start)
      }
    }, 16)
    return () => clearInterval(timer)
  }, [numericValue, loading])

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay }}
      className={`dashboard-card group ${onClick && !loading ? 'cursor-pointer hover:border-slate-300 dark:hover:border-slate-700 transition-colors' : ''}`}
      onClick={!loading ? onClick : undefined}
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-1">{label}</p>
          <p className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
            {loading ? '—' : displayValue.toLocaleString()}
          </p>
          {change && <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{change}</p>}
        </div>
        <div className={`p-3 rounded-lg ${bg} text-white`}>
          <Icon className="w-6 h-6" />
        </div>
      </div>
    </motion.div>
  )
}

export default AnimatedStatCard
