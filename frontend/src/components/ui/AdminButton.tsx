// components/ui/AdminButton.tsx
"use client"
import { ReactNode, useTransition } from "react"
import { ThreeDot } from "react-loading-indicators"

// handles admin button functionality
const AdminButton = ({
  children,
  onClick,
  icon,
  type = "button",
  disabled = false,
  isLoading = false,
}: {
  children: ReactNode
  onClick?: () => void
  icon?: ReactNode
  type?: "button" | "submit"
  disabled?: boolean
  isLoading?: boolean
}) => {
  const [isPending, startTransition] = useTransition()

  const handleClick = () => {
    if (!onClick) return
    if (type === "submit") {
      onClick()
      return
    }
    startTransition(() => {
      onClick()
    })
  }

  const showLoading = isPending || isLoading

  return (
    <button
      type={type}
      onClick={handleClick}
      disabled={disabled || showLoading}
      className="mt-4 flex items-center justify-center space-x-2 rounded border border-[#9A7416] bg-[#D4A22A] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:cursor-pointer hover:border-[#71530D] hover:bg-[#B8891D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A22A] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 sm:mt-0"
    >
      {showLoading ? (
        <ThreeDot color="currentColor" size="small" text="" textColor="" />
      ) : (
        icon
      )}
      <span>{children}</span>
    </button>
  )
}

export default AdminButton
