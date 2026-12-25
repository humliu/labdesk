import { cx } from '../utils'

export default function StatusBadge({ value, children, tone }) {
  return <span className={cx('status-badge', `status-${(tone || value || '').toLowerCase()}`)}>{children}</span>
}
