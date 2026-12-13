import { useState, useMemo, useEffect, useRef } from 'react';
import { MapPin, Calendar, X, Bookmark, Search, List, CalendarDays, CheckCircle, ExternalLink, ChevronDown, ChevronUp, SlidersHorizontal } from 'lucide-react';
import { StudentNav } from '../components/navigation/StudentNav';
import { useEvents } from '../features/events/EventsContext';
import { useAuth } from '../features/auth/AuthContext';
import { useToast } from '../hooks/useToast';
import { formatDateShort, formatTime, formatEventDate } from '../lib/dates';
import type { Event, EventCategory } from '../types';

let L: typeof import('leaflet') | null = null;

const categoryColors: Record<string, string> = {
  music: '#E27E72', culture: '#8C7ADB', career: '#1E8B7A',
  sports: '#2A7A5A', food: '#C8A450', workshop: '#3C9E96',
  social: '#6D7480', outdoor: '#3C9E96',
};
const CATEGORY_LABELS: Record<string, string> = {
  music: 'Music', culture: 'Culture', career: 'Career', sports: 'Sports',
  food: 'Food & Drink', workshop: 'Workshop', social: 'Social', outdoor: 'Outdoor',
};
const ALL_CATEGORIES: EventCategory[] = ['music', 'culture', 'career', 'sports', 'food', 'workshop', 'social', 'outdoor'];

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' && window.innerWidth <= 768);
  useEffect(() => {
    const handler = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', handler);
    return () => window.removeEventListener('resize', handler);
  }, []);
  return isMobile;
}

