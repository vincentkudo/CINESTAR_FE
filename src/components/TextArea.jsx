import Icon from './Icon'

function TextArea({
  label,
  name,
  placeholder = '',
  value,
  onChange,
  rows = 4,
  icon,
  className = '',
  ...props
}) {
  return (
    <div className="space-y-2">
      {label ? (
        <label className="ml-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
          {label}
        </label>
      ) : null}
      <div className="relative">
        {icon ? (
          <Icon name={icon} className="absolute left-4 top-4 text-xl text-slate-500" />
        ) : null}
        <textarea
          name={name}
          value={value}
          onChange={onChange}
          rows={rows}
          placeholder={placeholder}
          className={`surface-input w-full resize-none rounded-lg border py-3.5 pr-4 transition-all focus:outline-none focus:ring-2 ${
            icon ? 'pl-12' : 'pl-4'
          } ${className}`}
          {...props}
        />
      </div>
    </div>
  )
}

export default TextArea
