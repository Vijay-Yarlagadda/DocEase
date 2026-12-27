export const getDisplayName = (user) => {
  if (!user) return 'User'
  if (user.role === 'superadmin') return 'DocEase'

  let name = ''
  if (user.name?.trim()) name = user.name.trim()
  else if (user.fullName?.trim()) name = user.fullName.trim()
  else {
    const email = user.email || user.mail
    if (email) name = email.split('@')[0]
  }

  if (!name) name = 'User'

  if (user.role === 'doctor') {
    return formatDoctorName(name)
  }

  return name
}

export const getUserEmail = (user) => user?.email || user?.mail || ''

export const formatDoctorName = (name) => {
  if (!name) return '—'
  const trimmed = name.trim()
  const nameWithoutDr = trimmed.replace(/^(dr\.?\s*)+/gi, '').trim()
  return `Dr. ${nameWithoutDr}`
}

export const getInitials = (user) => {
  const name = getDisplayName(user)
  return name
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

export const roleStyles = {
  admin: {
    label: 'Hospital Admin',
    badge: 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700',
    solidBg: 'bg-slate-800',
    gradient: 'bg-slate-800',
    ring: 'ring-slate-300 dark:ring-slate-600',
  },
  doctor: {
    label: 'Doctor',
    badge: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
    solidBg: 'bg-sky-700',
    gradient: 'bg-sky-700',
    ring: 'ring-sky-300 dark:ring-sky-700',
  },
  superadmin: {
    label: 'Super Admin',
    badge: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
    solidBg: 'bg-slate-900',
    gradient: 'bg-slate-900',
    ring: 'ring-amber-400/50',
  },
  patient: {
    label: 'Patient',
    badge: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800',
    solidBg: 'bg-teal-700',
    gradient: 'bg-teal-700',
    ring: 'ring-teal-300 dark:ring-teal-700',
  },
}

export const getRoleStyle = (role) => roleStyles[role] || roleStyles.patient
