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

const StatCard = ({ icon: Icon, label, value, change, gradient, iconBg, delay = 0, onClick }) => {
  const bg = iconBg || iconBgMap(gradient)
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay }}
      className={`dashboard-card group ${onClick ? 'cursor-pointer hover:border-slate-300 dark:hover:border-slate-700 transition-colors' : ''}`}
      onClick={onClick}
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-1">{label}</p>
          <p className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">{value}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{change}</p>
        </div>
        <div className={`p-3 rounded-lg ${bg} text-white`}>
          <Icon className="w-6 h-6" />
        </div>
      </div>
    </motion.div>
  )
}

export default StatCard
