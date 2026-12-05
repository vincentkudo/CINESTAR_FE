import { useState } from 'react'
import Icon from './Icon'

function Input({
  label,
  name,
  type = 'text',
  placeholder = '',
  value,
  onChange,
  icon,
  showPasswordToggle = false,
  multilineReadOnly = false,
  className = '',
  ...props
}) {
  const [showPassword, setShowPassword] = useState(false)
  const inputType =
    showPasswordToggle && type === 'password' ? (showPassword ? 'text' : 'password') : type

  return (
    <div className="space-y-2">
      {label ? (
        <label htmlFor={props.id} className="ml-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
          {label}
        </label>
      ) : null}
      <div className="relative">
        {icon ? (
          <Icon
            name={icon}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-xl text-slate-500"
          />
        ) : null}
        {multilineReadOnly && props.readOnly ? (
          <div
            className={`surface-input w-full rounded-lg border py-3.5 pr-4 text-sm leading-6 text-slate-700 dark:text-slate-200 ${
              icon ? 'pl-12' : 'pl-4'
            } ${className}`}
          >
            <span className="block break-words whitespace-pre-wrap">{value || ''}</span>
          </div>
        ) : (
          <input
            name={name}
            type={inputType}
            value={value}
            onChange={onChange}
            placeholder={placeholder}
            className={`surface-input w-full rounded-lg border py-3.5 pr-4 transition-all focus:outline-none focus:ring-2 ${
              icon ? 'pl-12' : 'pl-4'
            } ${showPasswordToggle ? 'pr-12' : ''} ${className}`}
            {...props}
          />
        )}
        {showPasswordToggle && type === 'password' ? (
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
          >
            <Icon name={showPassword ? 'visibility_off' : 'visibility'} className="text-xl" aria-hidden="true" />
          </button>
        ) : null}
      </div>
    </div>
  )
}

export default Input
