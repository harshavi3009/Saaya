import React from 'react'
import { Link } from 'react-router-dom'

const PEOPLE = [
  { id: 'ma', name: 'Ma (Sunita, 72)', role: 'elder', icon: '👵', route: '/elder', color: 'bg-saaya-500' },
  { id: 'rohan', name: 'Rohan (Lead)', role: 'lead', icon: '👨', route: '/family', color: 'bg-blue-500' },
  { id: 'priya', name: 'Priya (Caregiver)', role: 'caregiver', icon: '👩', route: '/family', color: 'bg-green-500' },
  { id: 'amit', name: 'Amit (Caregiver)', role: 'caregiver', icon: '👨', route: '/family', color: 'bg-purple-500' },
  { id: 'meena', name: 'Meena (Helper)', role: 'helper', icon: '🧹', route: '/family', color: 'bg-orange-500' },
]

export default function PersonPicker() {
  return (
    <div className="min-h-screen bg-saaya-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="w-24 h-24 mx-auto mb-4 bg-saaya-500 rounded-2xl flex items-center justify-center">
            <span className="text-4xl">🌿</span>
          </div>
          <h1 className="text-3xl font-bold text-saaya-800">Saaya</h1>
          <p className="text-saaya-500 mt-1">Always with Ma, even when we can't be</p>
        </div>

        {/* Person Cards */}
        <div className="space-y-3">
          {PEOPLE.map((person) => (
            <Link
              key={person.id}
              to={person.route}
              className="block bg-white rounded-2xl p-4 shadow-sm border border-saaya-200 hover:shadow-md hover:border-saaya-300 transition-all"
            >
              <div className="flex items-center gap-4">
                <div className={`w-14 h-14 rounded-xl flex items-center justify-center text-2xl ${person.color}`}>
                  {person.icon}
                </div>
                <div className="flex-1">
                  <p className="font-semibold text-saaya-900">{person.name}</p>
                  <p className="text-sm text-saaya-500 capitalize">{person.role}</p>
                </div>
                <svg className="w-6 h-6 text-saaya-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </div>
            </Link>
          ))}
        </div>

        {/* QR Code placeholder */}
        <div className="mt-8 p-4 bg-white rounded-2xl border border-saaya-200 text-center">
          <p className="text-sm text-saaya-600 mb-2">Scan for Emergency Info</p>
          <div className="w-32 h-32 mx-auto bg-saaya-100 rounded-xl flex items-center justify-center">
            <span className="text-4xl">📱</span>
          </div>
          <p className="text-xs text-saaya-400 mt-2">QR Code (Emergency Page)</p>
        </div>
      </div>
    </div>
  )
}