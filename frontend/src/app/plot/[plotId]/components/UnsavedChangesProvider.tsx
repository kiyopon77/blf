"use client"

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react"

type Editor = { id: string; label: string; dirty: boolean; save: () => Promise<boolean>; discard: () => void }
type PendingAction = { run: () => void; label: string }
type GuardContext = {
  requestEdit: (id: string, open: () => void) => void
  registerEditor: (editor: Editor) => void
  clearEditor: (id: string) => void
}

const Context = createContext<GuardContext | null>(null)

export function UnsavedChangesProvider({ children }: { children: React.ReactNode }) {
  const editor = useRef<Editor | null>(null)
  const bypassClick = useRef(false)
  const guardPushed = useRef(false)
  const [pending, setPending] = useState<PendingAction | null>(null)
  const [saving, setSaving] = useState(false)

  const registerEditor = useCallback((next: Editor) => { editor.current = next }, [])
  const clearEditor = useCallback((id: string) => { if (editor.current?.id === id) editor.current = null }, [])
  const requestEdit = useCallback((id: string, open: () => void) => {
    const current = editor.current
    if (!current || current.id === id) return open()
    if (!current.dirty) { current.discard(); editor.current = null; return open() }
    setPending({ run: open, label: current.label })
  }, [])

  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (!editor.current?.dirty) return
      event.preventDefault()
      event.returnValue = ""
    }
    const click = (event: MouseEvent) => {
      const button = (event.target as HTMLElement | null)?.closest("button") as HTMLButtonElement | null
      const editSection = button?.closest<HTMLElement>("[data-edit-section]")
      const buttonText = button?.textContent?.trim().toLowerCase()
      const isEditTrigger = button?.hasAttribute("data-edit-trigger") || buttonText === "edit" || buttonText === "add" || buttonText === "start sale / hold"
      if (button && isEditTrigger && editSection && !bypassClick.current) {
        const id = editSection.dataset.editSection as string
        const current = editor.current
        if (current?.dirty && current.id !== id) {
          event.preventDefault(); event.stopPropagation()
          setPending({ run: () => { bypassClick.current = true; button.click(); bypassClick.current = false }, label: current.label })
          return
        }
      }
      const isCancel = button?.hasAttribute("data-cancel-section") || buttonText === "cancel"
      const isSave = button?.hasAttribute("data-save-section") || buttonText === "save" || buttonText === "create sale"
      if (isCancel && editSection && editor.current?.id === editSection.dataset.editSection) {
        editor.current = null
        if (guardPushed.current) { guardPushed.current = false; window.history.back() }
      } else if (isSave && editSection && editor.current?.id === editSection.dataset.editSection) {
        const savedButton = button
        let attempts = 0
        const timer = window.setInterval(() => {
          attempts += 1
          if (!document.contains(savedButton)) {
            window.clearInterval(timer)
            editor.current = null
            if (guardPushed.current) { guardPushed.current = false; window.history.back() }
          } else if (attempts >= 100) window.clearInterval(timer)
        }, 100)
      }
      const anchor = (event.target as HTMLElement | null)?.closest("a[href]") as HTMLAnchorElement | null
      if (!anchor || !editor.current?.dirty || anchor.target === "_blank" || event.ctrlKey || event.metaKey || event.shiftKey) return
      const target = new URL(anchor.href, window.location.href)
      if (target.href === window.location.href) return
      event.preventDefault()
      setPending({ run: () => window.location.assign(target.href), label: editor.current?.label ?? "section" })
    }
    const markDirty = (event: Event) => {
      const section = (event.target as HTMLElement | null)?.closest<HTMLElement>("[data-edit-section]")
      if (!section) return
      const id = section.dataset.editSection as string
      const label = section.dataset.editLabel || "this section"
      const sectionButtons = Array.from(section.querySelectorAll<HTMLButtonElement>("button"))
      const saveButton = section.querySelector<HTMLButtonElement>("[data-save-section]") ?? sectionButtons.find((button) => ["save", "create sale"].includes(button.textContent?.trim().toLowerCase() ?? ""))
      const cancelButton = section.querySelector<HTMLButtonElement>("[data-cancel-section]") ?? sectionButtons.find((button) => button.textContent?.trim().toLowerCase() === "cancel")
      editor.current = { id, label, dirty: true, save: async () => {
        if (!saveButton) return false
        saveButton.click()
        for (let attempt = 0; attempt < 50; attempt += 1) {
          await new Promise((resolve) => window.setTimeout(resolve, 100))
          if (!document.contains(saveButton)) return true
        }
        return false
      }, discard: () => cancelButton?.click() }
      if (!guardPushed.current) { window.history.pushState({ unsavedChangesGuard: true }, "", window.location.href); guardPushed.current = true }
    }
    const popState = () => {
      if (!editor.current?.dirty) return
      window.history.pushState({ unsavedChangesGuard: true }, "", window.location.href)
      guardPushed.current = true
      setPending({ run: () => { editor.current = null; guardPushed.current = false; window.history.go(-2) }, label: editor.current.label })
    }
    window.addEventListener("beforeunload", beforeUnload)
    document.addEventListener("click", click, true)
    document.addEventListener("input", markDirty, true)
    document.addEventListener("change", markDirty, true)
    window.addEventListener("popstate", popState)
    return () => { window.removeEventListener("beforeunload", beforeUnload); window.removeEventListener("popstate", popState); document.removeEventListener("click", click, true); document.removeEventListener("input", markDirty, true); document.removeEventListener("change", markDirty, true) }
  }, [])

  const continueAfter = (action: PendingAction) => { editor.current = null; setPending(null); action.run() }
  return <Context.Provider value={{ requestEdit, registerEditor, clearEditor }}>{children}{pending && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"><div role="dialog" aria-modal="true" className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl"><h2 className="text-lg font-bold">Unsaved changes</h2><p className="mt-2 text-sm text-gray-600">You changed {pending.label}. Save those changes before continuing?</p><div className="mt-6 flex flex-wrap justify-end gap-2"><button onClick={() => setPending(null)} disabled={saving} className="rounded-lg border px-4 py-2 text-sm font-semibold">Keep editing</button><button onClick={() => { editor.current?.discard(); continueAfter(pending) }} disabled={saving} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700">Ignore changes</button><button onClick={async () => { const current = editor.current; if (!current) return continueAfter(pending); setSaving(true); const saved = await current.save(); setSaving(false); if (saved) continueAfter(pending) }} disabled={saving} className="rounded-lg bg-black px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? "Saving…" : "Save and continue"}</button></div></div></div>}</Context.Provider>
}

export function useUnsavedEditor() {
  const value = useContext(Context)
  if (!value) throw new Error("useUnsavedEditor must be used inside UnsavedChangesProvider")
  return value
}
