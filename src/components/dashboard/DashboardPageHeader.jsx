import { motion } from 'framer-motion'

const roleBadge = {
  admin: 'bg-slate-800 text-white dark:bg-slate-700',
  doctor: 'bg-sky-700 text-white',
  patient: 'bg-teal-700 text-white',
  superadmin: 'bg-slate-900 text-amber-300 border border-amber-500/40',
}

const DashboardPageHeader = ({ title, subtitle, role, action }) => {
  const badgeClass = roleBadge[role] || roleBadge.admin

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8"
    >
      <div>
        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold ${badgeClass} mb-2.5 capitalize`}>
          {role === 'admin' ? 'Hospital Portal' : `${role} Portal`}
        </span>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white mb-1">
          {title}
        </h1>
        <p className="text-slate-600 dark:text-slate-400 text-sm sm:text-base">
          {subtitle}
        </p>
      </div>
      {action && <div className="flex-shrink-0">{action}</div>}
    </motion.div>
  )
}

export default DashboardPageHeader
