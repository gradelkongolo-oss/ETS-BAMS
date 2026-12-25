interface EkMonogramProps {
  size?: number;
  className?: string;
  strokeColor?: string;
  textColor?: string;
  strokeWidth?: number;
  title?: string;
}

export function EkMonogram({
  size = 24,
  className = '',
  strokeColor = 'currentColor',
  textColor = 'currentColor',
  strokeWidth = 1.6,
  title = 'Propriété intellectuelle — EK',
}: EkMonogramProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label={title}
    >
      <circle cx="20" cy="20" r="18" stroke={strokeColor} strokeWidth={strokeWidth} />
      <text
        x="20"
        y="21"
        textAnchor="middle"
        dominantBaseline="central"
        fill={textColor}
        fontFamily="Plus Jakarta Sans, Segoe UI, system-ui, sans-serif"
        fontWeight="700"
        fontSize="14"
        letterSpacing="0.5"
      >
        EK
      </text>
    </svg>
  );
}
