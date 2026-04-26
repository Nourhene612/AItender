'use client'
import { ChevronDown } from 'lucide-react'

export default function Topbar(): React.ReactElement {
  return (
    <header className="h-[58px] bg-white border-b border-[var(--cream-3)] px-8 sticky top-0 z-20 flex items-center justify-between rounded-b-2xl shadow-card">
      {/* Left */}
      <div>
        <h1 className="font-heading text-[18px] font-bold text-[var(--navy)]">
          Vue d'ensemble
        </h1>
      </div>

      {/* Right */}
      <div className="flex items-center gap-4">
        {/* Period Selector */}
        <button
          className="flex items-center gap-1.5 px-3 py-1.5 border border-[var(--cream-3)] bg-white hover:bg-[var(--cream)] rounded-lg transition-colors"
          aria-label="Changer la période"
        >
          <span className="text-xs font-semibold text-[var(--navy)]">T1 2026</span>
          <ChevronDown size={14} className="text-[var(--text-3)]" />
        </button>
      </div>
    </header>
  )
}
