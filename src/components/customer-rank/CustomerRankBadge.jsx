import Icon from '../Icon'
import {
  formatCustomerRankName,
  getCustomerRankVisual,
} from '../../utils/customerRankDisplay'

const SIZE_STYLES = {
  sm: {
    ring: 'size-8 border shadow-sm',
    icon: 'text-lg',
    title: 'text-sm font-semibold',
    code: 'text-[10px] font-bold uppercase tracking-wider',
  },
  md: {
    ring: 'size-10 border shadow-md',
    icon: 'text-xl',
    title: 'text-base font-bold',
    code: 'text-xs font-bold uppercase tracking-wider',
  },
  lg: {
    ring: 'size-14 border shadow-lg',
    icon: 'text-3xl',
    title: 'text-xl font-black',
    code: 'text-xs font-bold uppercase tracking-[0.2em]',
  },
}

function CustomerRankBadge({
  rank,
  size = 'md',
  showCode = false,
  layout = 'horizontal',
  className = '',
}) {
  if (!rank) {
    return <span className="text-slate-500">—</span>
  }

  const visual = getCustomerRankVisual(rank)
  const styles = SIZE_STYLES[size] || SIZE_STYLES.md
  const name = formatCustomerRankName(rank)
  const code = String(rank.code || '').trim()
  const isVertical = layout === 'vertical'

  return (
    <span
      className={`inline-flex items-center gap-3 ${isVertical ? 'flex-col text-center' : ''} ${className}`}
    >
      <span
        className={`inline-flex shrink-0 items-center justify-center rounded-full border ${visual.ringClass} ${visual.glowClass} ${styles.ring}`}
        aria-hidden
      >
        <Icon name={visual.icon} className={`${visual.iconClass} ${styles.icon}`} />
      </span>
      <span className={isVertical ? 'min-w-0' : ''}>
        <span className={`block text-slate-900 dark:text-white ${styles.title}`}>{name}</span>
        {showCode && code ? (
          <span className={`mt-0.5 block text-slate-500 dark:text-slate-400 ${styles.code}`}>
            {code}
          </span>
        ) : null}
      </span>
    </span>
  )
}

export default CustomerRankBadge
