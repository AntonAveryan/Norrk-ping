import { StudentNav } from '../components/navigation/StudentNav';
import { useAuth } from '../features/auth/AuthContext';
import { useJobs } from '../features/jobs/JobsContext';
import { useEvents } from '../features/events/EventsContext';
import { User, Briefcase, Calendar, LogOut } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { formatDateShort } from '../lib/dates';

const categoryColors: Record<string, string> = {
  music: '#E27E72', culture: '#8C7ADB', career: '#1E8B7A',
  sports: '#2A7A5A', food: '#C8A450', workshop: '#3C9E96',
  social: '#6D7480', outdoor: '#3C9E96',
};

export function StudentProfilePage() {
  const { currentUser, logout, isGuest } = useAuth();
  const { jobs, isJobSaved } = useJobs();
  const { events, isEventSaved } = useEvents();
  const navigate = useNavigate();

  const savedJobs = jobs.filter(j => isJobSaved(j.id));
  const savedEvents = events.filter(e => isEventSaved(e.id));
  const displayName = currentUser?.displayName || 'Student';
  const initials = displayName.split(' ').map((w: string) => w[0]).join('').slice(0, 2).toUpperCase();

  const handleLogout = () => { logout(); navigate('/'); };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--color-bg-main)' }}>
      <StudentNav />
      <div className="container" style={{ paddingTop: 32, paddingBottom: 80 }}>

        {/* Profile card */}
        <div style={{
          background: 'var(--surface-elevated)',
          border: '1px solid var(--border-neutral)',
          borderRadius: 'var(--radius-xl)',
          padding: '28px 24px',
          marginBottom: 24,
          boxShadow: 'var(--shadow-1)',
          display: 'flex', alignItems: 'center', gap: 18,
        }}>
          <div style={{ width: 60, height: 60, borderRadius: 999, background: 'var(--color-accent-teal)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem', fontWeight: 700, color: '#fff', flexShrink: 0 }}>
            {initials}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: '1.2rem', color: 'var(--color-text-primary)', marginBottom: 4 }}>{displayName}</div>
            {isGuest && (
              <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '2px 8px', borderRadius: 'var(--radius-pill)', background: 'rgba(200,164,80,0.15)', color: 'var(--color-accent-amber)', border: '1px solid rgba(200,164,80,0.3)' }}>
                GUEST MODE
              </span>
            )}
          </div>
          <User size={20} color="var(--color-text-muted)" style={{ flexShrink: 0 }} />
        </div>

        {/* Stats */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 24 }}>
          <div style={{ background: 'var(--surface-elevated)', border: '1px solid var(--border-neutral)', borderRadius: 'var(--radius-lg)', padding: '18px 20px', boxShadow: 'var(--shadow-1)', textAlign: 'center' }}>
            <div style={{ fontSize: '1.8rem', fontWeight: 700, color: 'var(--color-accent-teal)', marginBottom: 4 }}>{savedJobs.length}</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}><Briefcase size={13} /> Saved Jobs</div>
          </div>
          <div style={{ background: 'var(--surface-elevated)', border: '1px solid var(--border-neutral)', borderRadius: 'var(--radius-lg)', padding: '18px 20px', boxShadow: 'var(--shadow-1)', textAlign: 'center' }}>
            <div style={{ fontSize: '1.8rem', fontWeight: 700, color: 'var(--color-accent-coral)', marginBottom: 4 }}>{savedEvents.length}</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}><Calendar size={13} /> My Events</div>
          </div>
        </div>

        {/* Saved jobs */}
        {savedJobs.length > 0 && (
          <div style={{ marginBottom: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <h2 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>Saved Jobs</h2>
              <Link to="/student/jobs" style={{ fontSize: '0.8rem', color: 'var(--color-accent-teal)', fontWeight: 500 }}>View all</Link>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {savedJobs.slice(0, 3).map(job => (
                <div key={job.id} style={{ background: 'var(--surface-elevated)', border: '1px solid var(--border-neutral)', borderRadius: 'var(--radius-md)', padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--color-accent-teal)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.72rem', fontWeight: 700, color: '#fff', flexShrink: 0 }}>
                    {job.companyName.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 500, fontSize: '0.88rem', color: 'var(--color-text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{job.title}</div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--color-text-muted)' }}>{job.companyName}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* My events */}
        {savedEvents.length > 0 && (
          <div style={{ marginBottom: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <h2 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>My Events</h2>
              <Link to="/student/events" style={{ fontSize: '0.8rem', color: 'var(--color-accent-teal)', fontWeight: 500 }}>View all</Link>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {savedEvents.slice(0, 3).map(event => (
                <div key={event.id} style={{ background: 'var(--surface-elevated)', border: '1px solid var(--border-neutral)', borderRadius: 'var(--radius-md)', padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ width: 36, height: 36, borderRadius: 10, background: `${categoryColors[event.category] || '#3C9E96'}33`, flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 500, fontSize: '0.88rem', color: 'var(--color-text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{event.title}</div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--color-text-muted)' }}>{formatDateShort(event.startDateTime)}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Log out */}
        <button onClick={handleLogout} style={{
          width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
          padding: '14px', borderRadius: 'var(--radius-lg)',
          background: 'transparent', border: '1px solid rgba(200,64,64,0.25)',
          color: 'var(--color-error)', fontWeight: 600, fontSize: '0.9rem',
          cursor: 'pointer', fontFamily: 'var(--font-stack)',
        }}>
          <LogOut size={16} /> Log out
        </button>
      </div>
    </div>
  );
}
