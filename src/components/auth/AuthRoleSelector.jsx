import { motion } from 'framer-motion'
import { Check } from 'lucide-react'

const roleAccent = {
  admin: {
    border: 'border-slate-700',
    borderDark: 'dark:border-slate-400',
    bg: 'bg-slate-100 dark:bg-slate-800',
    bgHover: 'hover:bg-slate-100 dark:hover:bg-slate-800/70',
    iconBg: 'bg-slate-800 dark:bg-slate-200 dark:text-slate-900',
    checkBg: 'bg-slate-800 dark:bg-slate-200 dark:text-slate-900',
    text: 'text-slate-800 dark:text-slate-200',
    textLabel: 'text-slate-900 dark:text-white',
    textDesc: 'text-slate-600 dark:text-slate-300',
    unselectedBg: 'bg-white dark:bg-slate-950',
    unselectedBorder: 'border-slate-200 dark:border-slate-800',
    unselectedText: 'text-slate-700 dark:text-slate-300',
    unselectedDesc: 'text-slate-500 dark:text-slate-400',
    dot: 'bg-slate-700 dark:bg-slate-300',
  },
  doctor: {
    border: 'border-sky-600',
    borderDark: 'dark:border-sky-500',
    bg: 'bg-sky-50 dark:bg-sky-950/40',
    bgHover: 'hover:bg-slate-50 dark:hover:bg-slate-800/60',
    iconBg: 'bg-sky-700 text-white',
    checkBg: 'bg-sky-700 text-white',
    text: 'text-sky-700 dark:text-sky-300',
    textLabel: 'text-slate-900 dark:text-white',
    textDesc: 'text-slate-600 dark:text-sky-200',
    unselectedBg: 'bg-white dark:bg-slate-950',
    unselectedBorder: 'border-slate-200 dark:border-slate-800',
    unselectedText: 'text-slate-700 dark:text-slate-300',
    unselectedDesc: 'text-slate-500 dark:text-slate-400',
    dot: 'bg-sky-600',
  },
  patient: {
    border: 'border-teal-700',
    borderDark: 'dark:border-teal-500',
    bg: 'bg-teal-50 dark:bg-teal-950/40',
    bgHover: 'hover:bg-slate-50 dark:hover:bg-slate-800/60',
    iconBg: 'bg-teal-700 text-white',
    checkBg: 'bg-teal-700 text-white',
    text: 'text-teal-700 dark:text-teal-300',
    textLabel: 'text-slate-900 dark:text-white',
    textDesc: 'text-slate-600 dark:text-teal-200',
    unselectedBg: 'bg-white dark:bg-slate-950',
    unselectedBorder: 'border-slate-200 dark:border-slate-800',
    unselectedText: 'text-slate-700 dark:text-slate-300',
    unselectedDesc: 'text-slate-500 dark:text-slate-400',
    dot: 'bg-teal-600',
  },
}

const AuthRoleSelector = ({ roles, selectedRole, onSelect, columns = 3 }) => {
  const gridClass =
    columns === 2
      ? 'grid-cols-1 sm:grid-cols-2'
      : 'grid-cols-1 sm:grid-cols-3'

  return (
    <div className={`grid ${gridClass} gap-3`}>
      {roles.map((role) => {
        const Icon = role.icon
        const isSelected = selectedRole === role.id
        const accent = roleAccent[role.id] || roleAccent.admin

        return (
          <motion.button
            key={role.id}
            type="button"
            onClick={() => onSelect(role.id)}
            whileTap={{ scale: 0.98 }}
            aria-pressed={isSelected}
            className={`relative p-4 rounded-xl border-2 text-left transition-colors duration-150 ${
              isSelected
                ? `${accent.border} ${accent.borderDark} ${accent.bg}`
                : `${accent.unselectedBorder} ${accent.unselectedBg} hover:border-slate-300 dark:hover:border-slate-700 ${accent.bgHover}`
            }`}
          >
            {isSelected && (
              <span className={`absolute top-2.5 right-2.5 flex items-center justify-center w-5 h-5 rounded-full ${accent.checkBg}`}>
                <Check className="w-3 h-3" strokeWidth={3} />
              </span>
            )}

            <div className="flex flex-col items-center text-center gap-2.5">
              <span
                className={`inline-flex items-center justify-center w-11 h-11 rounded-lg transition-colors duration-150 ${
                  isSelected
                    ? accent.iconBg
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
              </span>

              <div>
                <p className={`font-semibold text-sm ${isSelected ? accent.textLabel : accent.unselectedText}`}>
                  {role.label}
                </p>
                <p className={`text-xs mt-0.5 ${isSelected ? accent.textDesc : accent.unselectedDesc}`}>
                  {role.description}
                </p>
              </div>
            </div>
          </motion.button>
        )
      })}
    </div>
  )
}

export default AuthRoleSelector
