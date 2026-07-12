require('dotenv').config();
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const Database = require('better-sqlite3');

const app = express();
const db = new Database(process.env.DATABASE_PATH || 'assetflow.db');
const secret = process.env.JWT_SECRET || 'assetflow-demo-secret-change-before-production';
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors()); app.use(express.json()); app.use(morgan('tiny'));

db.exec(`CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, password TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'EMPLOYEE', department TEXT, active INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS assets (id INTEGER PRIMARY KEY, tag TEXT UNIQUE NOT NULL, name TEXT NOT NULL, category TEXT NOT NULL, serial_number TEXT, location TEXT, status TEXT NOT NULL DEFAULT 'Available', holder TEXT, expected_return TEXT, bookable INTEGER DEFAULT 0, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS allocations (id INTEGER PRIMARY KEY, asset_id INTEGER NOT NULL, assigned_to TEXT NOT NULL, expected_return TEXT, returned_at TEXT, condition_notes TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS bookings (id INTEGER PRIMARY KEY, asset_id INTEGER NOT NULL, booked_by TEXT NOT NULL, start_at TEXT NOT NULL, end_at TEXT NOT NULL, status TEXT DEFAULT 'Upcoming', created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS maintenance (id INTEGER PRIMARY KEY, asset_id INTEGER NOT NULL, issue TEXT NOT NULL, priority TEXT NOT NULL, status TEXT DEFAULT 'Pending', technician TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP, resolved_at TEXT);
CREATE TABLE IF NOT EXISTS audits (id INTEGER PRIMARY KEY, title TEXT NOT NULL, scope TEXT, starts_at TEXT, ends_at TEXT, auditors TEXT, status TEXT DEFAULT 'Open');
CREATE TABLE IF NOT EXISTS activity (id INTEGER PRIMARY KEY, actor TEXT, action TEXT NOT NULL, entity_type TEXT, entity_id INTEGER, created_at TEXT DEFAULT CURRENT_TIMESTAMP);`);
const addLog=(actor,action,type,id)=>db.prepare('INSERT INTO activity(actor,action,entity_type,entity_id) VALUES(?,?,?,?)').run(actor,action,type,id);
if (!db.prepare('SELECT count(*) AS n FROM users').get().n) {
  const pw=bcrypt.hashSync('Demo@123',10);
  db.prepare('INSERT INTO users(name,email,password,role,department) VALUES(?,?,?,?,?)').run('Alex Morgan','alex@northstar.test',pw,'ASSET_MANAGER','Operations');
  db.prepare('INSERT INTO users(name,email,password,role,department) VALUES(?,?,?,?,?)').run('Priya Sharma','priya@northstar.test',pw,'DEPARTMENT_HEAD','Engineering');
  const seed=db.prepare('INSERT INTO assets(tag,name,category,serial_number,location,status,holder,expected_return,bookable) VALUES(?,?,?,?,?,?,?,?,?)');
  seed.run('AF-0001','MacBook Pro 14”','Electronics','MBP-9K21','Engineering','Allocated','Priya Sharma','2026-07-08',0);
  seed.run('AF-0002','Dell 27” Monitor','Electronics','DL-1887','HQ · Floor 2','Available',null,null,0);
  seed.run('AF-0003','Room B2','Shared Space','ROOM-B2','HQ · Floor 2','Available',null,null,1);
  seed.run('AF-0004','Toyota Innova','Vehicle','TN-09-AF-22','Parking Bay A','Under Maintenance','Facilities',null,1);
}
function auth(req,res,next){ const token=(req.headers.authorization||'').replace('Bearer ',''); try{req.user=jwt.verify(token,secret);next()}catch{res.status(401).json({error:'Authentication required'})} }
function allow(...roles){return(req,res,next)=>roles.includes(req.user.role)?next():res.status(403).json({error:'Insufficient role permission'})}
function tag(){return 'AF-'+String((db.prepare('SELECT count(*) n FROM assets').get().n)+1).padStart(4,'0')}

