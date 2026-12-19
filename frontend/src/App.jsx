import { Navigate, Route, Routes } from 'react-router-dom'
import { Splash } from './shared/ui'
import PersonPicker from './family/PersonPicker.jsx'
import FamilyApp from './family/FamilyApp.jsx'
import ElderPage from './elder/ElderPage.jsx'
import EmergencyPage from './public/EmergencyPage.jsx'
import DoctorPage from './public/DoctorPage.jsx'

export default function App() {
  return (
    <>
    <Splash />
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
