import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  Ticket, CalendarDays, MapPin, Search, LogOut, Plus, X, Sparkles,
  LayoutDashboard, BookmarkCheck, SlidersHorizontal, Pencil, Trash2,
  Armchair, RotateCcw,
} from 'lucide-react';
import { api, getToken } from './lib/api';

type User = { id: number; name: string; email: string; role: 'user' | 'admin' };
type Event = {
  id: number; event_code: string; name: string; venue: string; category: string;
  starts_at: string; ticket_price: number; seats_available: number;
};
type Booking = {
  id: number; tickets: number; total_price: number; booked_at: string; status: string;
  event_name: string; venue: string; starts_at: string; event_code: string;
};
type EventForm = {
  event_code: string; name: string; venue: string; category: string;
  starts_at: string; ticket_price: string; seats_available: string;
};

const blankEvent: EventForm = {
  event_code: '', name: '', venue: '', category: 'concert', starts_at: '',
  ticket_price: '', seats_available: '',
};
const money = (n: number) => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', maximumFractionDigits: 0,
}).format(n);
const date = (s: string) => new Date(s).toLocaleString('en-IN', {
  day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
});
const toLocalDateTime = (value: string) => {
  const d = new Date(value);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong';

export default function App() {
  const [user, setUser] = useState<User | null>(() => {
    try { return JSON.parse(localStorage.getItem('user') || 'null'); } catch { return null; }
  });
  const [events, setEvents] = useState<Event[]>([]);
  const [discoverEvents, setDiscoverEvents] = useState<Event[]>([]);
  const [searchRevision, setSearchRevision] = useState(0);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [tab, setTab] = useState<'discover' | 'bookings' | 'admin'>('discover');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' });
  const [bookingId, setBookingId] = useState<number | null>(null);
  const [ticketCount, setTicketCount] = useState(1);
  const [showEventForm, setShowEventForm] = useState(false);
  const [editingEventId, setEditingEventId] = useState<number | null>(null);
  const [eventForm, setEventForm] = useState<EventForm>(blankEvent);
  const [saving, setSaving] = useState(false);
  const [seatsEventId, setSeatsEventId] = useState<number | null>(null);
  const [seatsToAdd, setSeatsToAdd] = useState('');
  const [addingSeats, setAddingSeats] = useState(false);

  const load = async () => {
    if (!getToken()) return;
    try {
      const [eventRows, bookingRows] = await Promise.all([
        api<Event[]>('/events'), api<Booking[]>('/bookings/me'),
      ]);
      setEvents(eventRows);
      setBookings(bookingRows);
    } catch (e) { setError(errorMessage(e)); }
  };

  useEffect(() => { void load(); }, [user]);

  const refresh = async () => { await load(); setSearchRevision(value => value + 1); };

  // Search is performed by the API so every filter is supported server-side.
  useEffect(() => {
    if (!user) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      const params = new URLSearchParams();
      if (query.trim()) params.set('q', query.trim());
      if (category) params.set('category', category);
      if (dateFrom) params.set('from', new Date(`${dateFrom}T00:00:00`).toISOString());
      if (dateTo) params.set('to', new Date(`${dateTo}T23:59:59.999`).toISOString());
      if (minPrice !== '') params.set('minPrice', minPrice);
      if (maxPrice !== '') params.set('maxPrice', maxPrice);
      try {
        const rows = await api<Event[]>(`/events/search?${params.toString()}`);
        if (active) setDiscoverEvents(rows);
      } catch (e) {
        if (active) setError(errorMessage(e));
      }
    }, 250);
    return () => { active = false; window.clearTimeout(timer); };
  }, [user, query, category, dateFrom, dateTo, minPrice, maxPrice, searchRevision]);

  const notify = (text: string) => { setMessage(text); setError(''); window.setTimeout(() => setMessage(''), 3500); };
  const fail = (e: unknown) => { setError(errorMessage(e)); setMessage(''); };
  const clearFilters = () => {
    setQuery(''); setCategory(''); setDateFrom(''); setDateTo(''); setMinPrice(''); setMaxPrice('');
  };
  const hasFilters = Boolean(query || category || dateFrom || dateTo || minPrice || maxPrice);

  async function authenticate() {
    try {
      const result = await api<{ user: User; token: string }>(`/auth/${authMode}`, {
        method: 'POST', body: JSON.stringify(authForm),
      });
      localStorage.setItem('token', result.token);
      localStorage.setItem('user', JSON.stringify(result.user));
      setUser(result.user); setTab('discover');
    } catch (e) { fail(e); }
  }

  function logout() {
    localStorage.removeItem('token'); localStorage.removeItem('user');
    setUser(null); setEvents([]); setDiscoverEvents([]); setBookings([]);
  }

  async function book() {
    if (bookingId === null) return;
    try {
      await api(`/events/${bookingId}/book`, {
        method: 'POST', body: JSON.stringify({ tickets: ticketCount }),
      });
      setBookingId(null); notify('Your tickets are confirmed.'); await refresh();
    } catch (e) { fail(e); }
  }

  async function cancel(id: number) {
    try {
      await api(`/bookings/${id}/cancel`, { method: 'POST' });
      notify('Booking cancelled and seats released.'); await refresh();
    } catch (e) { fail(e); }
  }

  async function deleteEvent(event: Event) {
    if (!window.confirm(`Delete "${event.name}"? This action cannot be undone.`)) return;
    try {
      await api(`/events/${event.id}`, { method: 'DELETE' });
      notify('Event deleted.'); await refresh();
    } catch (e) { fail(e); }
  }

  function openAddSeats(event: Event) {
    setSeatsEventId(event.id); setSeatsToAdd(''); setError('');
  }

  async function submitAddSeats(e: FormEvent) {
    e.preventDefault();
    const seats = Number(seatsToAdd);
    if (seatsEventId === null || !Number.isInteger(seats) || seats < 1) {
      fail(new Error('Enter a whole number greater than zero.')); return;
    }
    setAddingSeats(true);
    try {
      await api(`/events/${seatsEventId}/add-seats`, { method: 'POST', body: JSON.stringify({ seats }) });
      setSeatsEventId(null); setSeatsToAdd(''); notify(`${seats} seats added successfully.`); await refresh();
    } catch (e) { fail(e); }
    finally { setAddingSeats(false); }
  }

  function openCreateForm() {
    setEditingEventId(null); setEventForm(blankEvent); setError(''); setShowEventForm(true);
  }

  function openEditForm(event: Event) {
    setEditingEventId(event.id);
    setEventForm({
      event_code: event.event_code, name: event.name, venue: event.venue,
      category: event.category, starts_at: toLocalDateTime(event.starts_at),
      ticket_price: String(event.ticket_price), seats_available: String(event.seats_available),
    });
    setError(''); setShowEventForm(true);
  }

  async function saveEvent(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...eventForm,
        starts_at: new Date(eventForm.starts_at).toISOString(),
        ticket_price: Number(eventForm.ticket_price),
        seats_available: Number(eventForm.seats_available),
      };
      if (editingEventId !== null) {
        await api(`/events/${editingEventId}`, { method: 'PUT', body: JSON.stringify(payload) });
        notify('Event details updated successfully.');
      } else {
        await api('/events', { method: 'POST', body: JSON.stringify(payload) });
        notify('Event published successfully.');
      }
      setShowEventForm(false); setEditingEventId(null); setEventForm(blankEvent); await refresh();
    } catch (e) { fail(e); }
    finally { setSaving(false); }
  }

  if (!user) return (
    <main className="auth-shell">
      <section className="auth-art">
        <div className="brand"><span className="brand-icon"><Ticket size={21} /></span> encore<span className="brand-dot">.</span></div>
        <div className="auth-copy">
          <span className="eyebrow"><Sparkles size={14} /> YOUR NEXT GREAT NIGHT</span>
          <h1>Make room<br />for <em>memories.</em></h1>
          <p>Discover experiences worth showing up for. Your next favourite moment starts here.</p>
          <div className="auth-stats"><div><b>Live</b><small>Experiences</small></div><div><b>Easy</b><small>Booking</small></div><div><b>Instant</b><small>Confirmation</small></div></div>
        </div>
        <div className="art-note">GOOD NIGHTS. GREAT STORIES. ™</div>
      </section>
      <section className="auth-panel">
        <div className="auth-box">
          <div className="mobile-brand brand"><span className="brand-icon"><Ticket size={20} /></span> encore<span className="brand-dot">.</span></div>
          <span className="eyebrow">WELCOME {authMode === 'login' ? 'BACK' : 'ABOARD'}</span>
          <h2>{authMode === 'login' ? 'Sign in to encore' : 'Create your account'}</h2>
          <p className="muted">{authMode === 'login' ? 'Your next experience is just a moment away.' : 'Join in and find something unforgettable.'}</p>
          {authMode === 'register' && <label>Full name<input value={authForm.name} onChange={e => setAuthForm({ ...authForm, name: e.target.value })} placeholder="Your name" /></label>}
          <label>Email address<input type="email" value={authForm.email} onChange={e => setAuthForm({ ...authForm, email: e.target.value })} placeholder="you@example.com" /></label>
          <label>Password<input type="password" value={authForm.password} onChange={e => setAuthForm({ ...authForm, password: e.target.value })} placeholder="At least 8 characters" /></label>
          {error && <div className="alert error">{error}</div>}
          <button className="primary full" onClick={authenticate}>{authMode === 'login' ? 'Sign in' : 'Create account'} <span>→</span></button>
          <p className="switch-auth">{authMode === 'login' ? 'New to encore?' : 'Already have an account?'} <button onClick={() => { setAuthMode(authMode === 'login' ? 'register' : 'login'); setError(''); }}>{authMode === 'login' ? 'Create account' : 'Sign in'}</button></p>
          <p className="auth-foot">By continuing, you agree to our terms and privacy policy.</p>
        </div>
      </section>
    </main>
  );

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-icon"><Ticket size={20} /></span> encore<span className="brand-dot">.</span></div>
        <div className="side-label">MENU</div>
        <button className={`nav-item ${tab === 'discover' ? 'active' : ''}`} onClick={() => setTab('discover')}><LayoutDashboard size={18} /> Discover</button>
        <button className={`nav-item ${tab === 'bookings' ? 'active' : ''}`} onClick={() => setTab('bookings')}><BookmarkCheck size={18} /> My bookings <span className="nav-count">{bookings.filter(b => b.status === 'confirmed').length}</span></button>
        {user.role === 'admin' && <><div className="side-label space-top">MANAGEMENT</div><button className={`nav-item ${tab === 'admin' ? 'active' : ''}`} onClick={() => setTab('admin')}><SlidersHorizontal size={18} /> Manage events</button></>}
        <div className="sidebar-bottom"><div className="profile"><div className="avatar">{user.name[0].toUpperCase()}</div><div className="profile-info"><b>{user.name}</b><small>{user.role === 'admin' ? 'Administrator' : 'Member'}</small></div><button className="icon-btn" onClick={logout} title="Sign out"><LogOut size={17} /></button></div></div>
      </aside>

      <main className="main-area">
        <header className="topbar"><div><span className="breadcrumb">Workspace / </span><b>{tab === 'discover' ? 'Discover events' : tab === 'bookings' ? 'My bookings' : 'Manage events'}</b></div><div className="top-user"><span className="online-dot" /> All systems operational <div className="avatar small">{user.name[0].toUpperCase()}</div></div></header>
        <div className="content">
          <div className="welcome-row">
            <div><span className="eyebrow">{tab === 'discover' ? 'THE WORLD IS YOUR STAGE' : tab === 'bookings' ? 'YOUR PLANS' : 'EVENT CONTROL'}</span><h1>{tab === 'discover' ? 'Find your next experience.' : tab === 'bookings' ? 'Your tickets, all in one place.' : 'Manage experiences.'}</h1><p className="muted">{tab === 'discover' ? 'Explore events, book your spot, and make it a night to remember.' : tab === 'bookings' ? 'Everything you have booked, organised in one place.' : 'Create events and keep track of available seats.'}</p></div>
            {tab === 'admin' && <button className="primary" onClick={openCreateForm}><Plus size={17} /> Add event</button>}
          </div>
          {message && <div className="alert success">{message}</div>}
          {error && <div className="alert error">{error}</div>}

          {tab === 'discover' && <>
            <div className="hero-banner"><div className="hero-overlay" /><div className="hero-text"><span className="eyebrow light">CURATED FOR YOUR CALENDAR</span><h2>Life happens<br />outside the screen.</h2><p>Find the moments that make the story.</p><button className="hero-button" onClick={() => document.getElementById('event-list')?.scrollIntoView({ behavior: 'smooth' })}>Explore events <span>↗</span></button></div><div className="hero-stamp">MAKE<br />IT<br /><i>COUNT.</i></div></div>
            <div className="section-head" id="event-list"><div><h2>Upcoming events <span className="count-pill">{discoverEvents.length}</span></h2><p className="muted">Handpicked experiences, coming your way.</p></div></div>
            <div className="event-filters">
              <div className="search-box"><Search size={17} /><input placeholder="Search event name, venue or category" value={query} onChange={e => setQuery(e.target.value)} /></div>
              <label>Category<select value={category} onChange={e => setCategory(e.target.value)}><option value="">All categories</option>{['concert', 'conference', 'sports', 'theatre'].map(c => <option key={c} value={c}>{c[0].toUpperCase() + c.slice(1)}</option>)}</select></label>
              <label>From<input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} /></label>
              <label>To<input type="date" min={dateFrom || undefined} value={dateTo} onChange={e => setDateTo(e.target.value)} /></label>
              <label>Min price<input type="number" min="0" placeholder="₹ 0" value={minPrice} onChange={e => setMinPrice(e.target.value)} /></label>
              <label>Max price<input type="number" min="0" placeholder="No limit" value={maxPrice} onChange={e => setMaxPrice(e.target.value)} /></label>
              {hasFilters && <button className="clear-filters" onClick={clearFilters}><RotateCcw size={13} /> Clear</button>}
            </div>
            <div className="event-grid">{discoverEvents.map((event, i) => <article className="event-card" key={event.id}>
              <div className={`event-cover cover-${i % 4}`}><span className="cover-category">{event.category}</span><span className="cover-number">{String(i + 1).padStart(2, '0')}</span><div className="cover-word">{event.category === 'concert' ? 'LIVE.' : event.category === 'sports' ? 'PLAY.' : event.category === 'theatre' ? 'STAGE.' : 'IDEAS.'}</div></div>
              <div className="event-info"><div className="event-date"><CalendarDays size={14} />{date(event.starts_at)}</div><h3>{event.name}</h3><div className="venue"><MapPin size={14} />{event.venue}</div><div className="event-bottom"><div><b>{money(event.ticket_price)}</b><small> / ticket</small></div><div className="seat-status"><span className={event.seats_available ? 'seat-dot' : 'seat-dot sold'} />{event.seats_available} left</div></div>
                <button className="book-button" disabled={!event.seats_available || new Date(event.starts_at) <= new Date()} onClick={() => { setBookingId(event.id); setTicketCount(1); }}>{event.seats_available ? 'Book tickets' : 'Sold out'} <span>→</span></button>
              </div></article>)}</div>
            {!discoverEvents.length && <div className="empty"><Ticket size={30} /><h3>No events found</h3><p>Try changing your search or filters.</p>{hasFilters && <button className="primary" onClick={clearFilters}>Clear filters</button>}</div>}
          </>}

          {tab === 'bookings' && <div className="booking-list">{bookings.map(b => <article className="booking-card" key={b.id}><div className="booking-icon"><Ticket size={23} /></div><div className="booking-details"><div className="booking-title"><h3>{b.event_name}</h3><span className={`status ${b.status}`}>{b.status}</span></div><p><CalendarDays size={14} />{date(b.starts_at)} <span className="bullet">·</span><MapPin size={14} />{b.venue}</p><small>{b.tickets} ticket(s) · Booked {date(b.booked_at)}</small></div><div className="booking-price"><b>{money(b.total_price)}</b>{b.status === 'confirmed' && new Date(b.starts_at) > new Date() && <button className="cancel-btn" onClick={() => cancel(b.id)}>Cancel booking</button>}</div></article>)}
            {!bookings.length && <div className="empty"><BookmarkCheck size={30} /><h3>No bookings yet</h3><p>Your next great experience is waiting.</p><button className="primary" onClick={() => setTab('discover')}>Discover events</button></div>}
          </div>}

          {tab === 'admin' && user.role === 'admin' && <>
            <div className="admin-summary"><div><span>UPCOMING EVENTS</span><b>{events.length}</b></div><div><span>TOTAL AVAILABLE SEATS</span><b>{events.reduce((sum, event) => sum + event.seats_available, 0)}</b></div><div><span>SOLD OUT</span><b>{events.filter(event => event.seats_available === 0).length}</b></div></div>
            <div className="admin-table"><div className="table-head"><span>EVENT</span><span>DATE & VENUE</span><span>PRICE</span><span>INVENTORY & ACTIONS</span></div>
              {events.map(event => <div className="table-row" key={event.id}><div><b>{event.name}</b><small>{event.event_code} · {event.category}</small></div><div>{date(event.starts_at)}<small>{event.venue}</small></div><div>{money(event.ticket_price)}</div><div><span className="inventory-value"><Armchair size={13} /> {event.seats_available} seats</span><div className="row-actions"><button onClick={() => openAddSeats(event)}><Plus size={12} /> Add seats</button><button onClick={() => openEditForm(event)}><Pencil size={12} /> Edit</button><button className="danger-text" onClick={() => deleteEvent(event)}><Trash2 size={12} /> Delete</button></div></div></div>)}
              {!events.length && <div className="empty">No upcoming events. Add your first event.</div>}
            </div>
          </>}
        </div>
      </main>

      {bookingId !== null && <div className="modal-backdrop" onClick={() => setBookingId(null)}><div className="modal" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setBookingId(null)}><X size={18} /></button><span className="eyebrow">SECURE YOUR SPOT</span><h2>Book tickets</h2><p className="muted">Choose how many tickets you'd like to reserve.</p><label>Number of tickets<input type="number" min="1" max={events.find(e => e.id === bookingId)?.seats_available || 1} value={ticketCount} onChange={e => setTicketCount(Math.max(1, Math.min(Number(e.target.value) || 1, events.find(v => v.id === bookingId)?.seats_available || 1)))} /></label><div className="total-row"><span>Total amount</span><b>{money((events.find(e => e.id === bookingId)?.ticket_price || 0) * ticketCount)}</b></div><button className="primary full" onClick={book}>Confirm booking <span>→</span></button></div></div>}

      {seatsEventId !== null && <div className="modal-backdrop" onClick={() => setSeatsEventId(null)}><form className="modal" onSubmit={submitAddSeats} onClick={e => e.stopPropagation()}><button type="button" className="modal-close" onClick={() => setSeatsEventId(null)}><X size={18} /></button><span className="eyebrow">INVENTORY MANAGEMENT</span><h2>Add seats</h2><p className="muted">{events.find(event => event.id === seatsEventId)?.name}</p><label>Additional seats<input type="number" min="1" step="1" required autoFocus value={seatsToAdd} onChange={e => setSeatsToAdd(e.target.value)} placeholder="Enter number of seats" /></label><button className="primary full" type="submit" disabled={addingSeats}>{addingSeats ? 'Adding…' : 'Add seats'} <span>→</span></button></form></div>}

      {showEventForm && <div className="modal-backdrop" onClick={() => setShowEventForm(false)}><form className="modal create-modal" onSubmit={saveEvent} onClick={e => e.stopPropagation()}><button type="button" className="modal-close" onClick={() => setShowEventForm(false)}><X size={18} /></button><span className="eyebrow">ADMINISTRATION</span><h2>{editingEventId === null ? 'Create an event' : 'Edit event details'}</h2><p className="muted">{editingEventId === null ? 'Add the event information and publish it.' : 'Update event information. Manage inventory separately using Add seats.'}</p>
        <div className="form-grid"><label>Event code<input required maxLength={30} value={eventForm.event_code} onChange={e => setEventForm({ ...eventForm, event_code: e.target.value })} /></label><label>Event name<input required maxLength={120} value={eventForm.name} onChange={e => setEventForm({ ...eventForm, name: e.target.value })} /></label><label>Venue<input required maxLength={120} value={eventForm.venue} onChange={e => setEventForm({ ...eventForm, venue: e.target.value })} /></label><label>Category<select value={eventForm.category} onChange={e => setEventForm({ ...eventForm, category: e.target.value })}>{['concert', 'conference', 'sports', 'theatre'].map(c => <option key={c} value={c}>{c[0].toUpperCase() + c.slice(1)}</option>)}</select></label><label>Date & time<input type="datetime-local" required value={eventForm.starts_at} onChange={e => setEventForm({ ...eventForm, starts_at: e.target.value })} /></label><label>Ticket price (₹)<input type="number" min="0" step="0.01" required value={eventForm.ticket_price} onChange={e => setEventForm({ ...eventForm, ticket_price: e.target.value })} /></label><label>Available seats<input type="number" min="0" required disabled={editingEventId !== null} value={eventForm.seats_available} onChange={e => setEventForm({ ...eventForm, seats_available: e.target.value })} /></label></div>
        <button className="primary full" type="submit" disabled={saving}>{saving ? 'Saving…' : editingEventId === null ? 'Publish event' : 'Save changes'} <span>→</span></button>
      </form></div>}
    </div>
  );
}
