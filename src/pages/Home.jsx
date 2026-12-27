import { motion } from 'framer-motion'
import HeroSection from '../components/HeroSection'
import RoleCard from '../components/RoleCard'
import { Shield, UserCheck, Users, ArrowRight } from 'lucide-react'
import { Link, Navigate } from 'react-router-dom'
import { AuthContext } from '../context/AuthContext'
import { useContext } from 'react'

const Home = () => {
  const { user } = useContext(AuthContext)

  if (user) {
    if (user.role === 'superadmin') return <Navigate to="/super-admin/dashboard" replace />
    if (user.role) return <Navigate to={`/${user.role}/dashboard`} replace />
  }

  const roles = [
    {
      icon: Users,
      title: 'Patient Health Vault',
      description: 'Upload medical records, get automated document classification and plain-language summaries, and share only with doctors you approve.',
      features: [
        'Appointment booking & tracking',
        'AI-indexed medical records',
        'Per-doctor consent & revoke',
        'Chronological health timeline'
      ],
      iconBg: 'bg-teal-700',
    },
    {
      icon: UserCheck,
      title: 'Doctor Studio',
      description: 'Review authorized patient records, read AI-extracted summaries before visits, and issue structured digital consultation reports.',
      features: [
        'Appointment approval workflow',
        'Authorized record review',
        'Digital prescriptions & reports',
        'Schedule & leave management'
      ],
      iconBg: 'bg-sky-700',
    },
    {
      icon: Shield,
      title: 'Care Provider Registry',
      description: 'Hospitals submit verification credentials, onboard their physicians, and coordinate scheduling without accessing private patient files.',
      features: [
        'Verified hospital onboarding',
        'Doctor account provisioning',
        'Appointment overview',
        'Strict privacy separation'
      ],
      iconBg: 'bg-slate-800',
    },
  ]

  return (
    <div>
      <HeroSection />

      {/* Features Section */}
      <section className="py-20 bg-white dark:bg-slate-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.45 }}
            className="text-center mb-14"
          >
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white mb-3">
              Built Around Privacy &amp; Clarity
            </h2>
            <p className="text-base text-slate-600 dark:text-slate-300 max-w-2xl mx-auto">
              Dedicated workspaces for patients, doctors, and verified care providers — each seeing only what they are authorized to access.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {roles.map((role, index) => (
              <RoleCard
                key={role.title}
                {...role}
                delay={index * 0.08}
              />
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-slate-900 dark:bg-slate-950 border-t border-slate-800">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.45 }}
          >
            <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">
              Ready to take control of your medical records?
            </h2>
            <p className="text-base sm:text-lg text-slate-300 mb-8 max-w-2xl mx-auto">
              Create your DocEase account to book verified doctors and organize your health vault in one secure place.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                to="/signup"
                className="inline-flex items-center px-7 py-3 rounded-lg font-semibold text-white bg-primary hover:bg-primary-dark transition-colors"
              >
                Create Account
                <ArrowRight className="ml-2 w-4 h-4" />
              </Link>
              <Link
                to="/contact"
                className="inline-flex items-center px-7 py-3 rounded-lg font-semibold text-slate-200 border border-slate-600 hover:bg-slate-800 transition-colors"
              >
                Contact Us
              </Link>
            </div>
          </motion.div>
        </div>
      </section>
    </div>
  )
}

export default Home
