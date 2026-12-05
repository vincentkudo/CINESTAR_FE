import Icon from '../../components/Icon'
import { formatCurrency } from './bookingData'

export default function CinemaOrderSummary({ title, details, rows, total, action }) {
  const totalLabel = formatCurrency(total)
  return (
    <aside className="cinema-panel cinema-summary" aria-label={title}>
      <h2 className="cinema-section-title">{title}</h2>
      {details}
      <dl>
        {rows.map(({ label, value, tone }) => (
          <div key={label} className={tone ? `cinema-summary-${tone}` : undefined}>
            <dt>{label}</dt><dd>{value}</dd>
          </div>
        ))}
        <div className="cinema-summary-total"><dt>Tổng tiền</dt><dd>{totalLabel}</dd></div>
      </dl>
      {action && (
        <div className="cinema-checkout-action">
          <div className="cinema-checkout-mobile-total" aria-live="polite">
            <span>{action.caption || 'Tổng tiền'}</span>
            <strong>{totalLabel}</strong>
          </div>
          <button type="button" className="cinema-action" disabled={action.disabled} onClick={action.onClick}>
            {action.label} <Icon name={action.icon || 'arrow_forward'} aria-hidden="true" />
          </button>
        </div>
      )}
    </aside>
  )
}
