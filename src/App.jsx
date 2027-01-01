import { Routes, Route, useLocation, Navigate } from 'react-router-dom'
import { useState, useEffect, useContext } from 'react'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import AiChatbotWidget from './components/AiChatbotWidget'
import DashboardLayout from './layouts/DashboardLayout'
import Home from './pages/Home'
import About from './pages/About'
import Contact from './pages/Contact'
import PrivacyPolicy from './pages/PrivacyPolicy'
import TermsOfService from './pages/TermsOfService'
import Login from './pages/Login'
import Signup from './pages/Signup'
import AdminDashboard from './pages/dashboards/AdminDashboard'
import AdminHospitals from './pages/admin/AdminHospitals'
import AdminDoctors from './pages/admin/AdminDoctors'
import AdminAppointments from './pages/admin/AdminAppointments'
import AdminUsers from './pages/admin/AdminUsers'
import AdminAnalytics from './pages/admin/AdminAnalytics'
import AdminSettings from './pages/admin/AdminSettings'
import DoctorDashboard from './pages/dashboards/DoctorDashboard'
import PatientDashboard from './pages/dashboards/PatientDashboard'
import DoctorChangePassword from './pages/DoctorChangePassword'
import PatientDocuments from './pages/patient/PatientDocuments'
import PatientTimeline from './pages/patient/PatientTimeline'
import PatientProgress from './pages/patient/PatientProgress'
import PatientHospitals from './pages/patient/PatientHospitals'
import PatientAppointments from './pages/patient/PatientAppointments'
import AppointmentDetails from './pages/patient/AppointmentDetails'
import DoctorAppointments from './pages/doctor/DoctorAppointments'
import DoctorAppointmentDetails from './pages/doctor/DoctorAppointmentDetails'
import DoctorSchedule from './pages/doctor/DoctorSchedule'
import DoctorPatients from './pages/doctor/DoctorPatients'
import DoctorRecords from './pages/doctor/DoctorRecords'
import SuperAdminDashboard from './pages/super-admin/SuperAdminDashboard'
import SuperAdminVerification from './pages/super-admin/SuperAdminVerification'
import SuperAdminHospitals from './pages/super-admin/SuperAdminHospitals'
import SuperAdminAnalytics from './pages/super-admin/SuperAdminAnalytics'
import SuperAdminSettings from './pages/super-admin/SuperAdminSettings'
import { ProtectedRoute } from './components/ProtectedRoute'
import { AuthContext } from './context/AuthContext'

function App() {
  const [darkMode, setDarkMode] = useState(false)
  const { user } = useContext(AuthContext)
  const location = useLocation()

  useEffect(() => {
    // Check for saved theme preference or default to light mode
    const savedTheme = localStorage.getItem('theme')
    if (savedTheme === 'dark') {
      setDarkMode(true)
      document.documentElement.classList.add('dark')
    }
  }, [])

  const toggleDarkMode = () => {
    const newMode = !darkMode
    setDarkMode(newMode)
    if (newMode) {
      document.documentElement.classList.add('dark')
      localStorage.setItem('theme', 'dark')
    } else {
      document.documentElement.classList.remove('dark')
      localStorage.setItem('theme', 'light')
    }
  }

  // Reset scroll position to top on SPA route transitions
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [location.pathname])

  // determine if current route is part of a dashboard
  const isDashboardRoute = location.pathname.startsWith('/admin') || 
                           location.pathname.startsWith('/doctor') || 
                           location.pathname.startsWith('/patient') || 
                           location.pathname.startsWith('/super-admin')
  const showNavbar = !isDashboardRoute
  const showFooter = !isDashboardRoute

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden">
      {showNavbar && (
        <Navbar
          darkMode={darkMode}
          toggleDarkMode={toggleDarkMode}
          user={user}
        />
      )}
      <Routes>
        {/* Public routes */}
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/privacy" element={<PrivacyPolicy />} />
        <Route path="/terms" element={<TermsOfService />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signin" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/doctor/change-password" element={<DoctorChangePassword />} />
        
        {/* Dashboard routes - using DashboardLayout */}
        <Route path="/admin" element={<ProtectedRoute roles={['admin']}><DashboardLayout darkMode={darkMode} toggleDarkMode={toggleDarkMode} /></ProtectedRoute>}>
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="hospitals" element={<AdminHospitals />} />
          <Route path="doctors" element={<AdminDoctors />} />
          <Route path="add-doctor" element={<AdminDoctors />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="appointments" element={<AdminAppointments />} />
          <Route path="analytics" element={<AdminAnalytics />} />
          <Route path="settings" element={<AdminSettings />} />
        </Route>

        <Route path="/doctor" element={<ProtectedRoute roles={['doctor']}><DashboardLayout darkMode={darkMode} toggleDarkMode={toggleDarkMode} /></ProtectedRoute>}>
          <Route path="dashboard" element={<DoctorDashboard />} />
          <Route path="appointments" element={<DoctorAppointments />} />
          <Route path="appointments/:appointmentId" element={<DoctorAppointmentDetails />} />
          <Route path="schedule" element={<DoctorSchedule />} />
          <Route path="patients" element={<DoctorPatients />} />
          <Route path="records" element={<DoctorRecords />} />
        </Route>

        <Route path="/patient" element={<ProtectedRoute roles={['patient']}><DashboardLayout darkMode={darkMode} toggleDarkMode={toggleDarkMode} /></ProtectedRoute>}>
          <Route path="dashboard" element={<PatientDashboard />} />
          <Route path="hospitals" element={<PatientHospitals />} />
          <Route path="appointments" element={<PatientAppointments />} />
          <Route path="appointments/:appointmentId" element={<AppointmentDetails />} />
          <Route path="documents" element={<PatientDocuments />} />
          <Route path="timeline" element={<PatientTimeline />} />
          <Route path="progress" element={<PatientProgress />} />
        </Route>

        <Route path="/super-admin" element={<ProtectedRoute roles={['superadmin']}><DashboardLayout darkMode={darkMode} toggleDarkMode={toggleDarkMode} /></ProtectedRoute>}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<SuperAdminDashboard />} />
          <Route path="verification" element={<SuperAdminVerification />} />
          <Route path="hospitals" element={<SuperAdminHospitals />} />
          <Route path="analytics" element={<SuperAdminAnalytics />} />
          <Route path="settings" element={<SuperAdminSettings />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {showFooter && <Footer />}
      <AiChatbotWidget />
    </div>
  )
}

export default App

