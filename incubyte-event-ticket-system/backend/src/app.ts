import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { db } from './db';
import { authenticate, adminOnly, signToken } from './auth';

export const app = express();
app.use(cors({ origin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173' }));
app.use(express.json());
const asyncRoute = (fn: express.RequestHandler): express.RequestHandler => (req,res,next) => Promise.resolve(fn(req,res,next)).catch(next);
const registerSchema = z.object({ name: z.string().trim().min(2).max(80), email: z.string().email().transform(v=>v.toLowerCase()), password: z.string().min(8).max(100) });
const eventSchema = z.object({ event_code:z.string().trim().min(2).max(30), name:z.string().trim().min(2).max(120), venue:z.string().trim().min(2).max(120), category:z.string().trim().min(2).max(50), starts_at:z.string().datetime({offset:true}), ticket_price:z.number().nonnegative(), seats_available:z.number().int().nonnegative() });
const positiveInt = z.number().int().min(1);
const now = () => new Date();
const eventHasStarted = (date: string) => new Date(date).getTime() <= now().getTime();
const eventSelect = `SELECT id,event_code,name,venue,category,starts_at,ticket_price,seats_available FROM events`;

app.get('/api/health', (_req,res) => res.json({ status:'ok' }));
app.post('/api/auth/register', asyncRoute((req,res) => {
 const parsed = registerSchema.safeParse(req.body); if (!parsed.success) return res.status(400).json({error:'Invalid registration details',details:parsed.error.flatten()});
 const {name,email,password}=parsed.data;
 if (db.prepare('SELECT id FROM users WHERE email=?').get(email)) return res.status(409).json({error:'An account with this email already exists'});
 const result = db.prepare('INSERT INTO users(name,email,password_hash) VALUES(?,?,?)').run(name,email,bcrypt.hashSync(password,10));
 const user = {id:Number(result.lastInsertRowid),name,email,role:'user' as const};
 return res.status(201).json({ user, token:signToken(user) });
}));
app.post('/api/auth/login', (req,res) => {
 const parsed=z.object({email:z.string().email(),password:z.string().min(1)}).safeParse(req.body);
 if(!parsed.success) return res.status(400).json({error:'Email and password are required'});
 const row=db.prepare('SELECT id,name,email,password_hash,role FROM users WHERE email=?').get(parsed.data.email.toLowerCase()) as any;
 if(!row || !bcrypt.compareSync(parsed.data.password,row.password_hash)) return res.status(401).json({error:'Invalid email or password'});
 const user={id:row.id,name:row.name,email:row.email,role:row.role}; return res.json({user,token:signToken(user)});
});

app.get('/api/events', authenticate, (req,res) => {
 const events=db.prepare(`${eventSelect} WHERE starts_at > ? ORDER BY starts_at ASC`).all(now().toISOString()); res.json(events);
});
app.get('/api/events/search', authenticate, (req,res) => {
 const q=String(req.query.q||'').trim(); const category=String(req.query.category||'').trim();
 const from=String(req.query.from||'').trim(); const to=String(req.query.to||'').trim();
 const min=req.query.minPrice===undefined?null:Number(req.query.minPrice); const max=req.query.maxPrice===undefined?null:Number(req.query.maxPrice);
 if ((min!==null && (!Number.isFinite(min)||min<0)) || (max!==null && (!Number.isFinite(max)||max<0)) || (min!==null&&max!==null&&min>max)) return res.status(400).json({error:'Invalid price range'});
 let sql=`${eventSelect} WHERE starts_at > ?`; const params:any[]=[now().toISOString()];
 if(q){sql+=' AND (LOWER(name) LIKE ? OR LOWER(venue) LIKE ? OR LOWER(category) LIKE ?)'; const like=`%${q.toLowerCase()}%`;params.push(like,like,like);}
 if(category){sql+=' AND LOWER(category)=?';params.push(category.toLowerCase());}
 if(from){sql+=' AND starts_at >= ?';params.push(from);}
 if(to){sql+=' AND starts_at <= ?';params.push(to);}
 if(min!==null){sql+=' AND ticket_price >= ?';params.push(min);}
 if(max!==null){sql+=' AND ticket_price <= ?';params.push(max);}
 sql+=' ORDER BY starts_at ASC'; res.json(db.prepare(sql).all(...params));
});
app.post('/api/events', authenticate, adminOnly, (req,res) => {
 const parsed=eventSchema.safeParse(req.body); if(!parsed.success)return res.status(400).json({error:'Invalid event details',details:parsed.error.flatten()});
 if(new Date(parsed.data.starts_at)<=now())return res.status(400).json({error:'Event date must be in the future'});
 try { const d=parsed.data; const r=db.prepare('INSERT INTO events(event_code,name,venue,category,starts_at,ticket_price,seats_available) VALUES(?,?,?,?,?,?,?)').run(d.event_code,d.name,d.venue,d.category,d.starts_at,d.ticket_price,d.seats_available); return res.status(201).json(db.prepare(`${eventSelect} WHERE id=?`).get(r.lastInsertRowid)); }
 catch(e:any){if(e.code==='SQLITE_CONSTRAINT_UNIQUE')return res.status(409).json({error:'Event code already exists'});throw e;}
});
app.put('/api/events/:id', authenticate, adminOnly, (req,res) => {
 const parsed=eventSchema.safeParse(req.body); if(!parsed.success)return res.status(400).json({error:'Invalid event details',details:parsed.error.flatten()});
 const id=Number(req.params.id); if(!Number.isInteger(id)||id<1)return res.status(400).json({error:'Invalid event id'});
 const current=db.prepare('SELECT * FROM events WHERE id=?').get(id) as any; if(!current)return res.status(404).json({error:'Event not found'});
 if(new Date(current.starts_at)<=now())return res.status(400).json({error:'Started events cannot be updated'});
 if(new Date(parsed.data.starts_at)<=now())return res.status(400).json({error:'Event date must be in the future'});
 try {const d=parsed.data;db.prepare('UPDATE events SET event_code=?,name=?,venue=?,category=?,starts_at=?,ticket_price=?,seats_available=? WHERE id=?').run(d.event_code,d.name,d.venue,d.category,d.starts_at,d.ticket_price,d.seats_available,id);return res.json(db.prepare(`${eventSelect} WHERE id=?`).get(id));}
 catch(e:any){if(e.code==='SQLITE_CONSTRAINT_UNIQUE')return res.status(409).json({error:'Event code already exists'});throw e;}
});
app.delete('/api/events/:id', authenticate, adminOnly, (req,res) => {
 const id=Number(req.params.id);
 if(!Number.isInteger(id)||id<1)return res.status(400).json({error:'Invalid event id'});
 const event=db.prepare('SELECT id FROM events WHERE id=?').get(id);
 if(!event)return res.status(404).json({error:'Event not found'});
 const bookings=db.prepare('SELECT COUNT(*) AS count FROM bookings WHERE event_id=?').get(id) as {count:number};
 if(bookings.count>0)return res.status(409).json({error:'Cannot delete an event with booking history. Preserve the event record instead.'});
 db.prepare('DELETE FROM events WHERE id=?').run(id);
 return res.status(204).send();
});

// A single SQLite transaction makes the seat check, decrement and booking insert atomic.
const createBooking = db.transaction((userId:number,eventId:number,tickets:number) => {
 const event=db.prepare('SELECT * FROM events WHERE id=?').get(eventId) as any;
 if(!event)throw new Error('EVENT_NOT_FOUND'); if(eventHasStarted(event.starts_at))throw new Error('EVENT_STARTED');
 if(tickets>event.seats_available)throw new Error('INSUFFICIENT_SEATS');
 db.prepare('UPDATE events SET seats_available=seats_available-? WHERE id=?').run(tickets,eventId);
 const total=Number((event.ticket_price*tickets).toFixed(2));
 const result=db.prepare('INSERT INTO bookings(user_id,event_id,tickets,total_price) VALUES(?,?,?,?)').run(userId,eventId,tickets,total);
 return db.prepare(`SELECT b.id,b.user_id,b.event_id,b.tickets,b.total_price,b.booked_at,b.status,e.event_code,e.name AS event_name,e.venue,e.starts_at FROM bookings b JOIN events e ON e.id=b.event_id WHERE b.id=?`).get(result.lastInsertRowid);
});
app.post('/api/events/:id/book', authenticate, (req,res) => {
 const parsed=z.object({tickets:positiveInt}).safeParse(req.body);if(!parsed.success)return res.status(400).json({error:'Tickets must be a whole number of at least 1'});
 const id=Number(req.params.id);if(!Number.isInteger(id)||id<1)return res.status(400).json({error:'Invalid event id'});
 try{return res.status(201).json(createBooking(req.user!.id,id,parsed.data.tickets));}catch(e:any){if(e.message==='EVENT_NOT_FOUND')return res.status(404).json({error:'Event not found'});if(e.message==='EVENT_STARTED')return res.status(400).json({error:'Past or started events cannot be booked'});if(e.message==='INSUFFICIENT_SEATS')return res.status(409).json({error:'Not enough seats available'});throw e;}
});
app.post('/api/events/:id/add-seats', authenticate, adminOnly, (req,res) => {
 const parsed=z.object({seats:positiveInt}).safeParse(req.body);if(!parsed.success)return res.status(400).json({error:'Seats must be a whole number of at least 1'});
 const result=db.prepare('UPDATE events SET seats_available=seats_available+? WHERE id=?').run(parsed.data.seats,Number(req.params.id));if(!result.changes)return res.status(404).json({error:'Event not found'});res.json(db.prepare(`${eventSelect} WHERE id=?`).get(Number(req.params.id)));
});
app.get('/api/bookings/me', authenticate, (req,res) => {
 const rows=db.prepare(`SELECT b.id,b.event_id,b.tickets,b.total_price,b.booked_at,b.status,e.event_code,e.name AS event_name,e.venue,e.category,e.starts_at FROM bookings b JOIN events e ON e.id=b.event_id WHERE b.user_id=? ORDER BY b.booked_at DESC`).all(req.user!.id);res.json(rows);
});
const cancelBooking = db.transaction((bookingId:number,userId:number) => {
 const booking=db.prepare('SELECT b.*,e.starts_at FROM bookings b JOIN events e ON e.id=b.event_id WHERE b.id=?').get(bookingId) as any;
 if(!booking)throw new Error('BOOKING_NOT_FOUND');if(booking.user_id!==userId)throw new Error('NOT_OWNER');if(booking.status==='cancelled')throw new Error('ALREADY_CANCELLED');if(eventHasStarted(booking.starts_at))throw new Error('EVENT_STARTED');
 db.prepare("UPDATE bookings SET status='cancelled' WHERE id=?").run(bookingId);db.prepare('UPDATE events SET seats_available=seats_available+? WHERE id=?').run(booking.tickets,booking.event_id);
 return db.prepare('SELECT * FROM bookings WHERE id=?').get(bookingId);
});
app.post('/api/bookings/:id/cancel', authenticate, (req,res) => {
 const id=Number(req.params.id);if(!Number.isInteger(id)||id<1)return res.status(400).json({error:'Invalid booking id'});
 try{return res.json(cancelBooking(id,req.user!.id));}catch(e:any){if(e.message==='BOOKING_NOT_FOUND')return res.status(404).json({error:'Booking not found'});if(e.message==='NOT_OWNER')return res.status(403).json({error:'You can only cancel your own bookings'});if(e.message==='ALREADY_CANCELLED')return res.status(409).json({error:'Booking has already been cancelled'});if(e.message==='EVENT_STARTED')return res.status(400).json({error:'Bookings cannot be cancelled after the event starts'});throw e;}
});
app.use((err:unknown,_req:express.Request,res:express.Response,_next:express.NextFunction)=>{console.error(err);res.status(500).json({error:'Internal server error'});});
