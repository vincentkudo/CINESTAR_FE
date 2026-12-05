import Icon from '../Icon'

function StarRating({
  value = 0,
  max = 5,
  size = 'md',
  interactive = false,
  onChange,
  className = '',
}) {
  const rating = Math.max(0, Math.min(max, Number(value) || 0))
  const sizeClass = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-3xl' : 'text-xl'

  const handleSelect = (score) => {
    if (!interactive || typeof onChange !== 'function') return
    onChange(score)
  }

  return (
    <div className={`inline-flex items-center gap-0.5 ${className}`} role={interactive ? 'radiogroup' : undefined}>
      {Array.from({ length: max }, (_, index) => {
        const score = index + 1
        const filled = score <= Math.round(rating)
        return (
          <button
            key={score}
            type="button"
            disabled={!interactive}
            onClick={() => handleSelect(score)}
            className={`${sizeClass} leading-none transition-colors ${
              interactive ? 'cursor-pointer hover:scale-110' : 'cursor-default'
            } ${filled ? 'text-amber-400' : 'text-slate-300 dark:text-slate-600'}`}
            aria-label={`${score} sao`}
          >
            <Icon name={filled ? 'star' : 'star_border'} />
          </button>
        )
      })}
    </div>
  )
}

export default StarRating
