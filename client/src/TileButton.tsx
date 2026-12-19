import { useId, type ButtonHTMLAttributes } from 'react'

interface TileButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string
  /** The Chinese character engraved on the tile. Decoration only: screen readers skip it. */
  glyph?: string
  /** A small second line, read out as the button's description. */
  hint?: string
  tone?: 'ivory' | 'jade' | 'rosewood'
  size?: 'large' | 'medium' | 'small'
}

/**
 * A button shaped like a game tile. Three layers (shadow, edge, face) let the face
 * travel down onto the edge when pressed, so it feels like a real piece.
 */
export function TileButton({
  label,
  glyph,
  hint,
  tone = 'ivory',
  size = 'medium',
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
      <span className="tile-shadow" />
      <span className="tile-edge" />
      <span className="tile-face">
        {glyph && (
          <span className="tile-glyph" aria-hidden="true" lang="zh-HK">
            {glyph}
          </span>
        )}
        <span className="tile-text">
          <span className="tile-label">{label}</span>
          {hint && (
            <span className="tile-hint" id={hintId}>
              {hint}
            </span>
          )}
        </span>
      </span>
    </button>
  )
}
