const CHATBOT_LOGO_SRC = '/assets/logo_chatbot.jpeg'

/** Logo robot cho nút mở chat / avatar assistant. */
function BotBubbleIcon({ className = 'h-8 w-8', alt = 'CinemaStar Assistant' }) {
  return (
    <img
      src={CHATBOT_LOGO_SRC}
      alt={alt}
      className={`object-cover ${className}`}
      draggable={false}
    />
  )
}

export default BotBubbleIcon
export { CHATBOT_LOGO_SRC }
