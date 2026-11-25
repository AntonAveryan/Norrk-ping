import { useState } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { LayoutDashboard, Briefcase, Calendar, HelpCircle, User, LogOut, ChevronDown, Menu, X } from 'lucide-react';
import { useAuth } from '../../features/auth/AuthContext';

const navItems = [
  { to: '/student', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/student/jobs', label: 'Job Offers', icon: Briefcase, end: false },
  { to: '/student/events', label: 'Parties & Events', icon: Calendar, end: false },
  { to: '/student/help', label: 'Help', icon: HelpCircle, end: false },
];

const PAGE_NAMES: Record<string, string> = {
  '/student': 'Overview',
  '/student/jobs': 'Jobs',
  '/student/events': 'Events',
  '/student/help': 'Help',
  '/student/profile': 'Profile',
};

function usePageName() {
  const { pathname } = useLocation();
  return PAGE_NAMES[pathname] || '';
}

export function StudentNav() {
  const { currentUser, logout, isGuest } = useAuth();
  const navigate = useNavigate();
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pageName = usePageName();

  const handleLogout = () => { logout(); navigate('/'); };

  const initials = currentUser?.displayName?.split(' ').map((w: string) => w[0]).join('').slice(0, 2).toUpperCase() || 'A';

  return (
    <>
      <nav className="student-top-nav" style={{
        position: 'sticky', top: 0, zIndex: 1001,
        background: 'rgba(232,201,168,0.95)',
        backdropFilter: 'blur(20px) saturate(150%)',
        WebkitBackdropFilter: 'blur(20px) saturate(150%)',
        borderBottom: '1px solid rgba(200,160,110,0.25)',
        boxShadow: '0 1px 0 rgba(160,110,60,0.10)',
      }}>
        <div className="container" style={{ display: 'flex', alignItems: 'center', height: 58, gap: 24 }}>
          {/* Logo */}
          <NavLink to="/student" style={{ display: 'flex', alignItems: 'center', gap: 8, textDecoration: 'none', flexShrink: 0 }}>
            <img src="/koppla-logo.png" alt="Koppla" style={{ height: 30, width: 'auto' }} />
          </NavLink>

          {/* Mobile page name — shown between logo and hamburger on mobile only */}
          {pageName && (
            <span className="mobile-page-name" style={{
              display: 'none', // shown via CSS on mobile
              flex: 1, textAlign: 'center',
              fontSize: '0.92rem', fontWeight: 700,
              color: 'rgba(26,46,40,0.85)',
              pointerEvents: 'none',
            }}>
              {pageName}
            </span>
          )}

          {/* Desktop nav links */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 2, flex: 1 }} className="desktop-nav">
            {navItems.map(item => (
              <NavLink key={item.to} to={item.to} end={item.end} style={({ isActive }) => ({
                display: 'flex', alignItems: 'center', gap: 7,
                padding: '7px 12px', borderRadius: 'var(--radius-md)',
                fontSize: '0.86rem', fontWeight: isActive ? 600 : 500,
                color: isActive ? 'var(--color-accent-teal)' : 'var(--color-text-secondary)',
                background: isActive ? 'rgba(30,139,122,0.09)' : 'transparent',
                textDecoration: 'none',
                transition: 'all var(--transition-fast)',
              })}>
                <item.icon size={16} />
                {item.label}
              </NavLink>
            ))}
          </div>

          {/* Desktop profile dropdown */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginLeft: 'auto' }} className="desktop-nav">
            {isGuest && (
              <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '3px 10px', borderRadius: 'var(--radius-pill)', background: 'rgba(200,164,80,0.15)', color: 'var(--color-accent-amber)', border: '1px solid rgba(200,164,80,0.3)', letterSpacing: '0.04em' }}>
                GUEST MODE
              </span>
            )}
            <div style={{ position: 'relative' }}>
              <button onClick={() => setProfileOpen(!profileOpen)} style={{
                display: 'flex', alignItems: 'center', gap: 8, background: 'none', border: 'none', cursor: 'pointer',
                padding: '6px 10px', borderRadius: 12,
                transition: 'background var(--transition-fast)',
              }}
              onMouseEnter={e => (e.currentTarget.style.background = 'var(--color-bg-secondary)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
                <div style={{ width: 30, height: 30, borderRadius: 999, background: 'var(--color-accent-teal)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: 700, color: '#fff' }}>{initials}</div>
                <span style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--color-text-secondary)' }}>{currentUser?.displayName}</span>
                <ChevronDown size={14} color="var(--color-text-muted)" />
              </button>
              {profileOpen && (
                <div style={{
                  position: 'absolute', right: 0, top: '100%', marginTop: 6,
                  background: 'var(--surface-elevated)', backdropFilter: 'blur(20px)',
                  border: '1px solid var(--border-neutral)', borderRadius: 14,
                  padding: 6, minWidth: 180,
                  boxShadow: 'var(--shadow-3)', zIndex: 200,
                }}>
                  <NavLink to="/student/profile" onClick={() => setProfileOpen(false)} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 10, fontSize: '0.88rem', color: 'var(--color-text-primary)', fontWeight: 500, textDecoration: 'none' }}
                    onMouseEnter={e => (e.currentTarget.style.background = 'var(--color-bg-secondary)')}
                    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
                    <User size={15} /> My Profile
                  </NavLink>
                  <div style={{ height: 1, background: 'var(--border-divider)', margin: '4px 0' }} />
                  <button onClick={handleLogout} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 10, fontSize: '0.88rem', color: 'var(--color-error)', fontWeight: 500, background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left' }}
                    onMouseEnter={e => (e.currentTarget.style.background = 'rgba(200,64,64,0.06)')}
                    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
                    <LogOut size={15} /> Log out
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Mobile hamburger button — right side */}
          <button
            className="mobile-menu-btn"
            onClick={() => setMobileMenuOpen(o => !o)}
            style={{
              display: 'none', // shown via CSS on mobile
              alignItems: 'center', justifyContent: 'center',
              background: 'none', border: 'none', cursor: 'pointer',
              padding: 8, borderRadius: 'var(--radius-md)',
              color: 'rgba(26,46,40,0.75)',
              flexShrink: 0,
            }}
          >
            {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </nav>

      {/* Mobile dropdown menu */}
      {mobileMenuOpen && (
        <>
          {/* Backdrop */}
          <div
            onClick={() => setMobileMenuOpen(false)}
            style={{
              position: 'fixed', inset: 0, zIndex: 999,
              background: 'rgba(10,25,20,0.3)',
            }}
          />
          {/* Menu panel */}
          <div style={{
            position: 'fixed', top: 58, right: 0, zIndex: 1000,
            width: 220,
            background: 'rgba(242,218,192,0.99)',
            backdropFilter: 'blur(20px)',
            borderLeft: '1px solid rgba(200,160,110,0.25)',
            borderBottom: '1px solid rgba(200,160,110,0.25)',
            borderRadius: '0 0 0 var(--radius-lg)',
            boxShadow: 'var(--shadow-3)',
            padding: '8px 0',
          }}>
            {navItems.map(item => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileMenuOpen(false)}
                style={({ isActive }) => ({
                  display: 'flex', alignItems: 'center', gap: 12,
                  padding: '12px 20px',
                  fontSize: '0.9rem', fontWeight: isActive ? 600 : 500,
                  color: isActive ? 'var(--color-accent-teal)' : 'var(--color-text-primary)',
                  background: isActive ? 'rgba(30,139,122,0.08)' : 'transparent',
                  textDecoration: 'none',
                  borderLeft: isActive ? '3px solid var(--color-accent-teal)' : '3px solid transparent',
                })}
              >
                <item.icon size={18} />
                {item.label === 'Parties & Events' ? 'Events' : item.label === 'Job Offers' ? 'Jobs' : item.label}
              </NavLink>
            ))}
            <NavLink
              to="/student/profile"
              onClick={() => setMobileMenuOpen(false)}
              style={({ isActive }) => ({
                display: 'flex', alignItems: 'center', gap: 12,
                padding: '12px 20px',
                fontSize: '0.9rem', fontWeight: isActive ? 600 : 500,
                color: isActive ? 'var(--color-accent-teal)' : 'var(--color-text-primary)',
                background: isActive ? 'rgba(30,139,122,0.08)' : 'transparent',
                textDecoration: 'none',
                borderLeft: isActive ? '3px solid var(--color-accent-teal)' : '3px solid transparent',
              })}
            >
              <User size={18} /> Profile
            </NavLink>
            <div style={{ height: 1, background: 'var(--border-divider)', margin: '6px 0' }} />
            {isGuest && (
              <div style={{ padding: '6px 20px' }}>
                <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '3px 10px', borderRadius: 'var(--radius-pill)', background: 'rgba(200,164,80,0.15)', color: 'var(--color-accent-amber)', border: '1px solid rgba(200,164,80,0.3)' }}>
                  GUEST MODE
                </span>
              </div>
            )}
            <button onClick={() => { handleLogout(); setMobileMenuOpen(false); }} style={{
              width: '100%', display: 'flex', alignItems: 'center', gap: 12,
              padding: '12px 20px', borderLeft: '3px solid transparent',
              background: 'none', border: 'none', cursor: 'pointer',
              fontSize: '0.9rem', fontWeight: 500, color: 'var(--color-error)',
              fontFamily: 'var(--font-stack)', textAlign: 'left',
            }}>
              <LogOut size={18} /> Log out
            </button>
          </div>
        </>
      )}
    </>
  );
}
