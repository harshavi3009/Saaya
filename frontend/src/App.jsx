import { Navigate, Route, Routes } from 'react-router-dom'
import { Splash } from './shared/ui'
import { USE_MOCK } from './shared/api.js'
import PersonPicker from './family/PersonPicker.jsx'
import FamilyApp from './family/FamilyApp.jsx'
import ElderPage from './elder/ElderPage.jsx'
import EmergencyPage from './public/EmergencyPage.jsx'
import DoctorPage from './public/DoctorPage.jsx'

export default function App() {
  return (
    <>
    <Splash />
    {USE_MOCK && (
      <div className="fixed top-0 inset-x-0 z-[70] bg-warn text-white text-center text-xs font-bold py-1 pointer-events-none">
        Mock mode: fake data, not the real server (use npm run dev:live)
      </div>
    )}
    <Routes>
      <Route path="/" element={<PersonPicker />} />
      <Route path="/family/*" element={<FamilyApp />} />
      <Route path="/elder" element={<ElderPage />} />
      <Route path="/emergency/:elderId" element={<EmergencyPage />} />
      <Route path="/doctor/:token" element={<DoctorPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </>
  )
}
