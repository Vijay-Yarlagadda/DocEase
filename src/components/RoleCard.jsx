import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { ArrowRight, Check } from 'lucide-react'

const RoleCard = ({ icon: Icon, title, description, features, iconBg = 'bg-primary', delay = 0 }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.45, delay }}
      className="card flex flex-col h-full"
    >
      <div className={`inline-flex self-start p-3 rounded-lg ${iconBg} text-white mb-5`}>
        <Icon className="w-6 h-6" />
      </div>

      <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
        {title}
      </h3>

      <p className="text-sm text-slate-600 dark:text-slate-300 mb-5 leading-relaxed">
        {description}
      </p>

      <ul className="space-y-2.5 mb-6 flex-1">
        {features.map((feature, index) => (
          <li key={index} className="flex items-start gap-2.5">
            <Check className="w-4 h-4 text-primary dark:text-teal-400 shrink-0 mt-0.5" />
            <span className="text-sm text-slate-600 dark:text-slate-400">{feature}</span>
          </li>
        ))}
      </ul>

      <Link
        to="/about"
        className="inline-flex items-center text-sm text-primary dark:text-teal-400 font-semibold hover:text-primary-dark dark:hover:text-teal-300 transition-colors"
      >
        Learn More
        <ArrowRight className="ml-1.5 w-4 h-4" />
      </Link>
    </motion.div>
  )
}

export default RoleCard
