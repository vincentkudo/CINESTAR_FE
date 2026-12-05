import Icon from '../../components/Icon'

export default function CinemaTicketStatus({ status, announce = false }) {
  return (
    <dl className="cinema-ticket-status" aria-live={announce ? 'polite' : undefined} aria-atomic={announce || undefined}>
      <div>
        <dt>Thanh toán</dt>
        <dd className="cinema-ticket-badge" data-tone={status.payment.tone}>
          <Icon name={status.payment.icon} aria-hidden="true" />
          <span>{status.payment.label}</span>
        </dd>
      </div>
      <div>
        <dt>Trạng thái vé</dt>
        <dd className="cinema-ticket-badge" data-tone={status.ticket.tone}>
          <Icon name={status.ticket.icon} aria-hidden="true" />
          <span>{status.ticket.label}</span>
        </dd>
      </div>
    </dl>
  )
}
