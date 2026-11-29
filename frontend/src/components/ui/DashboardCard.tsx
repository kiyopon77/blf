// components/ui/DashboardCard.tsx
import Image from "next/image"

interface Props {
  heading: string
  icon: string
  value: number
  bgColor: string
}

// handles dashboard card functionality
const DashboardCard = ({ heading, icon, value, bgColor }: Props) => {
  return (
    <div className={`${bgColor} shadow-gray-300 shadow-sm p-4 rounded-xl h-27 flex flex-col justify-between`}>
      <div className="flex items-center justify-between w-full">
        <p className="text-xs text-gray-700 uppercase font-semibold tracking-wide">{heading}</p>
        <Image alt="" src={icon} width={24} height={24} />
      </div>

      <span className="text-3xl font-extrabold leading-none">{value}</span>
    </div>
  )
}

export default DashboardCard
