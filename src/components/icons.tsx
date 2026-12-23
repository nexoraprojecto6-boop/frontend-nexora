// Ícones próprios NEXORA: grelha 24, traço 1.5, cantos vivos. Vetoriais (nítidos em qualquer ecrã).
import type { CSSProperties } from 'react'

type P = { size?: number | string; color?: string; style?: CSSProperties; className?: string }

const icon = (d: string) => ({ size = '1em', color = 'currentColor', style, className }: P) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke={color} strokeWidth={1.5}
    strokeLinecap="square" strokeLinejoin="miter" style={style} className={className} aria-hidden="true">
    <path d={d} />
  </svg>
)
const circle = 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z'

export const IoAdd = icon('M12 5v14M5 12h14'), IoRemove = icon('M5 12h14')
export const IoArrowBack = icon('M20 12H5M11 6l-6 6 6 6'), IoArrowForward = icon('M4 12h15M13 6l6 6-6 6')
export const IoCheckmark = icon('M4 12.5l5 5L20 7')
export const IoCheckmarkCircleOutline = icon(circle + 'M8 12l3 3 5-6')
export const IoCloseCircleOutline = icon(circle + 'M9 9l6 6M15 9l-6 6')
export const IoInformationCircleOutline = icon(circle + 'M12 11v6M12 7v1')
export const IoStopCircleOutline = icon(circle + 'M9 9h6v6H9z')
export const IoPlayCircleOutline = icon(circle + 'M10 8.5l6 3.5-6 3.5z')
export const IoTimeOutline = icon(circle + 'M12 7v5h4')
export const IoClose = icon('M6 6l12 12M18 6L6 18')
export const IoChevronBack = icon('M15 5l-7 7 7 7'), IoChevronDown = icon('M5 9l7 7 7-7'), IoChevronUp = icon('M5 15l7-7 7 7')
export const IoCopyOutline = icon('M9 9h11v11H9zM15 9V4H4v11h5'), TbPlayerPause = icon('M8 5v14M16 5v14')
export const IoPause = TbPlayerPause, IoPlay = icon('M7 5l12 7-12 7z'), TbPlayerPlay = IoPlay
export const IoDocumentTextOutline = icon('M6 3h8l5 5v13H6zM14 3v5h5M9 13h7M9 17h7')
export const IoEyeOutline = icon('M2 12l4-5 6-2 6 2 4 5-4 5-6 2-6-2zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z')
export const IoGridOutline = icon('M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z')
export const IoHardwareChipOutline = icon('M6 6h12v12H6zM10 10h4v4h-4zM9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3')
export const IoHeadsetOutline = icon('M4 15v-3a8 8 0 0 1 16 0v3M4 14h3v6H4zM17 14h3v6h-3z')
export const IoKeyOutline = icon('M8 11a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM11 12l9-9M16 7l3 3')
export const IoLockClosedOutline = icon('M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4')
export const IoLogOutOutline = icon('M10 4H4v16h6M9 12h11M16 8l4 4-4 4')
export const IoLogoWhatsapp = icon('M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3zM8.5 8l1.5-.5 1 3-1 1c1 2 2 3 4 4l1-1 2.5 1.5-.5 1.5c-4 1.5-10-4.500-8.5-9.500z')
export const IoMailOutline = icon('M3 5h18v14H3zM3 6l9 7 9-7'), IoMenu = icon('M4 7h16M4 12h16M4 17h10')
export const IoNotificationsOutline = icon('M6 17v-7a6 6 0 0 1 12 0v7M4 17h16M10 21h4'), IoNotifications = IoNotificationsOutline
export const IoOpenOutline = icon('M13 4h7v7M20 4l-9 9M10 6H4v14h14v-6')
export const IoPersonOutline = icon('M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21v-2l4-3h8l4 3v2')
export const IoPersonAddOutline = icon('M10 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM3 21v-2l4-3h6l3 2M19 8v6M16 11h6')
export const TbUserPlus = IoPersonAddOutline
export const IoPulseOutline = icon('M3 12h4l3-7 4 14 3-7h4')
export const IoRefresh = icon('M19 8a8 8 0 1 0 1 6M20 3v6h-6'), TbRefresh = IoRefresh
export const IoSchoolOutline = icon('M2 9l10-5 10 5-10 5zM6 11v6l6 3 6-3v-6')
export const IoSettingsOutline = icon('M4 7h9M17 7h3M4 17h3M11 17h9M13 4h4v6h-4zM7 14h4v6H7z')
export const IoShieldCheckmarkOutline = icon('M12 3l8 3v6l-3 6-5 3-5-3-3-6V6zM8.500 12l2.500 2.500 4.500-5'), TbShieldCheck = IoShieldCheckmarkOutline
export const IoSwapHorizontal = icon('M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4'), IoSwapHorizontalOutline = IoSwapHorizontal
export const IoTrashOutline = icon('M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6'), TbTrash = IoTrashOutline
export const TbPencil = icon('M4 20l1-5L16 4l4 4L9 19zM13 7l4 4')
export const IoTrendingUp = icon('M3 17l6-6 4 4 8-9M15 6h6v6')
export const IoUnlinkOutline = icon('M9 7H4v10h5M15 7h5v10h-5M9 12h1M14 12h1M11 4l1 3M13 20l-1-3')
export const IoVolumeHighOutline = icon('M4 9h4l5-4v14l-5-4H4zM16 9l2 3-2 3M19 6l3 6-3 6')
export const IoVolumeMuteOutline = icon('M4 9h4l5-4v14l-5-4H4zM16 9l6 6M22 9l-6 6')
export const IoWalletOutline = icon('M3 6h15v3M3 6v13h18V9H3M16 14h2')
export const IoWarningOutline = icon('M12 3l10 18H2zM12 10v5M12 17v1')
