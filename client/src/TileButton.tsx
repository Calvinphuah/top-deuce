import { useId, type ButtonHTMLAttributes } from 'react'

interface TileButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string
  /** A small second line, read out as the button's description. */
  hint?: string
  tone?: 'cream' | 'blue' | 'red'
  size?: 'large' | 'small'
}

/** The game's button: a flat, ink-outlined piece that sits on a hard shadow and sinks when pressed. */
export function TileButton({
  label,
  hint,
  tone = 'cream',
  size = 'large',
  className = '',
  ...button
}: TileButtonProps) {
  const hintId = useId()
  return (
    <button
      {...button}
      className={`tile tile-${tone} tile-${size} ${className}`.trim()}
      // The name stays the plain label; the hint is read after it as a description.
      aria-label={label}
      aria-describedby={hint ? hintId : undefined}
    >
      <span className="tile-label">{label}</span>
      {hint && (
        <span className="tile-hint" id={hintId}>
          {hint}
        </span>
      )}
    </button>
  )
}
