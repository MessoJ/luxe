export function LuxeAiStaticLogoMark({
  size = 20,
  color = "currentColor",
  className = "",
}: {
  size?: number
  color?: string
  className?: string
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`.trim()}
      aria-hidden="true"
    >
      <path
        d="M6.5 26.5 C9 18.2 12.2 10 16 5.2 C19.8 10 23 18.2 25.5 26.5"
        stroke={color}
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M8.2 25.8 C12.4 21.8 19.6 21.8 23.8 25.8"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <circle cx={16} cy={15.6} r={1.35} stroke={color} strokeWidth={1.35} />
      <path
        d="M16 11.4 C17.1 12.4 17.1 13.8 16 14.6 C14.9 13.8 14.9 12.4 16 11.4 M19.5 13.7 C19.3 15.1 18.1 15.8 17 15.4 C17.3 14.2 18.4 13.4 19.5 13.7 M19.2 17.9 C18 18.4 17 17.6 16.9 16.4 C18 16.1 19 16.8 19.2 17.9 M16 19.7 C14.9 18.8 14.9 17.4 16 16.6 C17.1 17.4 17.1 18.8 16 19.7 M12.8 17.9 C13 16.8 14 16.1 15.1 16.4 C15 17.6 14 18.4 12.8 17.9 M12.5 13.7 C13.6 13.4 14.7 14.2 15 15.4 C13.9 15.8 12.7 15.1 12.5 13.7 M11 21.5 C12.6 20.1 13.6 20.6 13.7 22.1 M21 21.5 C19.4 20.1 18.4 20.6 18.3 22.1"
        stroke={color}
        strokeWidth={1.25}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
