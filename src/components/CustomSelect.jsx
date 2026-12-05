import { useState, useEffect, useId, useRef } from 'react'
import Icon from './Icon'

function CustomSelect({
  label,
  name,
  value,
  onChange,
  icon,
  options = [],
  placeholder = 'Chọn',
  className = '',
  disabled = false,
}) {
  const [open, setOpen] = useState(false)
  const controlId = useId()
  const containerRef = useRef(null)

  useEffect(() => {
    if (!open) return

    const handleClickOutside = (event) => {
      if (!containerRef.current) return
      if (!containerRef.current.contains(event.target)) {
        setOpen(false)
      }
    }

    window.addEventListener('mousedown', handleClickOutside)
    return () => {
      window.removeEventListener('mousedown', handleClickOutside)
    }
  }, [open])

  const selectedOption = options.find((opt) => opt.value === value)

  const handleSelect = (option) => {
    if (disabled) return
    const fakeEvent = {
      target: {
        name,
        value: option.value,
        type: 'select-one',
      },
    }
    onChange?.(fakeEvent)
    setOpen(false)
  }

  return (
    <div className="space-y-2" ref={containerRef}>
      {label ? (
        <label htmlFor={controlId} className="ml-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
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
        <button
          type="button"
          id={controlId}
          aria-expanded={open}
          disabled={disabled}
          onClick={() => {
            if (!disabled) setOpen((prev) => !prev)
          }}
          className={`surface-input w-full rounded-lg border py-3.5 pr-12 text-left transition-all focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:cursor-not-allowed disabled:opacity-60 dark:text-white ${
            open ? 'border-primary ring-2 ring-primary/50' : ''
          } ${icon ? 'pl-12' : 'pl-4'} ${className}`}
        >
          {selectedOption ? (
            <span>{selectedOption.label}</span>
          ) : (
            <span className="text-slate-500">{placeholder}</span>
          )}
        </button>
        <Icon
          name="expand_more"
          className={`pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />

        {open ? (
          <div className="cinema-dropdown absolute z-50 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-xl backdrop-blur dark:border-white/10 dark:bg-slate-900/95">
            {options.length === 0 ? (
              <div className="px-4 py-2 text-sm text-slate-500 dark:text-slate-400">
                Không có lựa chọn
              </div>
            ) : (
              options.map((option) => (
                <button
                  type="button"
                  key={option.value}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleSelect(option)}
                  className={`w-full px-4 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800 ${
                    value === option.value
                      ? 'bg-slate-100 text-primary dark:bg-slate-800'
                      : 'text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {option.label}
                </button>
              ))
            )}
          </div>
        ) : null}
      </div>
    </div>
  )
}

export default CustomSelect