function createMarkerIcon(color: string, selected: boolean) {
  if (!L) return undefined;
  const size = selected ? 32 : 24;
  return L.divIcon({
    className: '',
    html: `<div style="width:${size}px;height:${size}px;border-radius:50% 50% 50% 0;background:${color};border:2px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.3);transform:rotate(-45deg);transition:all 200ms;"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size],
  });
}

function EventCard({ event, isSelected, onSelect, onGoing }: {
  event: Event;
  isSelected: boolean;
  onSelect: () => void;
  onGoing: (e: React.MouseEvent) => void;
}) {
  const { isAccountEventSaved } = useAuth();
  const going = isAccountEventSaved(event.id);
  return (
    <div onClick={onSelect} style={{
      padding: '13px 14px', marginBottom: 8, borderRadius: 'var(--radius-lg)',
      background: isSelected ? 'rgba(30,139,122,0.07)' : 'var(--surface-elevated)',
      border: `1px solid ${isSelected ? 'rgba(30,139,122,0.28)' : 'var(--border-neutral)'}`,
      cursor: 'pointer', transition: 'all var(--transition-base)',
      boxShadow: isSelected ? 'var(--shadow-2)' : 'var(--shadow-1)',
    }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
        <div style={{ width: 40, height: 40, borderRadius: 10, background: `linear-gradient(135deg, ${categoryColors[event.category]}cc, ${categoryColors[event.category]}66)`, flexShrink: 0 }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--color-text-primary)', marginBottom: 3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{event.title}</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.76rem', color: 'var(--color-text-muted)', marginBottom: 2 }}>
            <Calendar size={11} /> {formatDateShort(event.startDateTime)} · {formatTime(event.startDateTime)}
          </div>
          {event.venue && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.76rem', color: 'var(--color-text-muted)' }}>
              <MapPin size={11} /> {event.venue}
            </div>
          )}
        </div>
        <button onClick={onGoing} style={{
          background: going ? 'rgba(30,139,122,0.1)' : 'none',
          border: going ? '1px solid rgba(30,139,122,0.3)' : '1px solid transparent',
          borderRadius: 'var(--radius-sm)',
          cursor: 'pointer', padding: '3px 6px', flexShrink: 0, marginTop: -2,
          color: going ? 'var(--color-accent-teal)' : 'var(--color-text-muted)',
          display: 'flex', alignItems: 'center', gap: 4,
          fontSize: '0.7rem', fontWeight: going ? 600 : 400,
          fontFamily: 'var(--font-stack)',
          transition: 'all 150ms',
        }}>
          {going ? <><CheckCircle size={13} /> Going</> : <><Bookmark size={13} /> Going?</>}
        </button>
      </div>
      {event.isFree !== undefined && (
        <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
          {event.isFree ? (
            <span style={{ fontSize: '0.7rem', padding: '2px 8px', background: 'rgba(42,122,90,0.1)', color: 'var(--color-success)', borderRadius: 'var(--radius-pill)', fontWeight: 600 }}>Free</span>
          ) : (
            <span style={{ fontSize: '0.7rem', padding: '2px 8px', background: 'rgba(200,164,80,0.12)', color: 'var(--color-accent-amber)', borderRadius: 'var(--radius-pill)', fontWeight: 600 }}>{event.price ? `${event.price} SEK` : 'Paid'}</span>
          )}
          <span style={{ fontSize: '0.7rem', padding: '2px 8px', background: `${categoryColors[event.category]}18`, color: categoryColors[event.category], borderRadius: 'var(--radius-pill)', fontWeight: 600 }}>{CATEGORY_LABELS[event.category]}</span>
        </div>
      )}
    </div>
  );
}

export function StudentEventsPage() {
  const { events } = useEvents();
  const { addToast } = useToast();
  const { toggleAccountSaveEvent, isAccountEventSaved } = useAuth();
  const isMobile = useIsMobile();

  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<EventCategory | 'all'>('all');
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [leafletLoaded, setLeafletLoaded] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileTab, setMobileTab] = useState<'list' | 'map' | 'calendar'>('map');
  const [mobileFilterDate, setMobileFilterDate] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<import('leaflet').Map | null>(null);
  const markersRef = useRef<Map<string, import('leaflet').Marker>>(new Map());

  const filtered = useMemo(() => {
    return events.filter(e => {
      if (e.status !== 'published') return false;
      const matchQuery = !query ||
        e.title.toLowerCase().includes(query.toLowerCase()) ||
        e.venue?.toLowerCase().includes(query.toLowerCase()) ||
        e.category.toLowerCase().includes(query.toLowerCase());
      const matchCat = activeCategory === 'all' || e.category === activeCategory;
      const matchDate = !mobileFilterDate || e.startDateTime.startsWith(mobileFilterDate);
      return matchQuery && matchCat && matchDate;
    }).sort((a, b) => new Date(a.startDateTime).getTime() - new Date(b.startDateTime).getTime());
  }, [events, query, activeCategory, mobileFilterDate]);

  // Events for CalendarView dot rendering — no date filter so dots show for all days
  const filteredForCalendar = useMemo(() => {
    return events.filter(e => {
      if (e.status !== 'published') return false;
      const matchQuery = !query ||
        e.title.toLowerCase().includes(query.toLowerCase()) ||
        e.venue?.toLowerCase().includes(query.toLowerCase()) ||
        e.category.toLowerCase().includes(query.toLowerCase());
      const matchCat = activeCategory === 'all' || e.category === activeCategory;
      return matchQuery && matchCat;
    }).sort((a, b) => new Date(a.startDateTime).getTime() - new Date(b.startDateTime).getTime());
  }, [events, query, activeCategory]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    import('leaflet').then(leaflet => {
      L = leaflet.default || leaflet;
      delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
        iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
        shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
      });
      setLeafletLoaded(true);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!leafletLoaded || !mapRef.current || !L) return;
    if (mapInstance.current) {
      setTimeout(() => mapInstance.current?.invalidateSize(), 100);
      return;
    }
    const map = L.map(mapRef.current, { center: [58.5877, 16.1924], zoom: 13, zoomControl: true });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);
    mapInstance.current = map;
    setTimeout(() => map.invalidateSize(), 150);
  }, [leafletLoaded]);

  useEffect(() => {
    if (!mapInstance.current || !L) return;
    markersRef.current.forEach(m => m.remove());
    markersRef.current.clear();
    filtered.forEach(event => {
      if (!event.coordinates || !L) return;
      const color = categoryColors[event.category] || '#888';
      const isSelected = selectedEvent?.id === event.id;
      const icon = createMarkerIcon(color, isSelected);
      if (!icon) return;
      const marker = L.marker([event.coordinates.lat, event.coordinates.lng], { icon });
      marker.addTo(mapInstance.current!);
      marker.on('click', () => setSelectedEvent(event));
      markersRef.current.set(event.id, marker);
    });
  }, [filtered, selectedEvent, leafletLoaded]);

  useEffect(() => {
    if (!selectedEvent?.coordinates || !mapInstance.current) return;
    mapInstance.current.panTo([selectedEvent.coordinates.lat, selectedEvent.coordinates.lng], { animate: true, duration: 0.4 });
  }, [selectedEvent]);

  // Invalidate map when tab switches to map or sidebar toggles
  useEffect(() => {
    const timer = setTimeout(() => { mapInstance.current?.invalidateSize(); }, 400);
    return () => clearTimeout(timer);
  }, [sidebarOpen, mobileTab]);

  const handleGoing = (event: Event, e: React.MouseEvent) => {
    e.stopPropagation();
    const wasGoing = isAccountEventSaved(event.id);
    toggleAccountSaveEvent(event.id);
    addToast(wasGoing ? 'Removed from your events.' : "You're going! Added to My Events.", wasGoing ? 'info' : 'success');
  };

  // ── Mobile layout ──────────────────────────────────────────────────────────
  if (isMobile) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--color-bg-main)', display: 'flex', flexDirection: 'column' }}>
        <StudentNav />
        <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />

        {/* Mobile tab bar */}
        <div style={{
          position: 'sticky', top: 58, zIndex: 100,
          display: 'flex', background: 'var(--color-bg-main)',
          borderBottom: '1px solid var(--border-neutral)',
          boxShadow: '0 1px 4px rgba(10,25,20,0.06)',
        }}>
          {([
            { key: 'list', icon: <List size={18} />, label: 'List' },
            { key: 'map', icon: <MapPin size={18} />, label: 'Map' },
            { key: 'calendar', icon: <CalendarDays size={18} />, label: 'Calendar' },
          ] as const).map(tab => (
            <button key={tab.key} onClick={() => setMobileTab(tab.key)} style={{
              flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3,
              padding: '10px 4px 8px',
              background: 'none', border: 'none', cursor: 'pointer',
              color: mobileTab === tab.key ? 'var(--color-accent-teal)' : 'var(--color-text-muted)',
              fontFamily: 'var(--font-stack)',
              borderBottom: mobileTab === tab.key ? '2px solid var(--color-accent-teal)' : '2px solid transparent',
              transition: 'all 150ms',
            }}>
              {tab.icon}
              <span style={{ fontSize: '0.68rem', fontWeight: mobileTab === tab.key ? 700 : 500 }}>{tab.label}</span>
            </button>
          ))}
        </div>

        {/*
          Map is ALWAYS in the DOM so Leaflet keeps its container.
          Visibility is toggled via display style.
          Height = 100dvh minus: top nav (58px) + internal tab bar (52px)
        */}
        <div style={{
          position: 'relative',
          display: mobileTab === 'map' ? 'block' : 'none',
          height: 'calc(100dvh - 58px - 52px)',
        }}>
          <div ref={mapRef} style={{ width: '100%', height: '100%' }} />
          {!leafletLoaded && (
            <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--color-bg-secondary)' }}>
              <div style={{ textAlign: 'center', color: 'var(--color-text-muted)' }}>
                <MapPin size={28} style={{ margin: '0 auto 10px', opacity: 0.4 }} />
                <div style={{ fontSize: '0.88rem' }}>Loading map…</div>
              </div>
            </div>
          )}
          {selectedEvent && mobileTab === 'map' && (
            <EventDetailPopup event={selectedEvent} onClose={() => setSelectedEvent(null)} onGoing={e => handleGoing(selectedEvent, e)} />
          )}
          {/* Floating filter button */}
          <button onClick={() => setFiltersOpen(true)} style={{
            position: 'absolute', bottom: 20, right: 16, zIndex: 500,
            width: 48, height: 48, borderRadius: '50%',
            background: 'var(--surface-elevated)',
            border: '1px solid var(--border-neutral)',
            boxShadow: 'var(--shadow-3)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer', color: (activeCategory !== 'all' || mobileFilterDate) ? 'var(--color-accent-teal)' : 'var(--color-text-secondary)',
          }}>
            <SlidersHorizontal size={20} />
          </button>

          {/* Filter bottom sheet */}
          {filtersOpen && (
            <>
              <div onClick={() => setFiltersOpen(false)} style={{ position: 'fixed', inset: 0, zIndex: 600, background: 'rgba(10,25,20,0.4)' }} />
              <div style={{
                position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 700,
                background: 'var(--surface-elevated)',
                borderRadius: 'var(--radius-xl) var(--radius-xl) 0 0',
                padding: '20px 16px 32px',
                boxShadow: '0 -8px 32px rgba(10,25,20,0.14)',
                maxHeight: '55vh', overflowY: 'auto',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                  <span style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--color-text-primary)' }}>Filter Events</span>
                  <button onClick={() => setFiltersOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)', padding: 4 }}><X size={20} /></button>
                </div>
                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>Category</div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button onClick={() => setActiveCategory('all')} style={chipStyle(activeCategory === 'all', 'var(--color-accent-teal)')}>All</button>
                    {ALL_CATEGORIES.map(cat => (
                      <button key={cat} onClick={() => setActiveCategory(cat)} style={chipStyle(activeCategory === cat, categoryColors[cat])}>
                        {CATEGORY_LABELS[cat]}
                      </button>
                    ))}
                  </div>
                </div>
                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>Date</div>
                  <input type="date" value={mobileFilterDate} onChange={e => setMobileFilterDate(e.target.value)}
                    style={{ padding: '8px 12px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-neutral)', background: 'var(--color-bg-secondary)', fontSize: '0.88rem', color: 'var(--color-text-primary)', fontFamily: 'var(--font-stack)', width: '100%', boxSizing: 'border-box' }} />
                </div>
                {(activeCategory !== 'all' || mobileFilterDate) && (
                  <button onClick={() => { setActiveCategory('all'); setMobileFilterDate(''); }} style={{
                    width: '100%', padding: '10px', borderRadius: 'var(--radius-md)',
                    background: 'transparent', border: '1px solid var(--border-neutral)',
                    color: 'var(--color-text-secondary)', fontWeight: 600, fontSize: '0.88rem',
                    cursor: 'pointer', fontFamily: 'var(--font-stack)',
                  }}>
                    Clear filters
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        {/* List tab */}
        {mobileTab === 'list' && (
          <div style={{ flex: 1, overflowY: 'auto', padding: '12px 12px 24px' }}>
            <div style={{ position: 'sticky', top: 0, background: 'var(--color-bg-main)', paddingBottom: 10, zIndex: 10 }}>
              <div style={{ position: 'relative', marginBottom: 8 }}>
                <Search size={14} color="var(--color-text-muted)" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }} />
                <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search events..."
                  style={{ width: '100%', padding: '9px 10px 9px 30px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-neutral)', background: 'var(--surface-elevated)', fontSize: '0.86rem', color: 'var(--color-text-primary)', fontFamily: 'var(--font-stack)', outline: 'none', boxSizing: 'border-box' }} />
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                <button onClick={() => setActiveCategory('all')} style={chipStyle(activeCategory === 'all', 'var(--color-accent-teal)')}>All</button>
                {ALL_CATEGORIES.map(cat => (
                  <button key={cat} onClick={() => setActiveCategory(cat)} style={chipStyle(activeCategory === cat, categoryColors[cat])}>
                    {CATEGORY_LABELS[cat]}
                  </button>
                ))}
              </div>
              {/* Date filter row */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input type="date" value={mobileFilterDate} onChange={e => setMobileFilterDate(e.target.value)}
                  style={{ flex: 1, padding: '7px 10px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-neutral)', background: 'var(--surface-elevated)', fontSize: '0.84rem', color: mobileFilterDate ? 'var(--color-text-primary)' : 'var(--color-text-muted)', fontFamily: 'var(--font-stack)', boxSizing: 'border-box' }} />
                {mobileFilterDate && (
                  <button onClick={() => setMobileFilterDate('')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)', padding: 4, display: 'flex', alignItems: 'center' }}>
                    <X size={16} />
                  </button>
                )}
              </div>
            </div>
            {filtered.length === 0 ? (
              <div style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--color-text-muted)' }}>
                <div style={{ fontSize: '1.4rem', marginBottom: 8 }}>📅</div>
                <div style={{ fontWeight: 500, fontSize: '0.9rem' }}>No events found</div>
                <button onClick={() => { setQuery(''); setActiveCategory('all'); setMobileFilterDate(''); }} style={{ marginTop: 8, fontSize: '0.8rem', color: 'var(--color-accent-teal)', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'var(--font-stack)' }}>Clear filters</button>
              </div>
            ) : filtered.map(event => (
              <EventCard key={event.id} event={event} isSelected={selectedEvent?.id === event.id}
                onSelect={() => setSelectedEvent(selectedEvent?.id === event.id ? null : event)}
                onGoing={e => handleGoing(event, e)} />
            ))}
          </div>
        )}

        {/* Calendar tab */}
        {mobileTab === 'calendar' && (
          <div style={{ flex: 1, overflowY: 'auto', padding: '12px 12px 24px' }}>
            <CalendarView
              events={filteredForCalendar}
              selectedEvent={selectedEvent}
              onSelectEvent={setSelectedEvent}
              onGoing={handleGoing}
              onDateSelect={date => setMobileFilterDate(date)}
            />
          </div>
        )}
      </div>
    );
  }

  // ── Desktop layout ─────────────────────────────────────────────────────────
  return (
    <div style={{ minHeight: '100vh', background: 'var(--color-bg-main)' }}>
      <StudentNav />
      <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />

      <div className="events-outer" style={{ display: 'flex', height: 'calc(100vh - 60px)', position: 'relative', overflow: 'hidden' }}>
        {/* Sidebar toggle button */}
        <button
          className="events-toggle-btn"
          onClick={() => setSidebarOpen(o => !o)}
          aria-label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
          style={{
            position: 'absolute', top: 14,
            left: sidebarOpen ? 390 : 10,
            zIndex: 500, transition: 'left 0.3s ease',
            display: 'flex', alignItems: 'center', gap: 5,
            padding: '7px 10px', borderRadius: 'var(--radius-md)',
            background: 'var(--surface-elevated)', border: '1px solid var(--border-neutral)',
            boxShadow: 'var(--shadow-2)', cursor: 'pointer',
            color: 'var(--color-text-secondary)', fontSize: '0.78rem', fontWeight: 600,
            fontFamily: 'var(--font-stack)',
          }}
        >
          {sidebarOpen ? <List size={16} /> : <MapPin size={16} />}
        </button>

        {/* Left panel / sidebar */}
        <div
          className={`events-sidebar${sidebarOpen ? ' sidebar-open' : ''}`}
          style={{
            width: 380, flexShrink: 0,
            display: 'flex', flexDirection: 'column',
            background: 'var(--color-bg-main)',
            borderRight: '1px solid var(--border-neutral)',
            transition: 'width 0.3s ease, transform 0.3s ease, opacity 0.25s ease',
            overflow: sidebarOpen ? 'auto' : 'hidden',
            ...(sidebarOpen ? {} : { width: 0, opacity: 0, pointerEvents: 'none' }),
          }}
        >
          <div style={{ padding: '20px 18px 14px', borderBottom: '1px solid var(--border-neutral)', position: 'sticky', top: 0, background: 'var(--color-bg-main)', zIndex: 10 }}>
            <div style={{ marginBottom: 12 }}>
              <h1 style={{ fontWeight: 700, fontSize: '1.1rem', color: 'var(--color-text-primary)' }}>Events in Norrköping</h1>
            </div>
            <div style={{ display: 'flex', gap: 4, marginBottom: 10, background: 'var(--color-bg-secondary)', borderRadius: 'var(--radius-md)', padding: 3 }}>
              <button onClick={() => setViewMode('list')} style={{
                flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5,
                padding: '6px 0', borderRadius: 'var(--radius-sm)',
                background: viewMode === 'list' ? 'var(--surface-elevated)' : 'transparent',
                border: viewMode === 'list' ? '1px solid var(--border-neutral)' : '1px solid transparent',
                color: viewMode === 'list' ? 'var(--color-text-primary)' : 'var(--color-text-muted)',
                fontWeight: viewMode === 'list' ? 600 : 400, fontSize: '0.8rem', cursor: 'pointer',
                fontFamily: 'var(--font-stack)', boxShadow: viewMode === 'list' ? 'var(--shadow-1)' : 'none',
                transition: 'all 150ms',
              }}>
                <List size={13} /> List
              </button>
              <button onClick={() => setViewMode('calendar')} style={{
                flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5,
                padding: '6px 0', borderRadius: 'var(--radius-sm)',
                background: viewMode === 'calendar' ? 'var(--surface-elevated)' : 'transparent',
                border: viewMode === 'calendar' ? '1px solid var(--border-neutral)' : '1px solid transparent',
                color: viewMode === 'calendar' ? 'var(--color-text-primary)' : 'var(--color-text-muted)',
                fontWeight: viewMode === 'calendar' ? 600 : 400, fontSize: '0.8rem', cursor: 'pointer',
                fontFamily: 'var(--font-stack)', boxShadow: viewMode === 'calendar' ? 'var(--shadow-1)' : 'none',
                transition: 'all 150ms',
              }}>
                <CalendarDays size={13} /> Calendar
              </button>
            </div>
            <div style={{ position: 'relative', marginBottom: 10 }}>
              <Search size={14} color="var(--color-text-muted)" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }} />
              <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search events..."
                style={{ width: '100%', padding: '7px 10px 7px 30px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-neutral)', background: 'var(--surface-elevated)', fontSize: '0.86rem', color: 'var(--color-text-primary)', fontFamily: 'var(--font-stack)', outline: 'none', boxSizing: 'border-box' }} />
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button onClick={() => setActiveCategory('all')} style={chipStyle(activeCategory === 'all', 'var(--color-accent-teal)')}>All</button>
              {ALL_CATEGORIES.map(cat => (
                <button key={cat} onClick={() => setActiveCategory(cat)} style={chipStyle(activeCategory === cat, categoryColors[cat])}>
                  {CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>
          </div>

          <div style={{ flex: 1, padding: '10px 14px' }}>
            {viewMode === 'calendar' ? (
              <CalendarView events={filtered} selectedEvent={selectedEvent} onSelectEvent={setSelectedEvent} onGoing={handleGoing} />
            ) : filtered.length === 0 ? (
              <div style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--color-text-muted)' }}>
                <div style={{ fontSize: '1.4rem', marginBottom: 8 }}>📅</div>
                <div style={{ fontWeight: 500, fontSize: '0.9rem' }}>No events found</div>
                <button onClick={() => { setQuery(''); setActiveCategory('all'); }} style={{ marginTop: 8, fontSize: '0.8rem', color: 'var(--color-accent-teal)', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'var(--font-stack)' }}>Clear filters</button>
              </div>
            ) : filtered.map(event => (
              <EventCard key={event.id} event={event} isSelected={selectedEvent?.id === event.id}
                onSelect={() => setSelectedEvent(selectedEvent?.id === event.id ? null : event)}
                onGoing={e => handleGoing(event, e)} />
            ))}
          </div>
        </div>

        {/* Map */}
        <div className="events-map-area" style={{ flex: 1, position: 'relative', minWidth: 0 }}>
          <div ref={mapRef} style={{ width: '100%', height: '100%' }} />
          {!leafletLoaded && (
            <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--color-bg-secondary)', zIndex: 5 }}>
              <div style={{ textAlign: 'center', color: 'var(--color-text-muted)' }}>
                <MapPin size={28} style={{ margin: '0 auto 10px', opacity: 0.4 }} />
                <div style={{ fontSize: '0.88rem' }}>Loading map…</div>
              </div>
            </div>
          )}
          {selectedEvent && (
            <EventDetailPopup event={selectedEvent} onClose={() => setSelectedEvent(null)} onGoing={e => handleGoing(selectedEvent, e)} />
          )}
        </div>
      </div>
    </div>
  );
}

function GoingButton({ event, onGoing }: { event: Event; onGoing: (e: React.MouseEvent) => void }) {
  const { isAccountEventSaved } = useAuth();
  const going = isAccountEventSaved(event.id);
  return (
    <button onClick={onGoing} style={{
      width: '100%', padding: '9px', borderRadius: 'var(--radius-md)',
      background: going ? 'rgba(30,139,122,0.1)' : 'var(--color-bg-secondary)',
      border: `1px solid ${going ? 'rgba(30,139,122,0.3)' : 'var(--border-neutral)'}`,
      color: going ? 'var(--color-accent-teal)' : 'var(--color-text-secondary)',
      cursor: 'pointer', fontWeight: 600, fontSize: '0.85rem', fontFamily: 'var(--font-stack)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7,
      transition: 'all 150ms',
    }}>
      {going ? <><CheckCircle size={15} /> Not Going</> : <><Bookmark size={15} /> I'm Going</>}
    </button>
  );
}

function EventDetailPopup({ event, onClose, onGoing }: {
  event: Event;
  onClose: () => void;
  onGoing: (e: React.MouseEvent) => void;
}) {
  const [descExpanded, setDescExpanded] = useState(false);
  const [showComments, setShowComments] = useState(false);
  useEffect(() => { setDescExpanded(false); setShowComments(false); }, [event.id]);

  const color = categoryColors[event.category] || '#888';
  const hasUrl = !!event.registrationUrl;
  const longDesc = event.description && event.description.length > 180;

  const DEMO_COMMENTS = [
    { author: 'Alex', text: 'Count me in!' },
    { author: 'Anton', text: 'I will be there!' },
  ];
  const [commentInput, setCommentInput] = useState('');

  return (
    <div style={{
      position: 'absolute', bottom: 20, right: 20, width: 320, zIndex: 900,
      background: 'var(--surface-elevated)', borderRadius: 'var(--radius-xl)',
      border: '1px solid var(--border-neutral)', boxShadow: '0 16px 48px rgba(10,25,20,0.16)',
      overflow: 'hidden', maxHeight: 'calc(100% - 40px)',
      display: 'flex', flexDirection: 'column',
    }}>
      <div style={{ height: 5, background: `linear-gradient(90deg, ${color}, ${color}99)`, flexShrink: 0 }} />

      {showComments ? (
        <div style={{ padding: '16px 18px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button onClick={() => setShowComments(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '2px 4px', color: 'var(--color-text-muted)', fontFamily: 'var(--font-stack)', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: 4 }}>
              ← Back
            </button>
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--color-text-primary)', marginBottom: 2 }}>{event.title}</div>
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Comments</div>
          </div>
          {/* Demo comments */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {DEMO_COMMENTS.map((c, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                <div style={{ width: 28, height: 28, borderRadius: 999, background: 'var(--color-accent-teal)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem', fontWeight: 700, color: '#fff', flexShrink: 0 }}>
                  {c.author[0]}
                </div>
                <div style={{ background: 'var(--color-bg-secondary)', borderRadius: 'var(--radius-md)', padding: '8px 10px', flex: 1 }}>
                  <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--color-text-primary)', marginBottom: 2 }}>{c.author}</div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)' }}>{c.text}</div>
                </div>
              </div>
            ))}
          </div>
          {/* Comment input */}
          <div style={{ display: 'flex', gap: 8, marginTop: 'auto', paddingTop: 8, borderTop: '1px solid var(--border-divider)' }}>
            <input
              value={commentInput}
              onChange={e => setCommentInput(e.target.value)}
              placeholder="Write a comment..."
              style={{ flex: 1, padding: '8px 10px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-neutral)', background: 'var(--color-bg-secondary)', fontSize: '0.82rem', color: 'var(--color-text-primary)', fontFamily: 'var(--font-stack)', outline: 'none' }}
            />
            <button style={{ padding: '8px 12px', borderRadius: 'var(--radius-md)', background: 'var(--color-accent-teal)', color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 600, fontSize: '0.82rem', fontFamily: 'var(--font-stack)', flexShrink: 0 }}>
              Post
            </button>
          </div>
        </div>
      ) : (
        <div style={{ padding: '16px 18px', overflowY: 'auto', flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 12 }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--color-text-primary)', marginBottom: 3 }}>{event.title}</div>
              <span style={{ fontSize: '0.7rem', padding: '2px 8px', background: `${color}18`, color, borderRadius: 'var(--radius-pill)', fontWeight: 600 }}>
                {CATEGORY_LABELS[event.category]}
              </span>
            </div>
            <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: 'var(--color-text-muted)', marginTop: -4, marginRight: -4, flexShrink: 0 }}>
              <X size={16} />
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.82rem', color: 'var(--color-text-secondary)' }}>
              <Calendar size={13} color="var(--color-accent-teal)" />
              {formatEventDate(event.startDateTime, event.endDateTime)}
            </div>
            {event.venue && (
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: '0.82rem', color: 'var(--color-text-secondary)' }}>
                <MapPin size={13} color="var(--color-accent-teal)" style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{event.venue}{event.address && event.address !== event.venue ? `, ${event.address}` : ''}</span>
              </div>
            )}
          </div>
          {event.description && (
            <div style={{ marginBottom: 12 }}>
              <p style={{
                fontSize: '0.82rem', color: 'var(--color-text-muted)', lineHeight: 1.6, margin: 0,
                ...(descExpanded ? {} : { display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }),
              }}>
                {event.description}
              </p>
              {longDesc && (
                <button onClick={() => setDescExpanded(x => !x)} style={{
                  background: 'none', border: 'none', cursor: 'pointer', padding: '4px 0 0',
                  fontSize: '0.78rem', color: 'var(--color-accent-teal)', fontWeight: 600,
                  fontFamily: 'var(--font-stack)', display: 'flex', alignItems: 'center', gap: 3,
                }}>
                  {descExpanded ? <><ChevronUp size={12} /> Show less</> : <><ChevronDown size={12} /> Read more</>}
                </button>
              )}
            </div>
          )}
          <GoingButton event={event} onGoing={onGoing} />
          {hasUrl && (
            <a href={event.registrationUrl} target="_blank" rel="noopener noreferrer"
              style={{
                marginTop: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                padding: '8px', borderRadius: 'var(--radius-md)', background: 'transparent',
                border: '1px solid var(--border-neutral)', color: 'var(--color-text-secondary)',
                fontWeight: 500, fontSize: '0.82rem', textDecoration: 'none', fontFamily: 'var(--font-stack)',
                transition: 'all 150ms',
              }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = color; e.currentTarget.style.color = color; }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border-neutral)'; e.currentTarget.style.color = 'var(--color-text-secondary)'; }}
            >
              <ExternalLink size={13} /> View Original Event
            </a>
          )}
          <button
            onClick={() => setShowComments(true)}
            style={{
              marginTop: 8, width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
              padding: '8px', borderRadius: 'var(--radius-md)', background: 'transparent',
              border: '1px solid var(--border-neutral)', color: 'var(--color-text-secondary)',
              fontWeight: 500, fontSize: '0.82rem', fontFamily: 'var(--font-stack)',
              cursor: 'pointer', transition: 'all 150ms',
            }}
            onMouseEnter={e => { e.currentTarget.style.borderColor = color; e.currentTarget.style.color = color; }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border-neutral)'; e.currentTarget.style.color = 'var(--color-text-secondary)'; }}
          >
            💬 View Comments
          </button>
        </div>
      )}
    </div>
  );
}

const chipStyle = (active: boolean, color: string): React.CSSProperties => ({
  padding: '4px 10px', borderRadius: 'var(--radius-pill)', fontSize: '0.74rem',
  border: `1px solid ${active ? color : 'var(--border-neutral)'}`,
  background: active ? `${color}18` : 'var(--surface-elevated)',
  color: active ? color : 'var(--color-text-muted)',
  fontWeight: active ? 600 : 400, cursor: 'pointer', fontFamily: 'var(--font-stack)',
  transition: 'all 150ms',
});

function CalendarView({ events, selectedEvent, onSelectEvent, onGoing, onDateSelect }: {
  events: Event[];
  selectedEvent: Event | null;
  onSelectEvent: (e: Event | null) => void;
  onGoing: (event: Event, e: React.MouseEvent) => void;
  onDateSelect?: (date: string) => void;
}) {
  const [viewDate, setViewDate] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const startOffset = (firstDay + 6) % 7;

  const eventsByDay = useMemo(() => {
    const map: Record<number, Event[]> = {};
    events.forEach(e => {
      const d = new Date(e.startDateTime);
      if (d.getFullYear() === year && d.getMonth() === month) {
        const day = d.getDate();
        if (!map[day]) map[day] = [];
        map[day].push(e);
      }
    });
    return map;
  }, [events, year, month]);

  const monthName = viewDate.toLocaleString('en', { month: 'long', year: 'numeric' });
  const today = new Date();
  const cells = Array.from({ length: startOffset + daysInMonth }, (_, i) =>
    i < startOffset ? null : i - startOffset + 1
  );

  const selectedDayEvents = selectedDay
    ? (eventsByDay[selectedDay] || []).sort((a, b) => new Date(a.startDateTime).getTime() - new Date(b.startDateTime).getTime())
    : [];

  const handleDayClick = (day: number) => {
    const isSelected = selectedDay === day;
    setSelectedDay(isSelected ? null : day);
    if (onDateSelect) {
      const pad = (n: number) => String(n).padStart(2, '0');
      onDateSelect(isSelected ? '' : `${year}-${pad(month + 1)}-${pad(day)}`);
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <button onClick={() => { setViewDate(new Date(year, month - 1, 1)); setSelectedDay(null); }} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px 8px', borderRadius: 'var(--radius-sm)', color: 'var(--color-text-secondary)', fontSize: '1.1rem', fontFamily: 'var(--font-stack)', lineHeight: 1 }}>‹</button>
        <span style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--color-text-primary)' }}>{monthName}</span>
        <button onClick={() => { setViewDate(new Date(year, month + 1, 1)); setSelectedDay(null); }} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px 8px', borderRadius: 'var(--radius-sm)', color: 'var(--color-text-secondary)', fontSize: '1.1rem', fontFamily: 'var(--font-stack)', lineHeight: 1 }}>›</button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 2, marginBottom: 4 }}>
        {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map(d => (
          <div key={d} style={{ textAlign: 'center', fontSize: '0.68rem', fontWeight: 700, color: 'var(--color-text-muted)', padding: '2px 0' }}>{d}</div>
        ))}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 2, marginBottom: 16 }}>
        {cells.map((day, i) => {
          if (!day) return <div key={`empty-${i}`} />;
          const dayEvents = eventsByDay[day] || [];
          const isToday = today.getDate() === day && today.getMonth() === month && today.getFullYear() === year;
          const isSelected = selectedDay === day;
          const dotColors = [...new Set(dayEvents.map(e => categoryColors[e.category] || '#888'))].slice(0, 4);
          return (
            <div key={day} onClick={() => handleDayClick(day)} style={{
              minHeight: 42, padding: '4px 2px 2px', borderRadius: 6,
              background: isSelected ? 'rgba(30,139,122,0.12)' : isToday ? 'rgba(30,139,122,0.06)' : 'var(--surface-elevated)',
              border: `1px solid ${isSelected ? 'rgba(30,139,122,0.4)' : isToday ? 'rgba(30,139,122,0.25)' : 'var(--border-neutral)'}`,
              cursor: dayEvents.length > 0 ? 'pointer' : 'default',
              display: 'flex', flexDirection: 'column', alignItems: 'center',
              transition: 'all 120ms',
            }}>
              <div style={{ fontSize: '0.72rem', fontWeight: isToday || isSelected ? 700 : 400, color: isSelected || isToday ? 'var(--color-accent-teal)' : 'var(--color-text-secondary)', marginBottom: 3 }}>{day}</div>
              {dotColors.length > 0 && (
                <div style={{ display: 'flex', gap: 2, flexWrap: 'wrap', justifyContent: 'center' }}>
                  {dotColors.map((color, ci) => (
                    <div key={ci} style={{ width: 5, height: 5, borderRadius: '50%', background: color, flexShrink: 0 }} />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {selectedDay !== null && (
        <div>
          <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 10 }}>
            {new Date(year, month, selectedDay).toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' })}
          </div>
          {selectedDayEvents.length === 0 ? (
            <div style={{ padding: '16px', textAlign: 'center', color: 'var(--color-text-muted)', fontSize: '0.86rem', background: 'var(--color-bg-secondary)', borderRadius: 'var(--radius-md)' }}>
              No events scheduled for this day.
            </div>
          ) : selectedDayEvents.map(event => (
            <EventCard key={event.id} event={event} isSelected={selectedEvent?.id === event.id}
              onSelect={() => onSelectEvent(selectedEvent?.id === event.id ? null : event)}
              onGoing={e => onGoing(event, e)} />
          ))}
        </div>
      )}
    </div>
  );
}
