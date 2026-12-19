import React, { Suspense, lazy } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import ElderMode from './elder/ElderMode'

// Lazy load other routes (built by Harshavi/Aditya)
const FamilyApp = lazy(() => import('./family/FamilyApp').catch(() => null))
const EmergencyPage = lazy(() => import('./public/EmergencyPage').catch(() => null))
const DoctorPage = lazy(() => import('./public/DoctorPage').catch(() => null))
const PersonPicker = lazy(() => import('./PersonPicker').catch(() => null))

function LoadingFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-saaya-50">
      <div className="text-center">
        <div className="w-12 h-12 border-4 border-saaya-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
        <p className="text-saaya-600">Loading Saaya...</p>
      </div>
    </div>
  )
}

export default function App() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <Routes>
        {/* Person picker - entry point */}
        <Route path="/" element={<PersonPicker />} />
        
        {/* Elder Mode - Tanishka */}
        <Route path="/elder" element={<ElderMode />} />
        
        {/* Family App - Harshavi */}
        <Route path="/family/*" element={<FamilyApp />} />
        
        {/* Public pages - Tanishka */}
        <Route path="/emergency/:elderId" element={<EmergencyPage />} />
        <Route path="/doctor/:token" element={<DoctorPage />} />
        
        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}