app.post('/api/auth/signup',(req,res)=>{const {name,email,password,department}=req.body;if(!name||!email||!password)return res.status(400).json({error:'Name, email and password are required'});try{const result=db.prepare('INSERT INTO users(name,email,password,role,department) VALUES(?,?,?,?,?)').run(name,email,bcrypt.hashSync(password,10),'EMPLOYEE',department||null);addLog(name,'Created employee account','user',result.lastInsertRowid);res.status(201).json({id:result.lastInsertRowid,role:'EMPLOYEE'})}catch{res.status(409).json({error:'Email already registered'})}});
app.post('/api/auth/login',(req,res)=>{const u=db.prepare('SELECT * FROM users WHERE email=? AND active=1').get(req.body.email);if(!u||!bcrypt.compareSync(req.body.password||'',u.password))return res.status(401).json({error:'Invalid email or password'});const token=jwt.sign({id:u.id,name:u.name,role:u.role},secret,{expiresIn:'8h'});res.json({token,user:{id:u.id,name:u.name,email:u.email,role:u.role}})});
app.get('/api/assets',auth,(req,res)=>res.json(db.prepare('SELECT * FROM assets ORDER BY id DESC').all()));
app.post('/api/assets',auth,allow('ASSET_MANAGER','ADMIN'),(req,res)=>{const {name,category,serial_number,location,bookable=false}=req.body;if(!name||!category)return res.status(400).json({error:'Name and category required'});const r=db.prepare('INSERT INTO assets(tag,name,category,serial_number,location,bookable) VALUES(?,?,?,?,?,?)').run(tag(),name,category,serial_number||null,location||null,bookable?1:0);addLog(req.user.name,'Registered asset','asset',r.lastInsertRowid);res.status(201).json(db.prepare('SELECT * FROM assets WHERE id=?').get(r.lastInsertRowid))});
app.post('/api/assets/:id/allocate',auth,allow('ASSET_MANAGER','DEPARTMENT_HEAD'),(req,res)=>{const a=db.prepare('SELECT * FROM assets WHERE id=?').get(req.params.id);if(!a)return res.status(404).json({error:'Asset not found'});if(a.status==='Allocated')return res.status(409).json({error:`Asset is currently held by ${a.holder}`,code:'ASSET_ALREADY_ALLOCATED',transferRequest:true});const {assigned_to,expected_return}=req.body;if(!assigned_to)return res.status(400).json({error:'Assignee required'});const tx=db.transaction(()=>{db.prepare("UPDATE assets SET status='Allocated',holder=?,expected_return=? WHERE id=?").run(assigned_to,expected_return||null,a.id);db.prepare('INSERT INTO allocations(asset_id,assigned_to,expected_return) VALUES(?,?,?)').run(a.id,assigned_to,expected_return||null)});tx();addLog(req.user.name,`Allocated ${a.tag} to ${assigned_to}`,'asset',a.id);res.json(db.prepare('SELECT * FROM assets WHERE id=?').get(a.id))});
app.post('/api/assets/:id/return',auth,(req,res)=>{const a=db.prepare('SELECT * FROM assets WHERE id=?').get(req.params.id);if(!a)return res.status(404).json({error:'Asset not found'});db.prepare("UPDATE assets SET status='Available',holder=NULL,expected_return=NULL WHERE id=?").run(a.id);db.prepare('UPDATE allocations SET returned_at=CURRENT_TIMESTAMP,condition_notes=? WHERE asset_id=? AND returned_at IS NULL').run(req.body.condition_notes||null,a.id);addLog(req.user.name,`Returned ${a.tag}`,'asset',a.id);res.json({ok:true})});
app.get('/api/bookings',auth,(req,res)=>res.json(db.prepare('SELECT b.*,a.name AS resource,a.tag FROM bookings b JOIN assets a ON a.id=b.asset_id ORDER BY b.start_at').all()));
app.post('/api/bookings',auth,(req,res)=>{const {asset_id,start_at,end_at}=req.body;if(!asset_id||!start_at||!end_at||start_at>=end_at)return res.status(400).json({error:'Valid resource and time window required'});const a=db.prepare('SELECT * FROM assets WHERE id=? AND bookable=1').get(asset_id);if(!a)return res.status(400).json({error:'Selected asset is not a bookable resource'});const conflict=db.prepare("SELECT id FROM bookings WHERE asset_id=? AND status!='Cancelled' AND start_at < ? AND end_at > ?").get(asset_id,end_at,start_at);if(conflict)return res.status(409).json({error:'This time overlaps an existing booking',code:'BOOKING_OVERLAP'});const r=db.prepare('INSERT INTO bookings(asset_id,booked_by,start_at,end_at) VALUES(?,?,?,?)').run(asset_id,req.user.name,start_at,end_at);addLog(req.user.name,`Booked ${a.tag}`,'booking',r.lastInsertRowid);res.status(201).json({id:r.lastInsertRowid,status:'Upcoming'})});
app.get('/api/maintenance',auth,(req,res)=>res.json(db.prepare('SELECT m.*,a.name AS asset,a.tag FROM maintenance m JOIN assets a ON a.id=m.asset_id ORDER BY m.id DESC').all()));
app.post('/api/maintenance',auth,(req,res)=>{const {asset_id,issue,priority}=req.body;if(!asset_id||!issue||!priority)return res.status(400).json({error:'Asset, issue and priority required'});const r=db.prepare('INSERT INTO maintenance(asset_id,issue,priority) VALUES(?,?,?)').run(asset_id,issue,priority);addLog(req.user.name,'Raised maintenance request','maintenance',r.lastInsertRowid);res.status(201).json({id:r.lastInsertRowid,status:'Pending'})});
app.patch('/api/maintenance/:id',auth,allow('ASSET_MANAGER','ADMIN'),(req,res)=>{const m=db.prepare('SELECT * FROM maintenance WHERE id=?').get(req.params.id);if(!m)return res.status(404).json({error:'Request not found'});const status=req.body.status;if(!['Approved','Rejected','Technician Assigned','In Progress','Resolved'].includes(status))return res.status(400).json({error:'Invalid workflow status'});const tx=db.transaction(()=>{db.prepare('UPDATE maintenance SET status=?,technician=?,resolved_at=CASE WHEN ?=\'Resolved\' THEN CURRENT_TIMESTAMP ELSE resolved_at END WHERE id=?').run(status,req.body.technician||null,status,m.id);if(status==='Approved'||status==='Technician Assigned'||status==='In Progress')db.prepare("UPDATE assets SET status='Under Maintenance' WHERE id=?").run(m.asset_id);if(status==='Resolved')db.prepare("UPDATE assets SET status='Available' WHERE id=?").run(m.asset_id)});tx();addLog(req.user.name,`Updated maintenance to ${status}`,'maintenance',m.id);res.json({ok:true,status})});
app.get('/api/dashboard',auth,(req,res)=>{const count=s=>db.prepare('SELECT count(*) n FROM assets WHERE status=?').get(s).n;res.json({available:count('Available'),allocated:count('Allocated'),maintenance:count('Under Maintenance'),active_bookings:db.prepare("SELECT count(*) n FROM bookings WHERE status IN ('Upcoming','Ongoing')").get().n,overdue:db.prepare("SELECT count(*) n FROM assets WHERE expected_return < date('now') AND status='Allocated'").get().n,pending_maintenance:db.prepare("SELECT count(*) n FROM maintenance WHERE status='Pending'").get().n})});
app.get('/api/activity',auth,(req,res)=>res.json(db.prepare('SELECT * FROM activity ORDER BY created_at DESC LIMIT 50').all()));
app.get('/api/health',(_,res)=>res.json({status:'ok',service:'AssetFlow API'}));
app.use(express.static(path.join(__dirname))); app.get('*',(_,res)=>res.sendFile(path.join(__dirname,'index.html')));
app.listen(process.env.PORT||3000,()=>console.log(`AssetFlow listening on port ${process.env.PORT||3000}`));
