import { beforeEach, afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
process.env.DATABASE_PATH=':memory:';
process.env.JWT_SECRET='test-secret';
const { app } = await import('../src/app');
const { db } = await import('../src/db');
import bcrypt from 'bcryptjs';
let userToken='',adminToken='',eventId=0;
const future=()=>new Date(Date.now()+86400000*10).toISOString();
const event=(code='EVT-001',seats=5)=>({event_code:code,name:'Jazz Night',venue:'City Hall',category:'concert',starts_at:future(),ticket_price:25,seats_available:seats});
async function register(email='user@test.com') {const r=await request(app).post('/api/auth/register').send({name:'Test User',email,password:'password123'});return r.body.token;}
beforeEach(async()=>{
 db.exec('DELETE FROM bookings; DELETE FROM events; DELETE FROM users;');
 const admin=db.prepare('INSERT INTO users(name,email,password_hash,role) VALUES(?,?,?,?)').run('Admin','admin@test.com',bcrypt.hashSync('password123',10),'admin');
 adminToken=(await request(app).post('/api/auth/login').send({email:'admin@test.com',password:'password123'})).body.token;
 userToken=await register();
 const created=await request(app).post('/api/events').set('Authorization',`Bearer ${adminToken}`).send(event());eventId=created.body.id;
});
afterAll(()=>db.close());
const auth=(token:string)=>({Authorization:`Bearer ${token}`});
describe('authentication and event management',()=>{
 it('registers users and rejects duplicate email',async()=>{expect((await request(app).post('/api/auth/register').send({name:'Another User',email:'user@test.com',password:'password123'})).status).toBe(409);});
 it('rejects invalid login',async()=>{expect((await request(app).post('/api/auth/login').send({email:'user@test.com',password:'wrong'})).status).toBe(401);});
 it('protects events and admin operations',async()=>{expect((await request(app).get('/api/events')).status).toBe(401);expect((await request(app).post('/api/events').set(auth(userToken)).send(event('NOPE'))).status).toBe(403);});
 it('rejects duplicate event codes',async()=>{expect((await request(app).post('/api/events').set(auth(adminToken)).send(event())).status).toBe(409);});
 it('updates events for admins and rejects duplicate codes',async()=>{await request(app).post('/api/events').set(auth(adminToken)).send(event('EVT-002'));const updated={...event('EVT-001'),name:'Updated Jazz Night'};expect((await request(app).put(`/api/events/${eventId}`).set(auth(userToken)).send(updated)).status).toBe(403);expect((await request(app).put(`/api/events/${eventId}`).set(auth(adminToken)).send(updated)).body.name).toBe('Updated Jazz Night');expect((await request(app).put(`/api/events/${eventId}`).set(auth(adminToken)).send({...updated,event_code:'EVT-002'})).status).toBe(409);});
 it('searches upcoming events',async()=>{const r=await request(app).get('/api/events/search?q=jazz&category=concert').set(auth(userToken));expect(r.status).toBe(200);expect(r.body).toHaveLength(1);});
});
describe('booking business rules',()=>{
 it('books tickets, stores price snapshot and decrements seats',async()=>{const r=await request(app).post(`/api/events/${eventId}/book`).set(auth(userToken)).send({tickets:2});expect(r.status).toBe(201);expect(r.body.total_price).toBe(50);expect(db.prepare('SELECT seats_available FROM events WHERE id=?').get(eventId)).toMatchObject({seats_available:3});});
 it('rejects zero, fractional and over-capacity ticket counts without changing seats',async()=>{for(const tickets of [0,1.5,6]){const r=await request(app).post(`/api/events/${eventId}/book`).set(auth(userToken)).send({tickets});expect(r.status).toBeGreaterThanOrEqual(400);}expect(db.prepare('SELECT seats_available FROM events WHERE id=?').get(eventId)).toMatchObject({seats_available:5});});
 it('lists only the logged-in user bookings',async()=>{await request(app).post(`/api/events/${eventId}/book`).set(auth(userToken)).send({tickets:1});expect((await request(app).get('/api/bookings/me').set(auth(userToken))).body).toHaveLength(1);});
 it('cancels once, restores seats and blocks another cancellation',async()=>{const b=await request(app).post(`/api/events/${eventId}/book`).set(auth(userToken)).send({tickets:2});expect((await request(app).post(`/api/bookings/${b.body.id}/cancel`).set(auth(userToken))).body.status).toBe('cancelled');expect(db.prepare('SELECT seats_available FROM events WHERE id=?').get(eventId)).toMatchObject({seats_available:5});expect((await request(app).post(`/api/bookings/${b.body.id}/cancel`).set(auth(userToken))).status).toBe(409);});
 it('prevents another user cancelling a booking',async()=>{const b=await request(app).post(`/api/events/${eventId}/book`).set(auth(userToken)).send({tickets:1});const other=await register('other@test.com');expect((await request(app).post(`/api/bookings/${b.body.id}/cancel`).set(auth(other))).status).toBe(403);});
 it('rejects booking after an event has started',async()=>{db.prepare('UPDATE events SET starts_at=? WHERE id=?').run(new Date(Date.now()-60000).toISOString(),eventId);expect((await request(app).post(`/api/events/${eventId}/book`).set(auth(userToken)).send({tickets:1})).status).toBe(400);expect(db.prepare('SELECT seats_available FROM events WHERE id=?').get(eventId)).toMatchObject({seats_available:5});});
 it('rejects cancellation after the event starts',async()=>{const b=await request(app).post(`/api/events/${eventId}/book`).set(auth(userToken)).send({tickets:1});db.prepare('UPDATE events SET starts_at=? WHERE id=?').run(new Date(Date.now()-60000).toISOString(),eventId);expect((await request(app).post(`/api/bookings/${b.body.id}/cancel`).set(auth(userToken))).status).toBe(400);expect(db.prepare('SELECT seats_available FROM events WHERE id=?').get(eventId)).toMatchObject({seats_available:4});});
 it('adds seats for admins only',async()=>{expect((await request(app).post(`/api/events/${eventId}/add-seats`).set(auth(userToken)).send({seats:2})).status).toBe(403);expect((await request(app).post(`/api/events/${eventId}/add-seats`).set(auth(adminToken)).send({seats:2})).body.seats_available).toBe(7);});
 it('allows admins to delete events without bookings',async()=>{expect((await request(app).delete(`/api/events/${eventId}`).set(auth(userToken))).status).toBe(403);expect((await request(app).delete(`/api/events/${eventId}`).set(auth(adminToken))).status).toBe(204);});
 it('prevents deleting events that have bookings so booking history is preserved',async()=>{await request(app).post(`/api/events/${eventId}/book`).set(auth(userToken)).send({tickets:1});const response=await request(app).delete(`/api/events/${eventId}`).set(auth(adminToken));expect(response.status).toBe(409);expect(db.prepare('SELECT id FROM events WHERE id=?').get(eventId)).toBeTruthy();});
});
