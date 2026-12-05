import { initials } from '../../utils/helpers'

type AvatarProps = {
  name?: string | null
  size?: 'sm' | 'md' | 'lg'
}

const SIZES = { sm: 'size-9 text-xs', md: 'size-10 text-sm', lg: 'size-16 text-xl' }

export function Avatar({ name, size = 'sm' }: AvatarProps) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full border border-indigo-200/80 bg-indigo-50 font-semibold text-indigo-700 ${SIZES[size]}`}
    >
      {initials(name)}
    </span>
  )
}
