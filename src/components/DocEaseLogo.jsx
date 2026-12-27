import { Link } from 'react-router-dom'
import { Stethoscope } from 'lucide-react'

const DocEaseLogo = ({ collapsed = false, to = '/' }) => {
  return (
    <Link to={to} className="flex items-center space-x-2.5 group flex-shrink-0">
      <div className="p-2 rounded-lg bg-primary text-white">
        <Stethoscope className="w-5 h-5" />
      </div>
      {!collapsed && (
        <span className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
          Doc<span className="text-primary dark:text-teal-400">Ease</span>
        </span>
      )}
    </Link>
  )
}

export default DocEaseLogo
