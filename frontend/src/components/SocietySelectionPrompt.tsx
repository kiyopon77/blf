"use client"

import { Building2 } from "lucide-react"
import SocietySelector from "@/components/SocietySelector"

export default function SocietySelectionPrompt({ pageName }: { pageName: string }) {
  return <div className="flex min-h-[calc(100vh-9rem)] items-center justify-center p-4">
    <section role="dialog" aria-labelledby="society-prompt-title" className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-7 text-center shadow-xl">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#D4A22A]/15 text-[#9a7118]"><Building2 size={24} /></span>
      <h1 id="society-prompt-title" className="mt-4 text-xl font-bold text-gray-950">Select a society</h1>
      <p className="mt-2 text-sm text-gray-500">Choose the society you want to open in {pageName}.</p>
      <div className="mt-6 flex justify-center text-left"><SocietySelector /></div>
    </section>
  </div>
}
