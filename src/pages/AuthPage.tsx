import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { GraduationCap, Building2, ArrowRight, ArrowLeft, Info, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../features/auth/AuthContext';

type Step = 'role' | 'student-auth' | 'demo-company';
type AuthMode = 'login' | 'register';

export function AuthPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { login, loginGuest, loginWithCredentials, register, currentUser } = useAuth();
  const [step, setStep] = useState<Step>('role');
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const roleParam = searchParams.get('role');
    if (roleParam === 'student') { setStep('student-auth'); }
    else if (roleParam === 'company') { setStep('demo-company'); }
  }, [searchParams]);

  useEffect(() => {
    if (currentUser) {
      navigate(currentUser.role === 'student' ? '/student/events' : '/company', { replace: true });
    }
  }, [currentUser, navigate]);

  const handleStudentAuth = () => {
    setError('');
    if (!username.trim()) { setError('Username is required.'); return; }
    if (!password.trim()) { setError('Password is required.'); return; }
    if (authMode === 'register') {
      if (password.length < 4) { setError('Password must be at least 4 characters.'); return; }
      const ok = register(username.trim(), password, displayName.trim() || username.trim());
      if (!ok) { setError('Username already taken. Try another.'); return; }
    } else {
      const ok = loginWithCredentials(username.trim(), password);
      if (!ok) { setError('Incorrect username or password.'); return; }
    }
  };

  const handleDemoLogin = () => {
    login('company');
    navigate('/company', { replace: true });
  };

  const handleGuestLogin = () => {
    loginGuest();
    navigate('/student/events', { replace: true });
  };

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '11px 14px',
    borderRadius: 'var(--radius-md)', border: '1px solid var(--border-neutral)',
    background: 'var(--color-bg-main)', color: 'var(--color-text-primary)',
    fontSize: '0.93rem', fontFamily: 'var(--font-stack)', outline: 'none',
    boxSizing: 'border-box', transition: 'border-color 150ms',
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'var(--color-bg-main)',
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      padding: 24, position: 'relative',
    }}>
      <div style={{
        position: 'fixed', inset: 0, zIndex: 0,
        backgroundImage: 'url(/city-1.png)',
        backgroundSize: 'cover', backgroundPosition: 'center',
        filter: 'blur(8px) saturate(0.4)', opacity: 0.18,
        transform: 'scale(1.05)',
      }} />

      <div style={{ position: 'relative', zIndex: 1, width: '100%', maxWidth: 520 }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: 36 }}>
          <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginBottom: 28, textDecoration: 'none' }}>
            <img src="/koppla-logo.png" alt="Koppla" style={{ height: 36, width: 'auto' }} />
          </Link>

          {step === 'role' && (
            <>
              <h1 style={{ fontSize: '2rem', fontWeight: 600, color: 'var(--color-text-primary)', marginBottom: 10, letterSpacing: '-0.015em' }}>Welcome to Koppla.</h1>
              <p style={{ fontSize: '0.95rem', color: 'var(--color-text-secondary)', lineHeight: 1.6 }}>Choose how you want to explore the platform.</p>
            </>
          )}
          {step === 'student-auth' && (
            <>
              <h1 style={{ fontSize: '2rem', fontWeight: 600, color: 'var(--color-text-primary)', marginBottom: 10, letterSpacing: '-0.015em' }}>Student Portal</h1>
              <p style={{ fontSize: '0.95rem', color: 'var(--color-text-secondary)' }}>
                {authMode === 'login' ? 'Log in to your Koppla account.' : 'Create your Koppla student account.'}
              </p>
            </>
          )}
          {step === 'demo-company' && (
            <>
              <h1 style={{ fontSize: '2rem', fontWeight: 600, color: 'var(--color-text-primary)', marginBottom: 10, letterSpacing: '-0.015em' }}>Company Portal</h1>
              <p style={{ fontSize: '0.95rem', color: 'var(--color-text-secondary)' }}>Continue with the demo company account.</p>
            </>
          )}
        </div>

        <div style={{
          background: 'rgba(255,255,255,0.9)',
          backdropFilter: 'blur(24px)',
          border: '1px solid var(--border-glass)',
          borderRadius: 'var(--radius-2xl)',
          padding: 32,
          boxShadow: '0 20px 60px rgba(20,30,45,0.12)',
        }}>
          {/* Role selection */}
          {step === 'role' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {[
                { step: 'student-auth' as const, Icon: GraduationCap, title: 'I am a student', desc: 'Discover opportunities, explore the city, and find your community.', color: 'var(--color-accent-blue)' },
                { step: 'demo-company' as const, Icon: Building2, title: 'I represent a company', desc: 'Connect with students and share opportunities in Norrköping.', color: 'var(--color-accent-teal)' },
              ].map(({ step: s, Icon, title, desc, color }) => (
                <button key={s} onClick={() => setStep(s)} style={{
                  display: 'flex', alignItems: 'center', gap: 18,
                  padding: '20px 22px', borderRadius: 'var(--radius-lg)',
                  background: 'var(--color-bg-main)',
                  border: '1.5px solid var(--border-neutral)',
                  cursor: 'pointer', textAlign: 'left', width: '100%',
                  transition: 'all var(--transition-base)',
                  fontFamily: 'var(--font-stack)',
                }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = color; e.currentTarget.style.background = `${color}0f`; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border-neutral)'; e.currentTarget.style.background = 'var(--color-bg-main)'; }}>
                  <div style={{ width: 48, height: 48, borderRadius: 14, background: `${color}15`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Icon size={24} color={color} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.95rem', color: 'var(--color-text-primary)', marginBottom: 4 }}>{title}</div>
                    <div style={{ fontSize: '0.84rem', color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>{desc}</div>
                  </div>
                  <ArrowRight size={18} color="var(--color-text-muted)" />
                </button>
              ))}
            </div>
          )}

          {/* Student auth */}
          {step === 'student-auth' && (
            <div>
              {/* Login / Register toggle */}
              <div style={{ display: 'flex', gap: 4, marginBottom: 24, background: 'var(--color-bg-secondary)', borderRadius: 'var(--radius-md)', padding: 3 }}>
                {(['login', 'register'] as AuthMode[]).map(mode => (
                  <button key={mode} onClick={() => { setAuthMode(mode); setError(''); }} style={{
                    flex: 1, padding: '8px 0', borderRadius: 'var(--radius-sm)',
                    background: authMode === mode ? 'var(--surface-elevated)' : 'transparent',
                    border: authMode === mode ? '1px solid var(--border-neutral)' : '1px solid transparent',
                    color: authMode === mode ? 'var(--color-text-primary)' : 'var(--color-text-muted)',
                    fontWeight: authMode === mode ? 600 : 400,
                    fontSize: '0.86rem', cursor: 'pointer', fontFamily: 'var(--font-stack)',
                    boxShadow: authMode === mode ? 'var(--shadow-1)' : 'none',
                    transition: 'all 150ms',
                  }}>
                    {mode === 'login' ? 'Log in' : 'Register'}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {authMode === 'register' && (
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                    <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>Display name</span>
                    <input
                      value={displayName}
                      onChange={e => setDisplayName(e.target.value)}
                      placeholder="Your name"
                      style={inputStyle}
                      onFocus={e => e.currentTarget.style.borderColor = 'var(--color-accent-blue)'}
                      onBlur={e => e.currentTarget.style.borderColor = 'var(--border-neutral)'}
                    />
                  </label>
                )}
                <label style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>Username</span>
                  <input
                    value={username}
                    onChange={e => setUsername(e.target.value)}
                    placeholder="your_username"
                    autoComplete="username"
                    style={inputStyle}
                    onFocus={e => e.currentTarget.style.borderColor = 'var(--color-accent-blue)'}
                    onBlur={e => e.currentTarget.style.borderColor = 'var(--border-neutral)'}
                    onKeyDown={e => e.key === 'Enter' && handleStudentAuth()}
                  />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>Password</span>
                  <div style={{ position: 'relative' }}>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      placeholder="••••••••"
                      autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                      style={{ ...inputStyle, paddingRight: 44 }}
                      onFocus={e => e.currentTarget.style.borderColor = 'var(--color-accent-blue)'}
                      onBlur={e => e.currentTarget.style.borderColor = 'var(--border-neutral)'}
                      onKeyDown={e => e.key === 'Enter' && handleStudentAuth()}
                    />
                    <button type="button" onClick={() => setShowPassword(p => !p)} style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)', padding: 2 }}>
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </label>

                {error && (
                  <div style={{ padding: '10px 14px', borderRadius: 'var(--radius-md)', background: 'rgba(226,126,114,0.1)', border: '1px solid rgba(226,126,114,0.25)', fontSize: '0.84rem', color: 'var(--color-accent-coral)' }}>
                    {error}
                  </div>
                )}

                <button onClick={handleStudentAuth} style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
                  padding: '13px 24px', borderRadius: 'var(--radius-md)',
                  background: 'var(--color-accent-blue)', color: '#fff',
                  fontWeight: 700, fontSize: '0.95rem', cursor: 'pointer', border: 'none',
                  fontFamily: 'var(--font-stack)',
                  boxShadow: '0 4px 16px rgba(79,121,232,0.3)',
                  transition: 'all var(--transition-base)',
                }}
                onMouseEnter={e => e.currentTarget.style.opacity = '0.9'}
                onMouseLeave={e => e.currentTarget.style.opacity = '1'}>
                  {authMode === 'login' ? 'Log in' : 'Create account'} <ArrowRight size={18} />
                </button>

                <button onClick={() => { setStep('role'); setError(''); }} style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                  padding: '10px 24px', borderRadius: 'var(--radius-md)',
                  background: 'transparent', border: '1px solid var(--border-neutral)',
                  color: 'var(--color-text-secondary)', fontWeight: 500, fontSize: '0.88rem', cursor: 'pointer',
                  fontFamily: 'var(--font-stack)',
                }}>
                  <ArrowLeft size={15} /> Back
                </button>
              </div>

              {/* Guest option */}
              <div style={{ marginTop: 20, textAlign: 'center' }}>
                <button onClick={handleGuestLogin} style={{
                  background: 'none', border: 'none', cursor: 'pointer',
                  fontSize: '0.82rem', color: 'var(--color-text-muted)',
                  fontFamily: 'var(--font-stack)', textDecoration: 'underline',
                  textDecorationColor: 'rgba(0,0,0,0.15)',
                }}>
                  Continue as Student Guest
                </button>
              </div>
            </div>
          )}

          {/* Demo company */}
          {step === 'demo-company' && (
            <div>
              <div style={{ marginBottom: 24, padding: '16px 20px', background: 'var(--color-bg-main)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-neutral)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                  <Info size={14} color="var(--color-accent-amber)" />
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--color-accent-amber)', letterSpacing: '0.06em', textTransform: 'uppercase' }}>Demo account</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div><div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginBottom: 3 }}>Name</div><div style={{ fontSize: '0.88rem', fontWeight: 500, color: 'var(--color-text-primary)' }}>Sara Bergström</div></div>
                  <div><div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginBottom: 3 }}>Company</div><div style={{ fontSize: '0.88rem', fontWeight: 500, color: 'var(--color-text-primary)' }}>Kopparhuset Tech</div></div>
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <button onClick={handleDemoLogin} style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
                  padding: '13px 24px', borderRadius: 'var(--radius-md)',
                  background: 'var(--color-accent-teal)', color: '#fff',
                  fontWeight: 700, fontSize: '0.95rem', cursor: 'pointer', border: 'none',
                  fontFamily: 'var(--font-stack)',
                  boxShadow: '0 4px 16px rgba(60,158,150,0.3)',
                }}
                onMouseEnter={e => e.currentTarget.style.opacity = '0.9'}
                onMouseLeave={e => e.currentTarget.style.opacity = '1'}>
                  Continue as demo company <ArrowRight size={18} />
                </button>
                <button onClick={() => setStep('role')} style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                  padding: '10px 24px', borderRadius: 'var(--radius-md)',
                  background: 'transparent', border: '1px solid var(--border-neutral)',
                  color: 'var(--color-text-secondary)', fontWeight: 500, fontSize: '0.88rem', cursor: 'pointer',
                  fontFamily: 'var(--font-stack)',
                }}>
                  <ArrowLeft size={15} /> Back
                </button>
              </div>
            </div>
          )}
        </div>

        <div style={{ textAlign: 'center', marginTop: 20 }}>
          <Link to="/" style={{ fontSize: '0.82rem', color: 'var(--color-text-muted)', textDecoration: 'none' }}>← Back to homepage</Link>
        </div>
      </div>
    </div>
  );
}
