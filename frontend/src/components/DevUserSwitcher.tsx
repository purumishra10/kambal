/**
 * DevUserSwitcher — Isolated account/role switcher component (Task 1B.2).
 *
 * Props:
 * - className?: Optional wrapper className.
 *
 * Behavior:
 * - In `dev` auth mode, renders the preset user selector backed by `useAuth()`
 *   (`sessionStorage` per-tab priority + `localStorage` fallback).
 * - In `cognito` auth mode, displays the authenticated user's name, role badge,
 *   and Sign In / Sign Out controls.
 */
import { PRESET_DEV_USERS, useAuth } from '../context/AuthContext';
import { RoleBadge } from './ui';

export interface DevUserSwitcherProps {
  className?: string;
}

export function DevUserSwitcher({ className }: DevUserSwitcherProps) {
  const { authMode, devUserId, setDevUserId, user, signIn, signOut } = useAuth();

  if (authMode === 'dev') {
    return (
      <div className={className ? `flex items-center gap-2 ${className}` : 'flex items-center gap-2'}>
        <label htmlFor="dev-user-select" className="sr-only">
          Active Dev User
        </label>
        <div className="switcher">
          <span aria-hidden="true">
            {PRESET_DEV_USERS.find((u) => u.userId === devUserId)?.label.split(' · ')[0]}
          </span>
          <select
            id="dev-user-select"
            value={devUserId}
            onChange={(e) => setDevUserId(e.target.value)}
            className="min-h-[44px] max-w-[175px] sm:max-w-none rounded-xl border border-frost/25 bg-midnight-soft px-2.5 text-xs sm:text-sm font-medium text-ivory focus:outline-none focus:ring-2 focus:ring-amber-gold"
          >
            {PRESET_DEV_USERS.map((u) => (
              <option key={u.userId} value={u.userId} className="bg-midnight text-ivory">
                {u.label}
              </option>
            ))}
          </select>
        </div>
      </div>
    );
  }

  if (user) {
    return (
      <div
        className={
          className
            ? `flex flex-wrap items-center gap-2 text-sm font-medium text-midnight ${className}`
            : 'flex flex-wrap items-center gap-2 text-sm font-medium text-midnight'
        }
      >
        <span>{user.name}</span>
        <RoleBadge role={user.role} />
        <button
          type="button"
          onClick={signOut}
          className="min-h-[36px] rounded-lg border border-midnight/20 bg-ivory-paper px-2.5 text-xs font-semibold text-midnight hover:bg-frost-light"
        >
          Sign out
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => void signIn()}
      className="min-h-[44px] rounded-xl bg-amber-gold hover:bg-amber-gold/90 px-3.5 text-xs sm:text-sm font-bold text-midnight"
    >
      Sign in
    </button>
  );
}
