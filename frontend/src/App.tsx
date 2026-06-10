import { Routes, Route, NavLink, useLocation } from 'react-router-dom'
import { Upload, BarChart2, Play } from 'lucide-react'
import Screen1Upload from './screens/Screen1Upload'
import Screen2Comparison from './screens/Screen2Comparison'
import Screen3Review from './screens/Screen3Review'

const NAV = [
  { to: '/', icon: Upload, label: 'Upload' },
  { to: '/compare', icon: BarChart2, label: 'Compare' },
  { to: '/review', icon: Play, label: 'Review' },
]

export default function App() {
  return (
    <div className="min-h-screen flex flex-col">
      {/* Top nav */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <span className="text-2xl">🎬</span>
              <div>
                <p className="font-semibold text-gray-900 leading-tight">AI Builder Evaluator</p>
                <p className="text-xs text-gray-500">KPMG AI Builder Assessment</p>
              </div>
            </div>
            <nav className="flex items-center gap-1">
              {NAV.map(({ to, icon: Icon, label }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={to === '/'}
                  className={({ isActive }) =>
                    `flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-brand-50 text-brand-700'
                        : 'text-gray-600 hover:bg-gray-100'
                    }`
                  }
                >
                  <Icon size={16} />
                  {label}
                </NavLink>
              ))}
            </nav>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Routes>
          <Route path="/" element={<Screen1Upload />} />
          <Route path="/compare" element={<Screen2Comparison />} />
          <Route path="/review" element={<Screen3Review />} />
          <Route path="/review/:candidateId" element={<Screen3Review />} />
        </Routes>
      </main>
    </div>
  )
}
