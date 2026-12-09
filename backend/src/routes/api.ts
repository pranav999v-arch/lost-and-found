import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { db, initDatabase } from '../config/database';
import { authRequired, requireRole, AuthRequest } from '../middleware/auth';
import { runMatching } from '../agents/orchestrator';
import { generateQuestions, hashAnswer, answerScore } from '../agents/ownership';

initDatabase();
const router = Router();
const uploadDir = path.join(process.cwd(), 'uploads'); fs.mkdirSync(uploadDir, { recursive: true });
const upload = multer({ dest: uploadDir, limits: { fileSize: 5 * 1024 * 1024 }, fileFilter: (_req, file, cb) => cb(null, ['image/jpeg','image/png','image/webp'].includes(file.mimetype)) });

router.get('/health', (_req,res) => res.json({ status: 'ok', ai: process.env.OPENAI_API_KEY ? 'configured' : 'development-fallback', database: 'local-sqlite-fallback' }));

router.post('/auth/register', rateLimit({ windowMs: 15*60*1000, limit: 10 }), (req,res) => {
  const parsed = z.object({name:z.string().min(2),email:z.string().email(),password:z.string().min(8)}).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({error:'Invalid registration data',issues:parsed.error.flatten()});
  const {name,email,password} = parsed.data;
  if (db.prepare('SELECT id FROM users WHERE email=?').get(email)) return res.status(409).json({error:'Email already registered'});
  const result = db.prepare('INSERT INTO users(name,email,password_hash) VALUES (?,?,?)').run(name,email,bcrypt.hashSync(password,12));
  const id = Number(result.lastInsertRowid); const role = 'student';
  const token = jwt.sign({id,email,role}, process.env.JWT_SECRET || 'development-secret-change-me', {expiresIn:'7d'});
  res.status(201).json({token,user:{id,name,email,role,emailVerified:false}});
});

router.post('/auth/login', rateLimit({ windowMs: 15*60*1000, limit: 20 }), (req,res) => {
  const parsed = z.object({email:z.string().email(),password:z.string().min(1)}).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({error:'Invalid login data'});
  const user = db.prepare('SELECT * FROM users WHERE email=?').get(parsed.data.email) as any;
  if (!user || !bcrypt.compareSync(parsed.data.password,user.password_hash)) return res.status(401).json({error:'Invalid email or password'});
  const token = jwt.sign({id:user.id,email:user.email,role:user.role}, process.env.JWT_SECRET || 'development-secret-change-me', {expiresIn:'7d'});
  res.json({token,user:{id:user.id,name:user.name,email:user.email,role:user.role,emailVerified:!!user.email_verified}});
});

router.get('/dashboard/stats', authRequired, (req:AuthRequest,res) => {
  const id=req.user!.id; const counts=(table:string)=>db.prepare(`SELECT COUNT(*) count FROM ${table} WHERE user_id=?`).get(id) as any;
  const potentialMatches=(db.prepare('SELECT COUNT(*) count FROM matches m JOIN lost_items l ON l.id=m.lost_item_id WHERE l.user_id=?').get(id) as any).count;
  const pendingClaims=(db.prepare('SELECT COUNT(*) count FROM matches m JOIN lost_items l ON l.id=m.lost_item_id WHERE l.user_id=? AND m.status IN (?,?)').get(id,'potential','review') as any).count;
  res.json({lost:counts('lost_items').count,found:counts('found_items').count,potentialMatches,pendingClaims,recovered:(db.prepare('SELECT COUNT(*) count FROM recovery_records WHERE user_id=? AND status=?').get(id,'completed') as any).count});
});

router.get('/analytics', authRequired, (req:AuthRequest,res) => {
  const lostByCategory=db.prepare('SELECT category, COUNT(*) value FROM lost_items GROUP BY category ORDER BY value DESC').all();
  const foundByCategory=db.prepare('SELECT category, COUNT(*) value FROM found_items GROUP BY category ORDER BY value DESC').all();
  const recovery=(db.prepare("SELECT COUNT(*) count FROM recovery_records WHERE status='completed'").get() as any).count;
  res.json({lostByCategory,foundByCategory,recovery});
});

router.post('/items/lost',authRequired,upload.single('image'),async (req:AuthRequest,res) => {
  const body= z.object({itemName:z.string().min(2),category:z.string().min(2),description:z.string().min(10),brand:z.string().optional(),colour:z.string().optional(),distinctiveCharacteristics:z.string().optional(),lostDate:z.string(),lostTime:z.string().optional(),location:z.string().min(2),additionalDetails:z.string().optional(),latitude:z.coerce.number().optional(),longitude:z.coerce.number().optional()}).safeParse(req.body);
  if(!body.success)return res.status(400).json({error:'Invalid lost-item data',issues:body.error.flatten()});
  const b=body.data; const imageUrl=req.file?`/uploads/${req.file.filename}`:undefined;
  const result=db.prepare(`INSERT INTO lost_items(user_id,item_name,category,description,brand,colour,distinctive_characteristics,lost_date,lost_time,location,latitude,longitude,additional_details,image_url) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(req.user!.id,b.itemName,b.category,b.description,b.brand||null,b.colour||null,b.distinctiveCharacteristics||null,b.lostDate,b.lostTime||null,b.location,b.latitude||null,b.longitude||null,b.additionalDetails||null,imageUrl||null);
  const id=Number(result.lastInsertRowid); const matches=await runMatching('lost',id);
  res.status(201).json({id,status:'open',matches});
});

router.post('/items/found',authRequired,upload.single('image'),async (req:AuthRequest,res) => {
  const body=z.object({itemName:z.string().min(2),category:z.string().min(2),description:z.string().min(10),brand:z.string().optional(),colour:z.string().optional(),distinctiveCharacteristics:z.string().optional(),foundDate:z.string(),foundTime:z.string().optional(),location:z.string().min(2),additionalDetails:z.string().optional(),latitude:z.coerce.number().optional(),longitude:z.coerce.number().optional()}).safeParse(req.body);
  if(!body.success)return res.status(400).json({error:'Invalid found-item data',issues:body.error.flatten()});
  const b=body.data; const imageUrl=req.file?`/uploads/${req.file.filename}`:undefined;
  const result=db.prepare(`INSERT INTO found_items(user_id,item_name,category,description,brand,colour,distinctive_characteristics,found_date,found_time,location,latitude,longitude,additional_details,image_url) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(req.user!.id,b.itemName,b.category,b.description,b.brand||null,b.colour||null,b.distinctiveCharacteristics||null,b.foundDate,b.foundTime||null,b.location,b.latitude||null,b.longitude||null,b.additionalDetails||null,imageUrl||null);
  const id=Number(result.lastInsertRowid); const matches=await runMatching('found',id);
  res.status(201).json({id,status:'available',matches});
});

router.get('/items/:type',authRequired,(req:AuthRequest,res)=>{ const table=req.params.type==='lost'?'lost_items':'found_items'; if(!['lost_items','found_items'].includes(table))return res.status(404).json({error:'Unknown item type'}); const rows=db.prepare(`SELECT * FROM ${table} WHERE user_id=? ORDER BY created_at DESC`).all(req.user!.id); res.json(rows); });
router.get('/matches',authRequired,(req:AuthRequest,res)=>{const rows=db.prepare(`SELECT m.*,l.item_name lost_name,l.location lost_location,l.image_url lost_image,f.item_name found_name,f.location found_location,f.image_url found_image FROM matches m JOIN lost_items l ON l.id=m.lost_item_id JOIN found_items f ON f.id=m.found_item_id WHERE l.user_id=? OR f.user_id=? ORDER BY m.confidence DESC`).all(req.user!.id,req.user!.id);res.json(rows);});
router.get('/notifications',authRequired,(req:AuthRequest,res)=>res.json(db.prepare('SELECT * FROM notifications WHERE user_id=? ORDER BY created_at DESC').all(req.user!.id)));
router.post('/notifications/:id/read',authRequired,(req:AuthRequest,res)=>{db.prepare('UPDATE notifications SET read=1 WHERE id=? AND user_id=?').run(req.params.id,req.user!.id);res.json({ok:true});});
router.get('/investigations',authRequired,(req:AuthRequest,res)=>res.json(db.prepare('SELECT * FROM agent_logs ORDER BY created_at DESC LIMIT 100').all()));

router.get('/admin/users',authRequired,requireRole('admin'),(_req,res)=>res.json(db.prepare('SELECT id,name,email,role,email_verified,created_at FROM users').all()));
router.get('/admin/analytics',authRequired,requireRole('admin'),(_req,res)=>res.json({users:(db.prepare('SELECT COUNT(*) count FROM users').get() as any).count,lost:(db.prepare('SELECT COUNT(*) count FROM lost_items').get() as any).count,found:(db.prepare('SELECT COUNT(*) count FROM found_items').get() as any).count,matches:(db.prepare('SELECT COUNT(*) count FROM matches').get() as any).count,recovered:(db.prepare("SELECT COUNT(*) count FROM recovery_records WHERE status='completed'").get() as any).count}));

router.post('/matches/:matchId/verification/start',authRequired,(req:AuthRequest,res)=>{const match=db.prepare('SELECT * FROM matches WHERE id=?').get(req.params.matchId) as any;if(!match)return res.status(404).json({error:'Match not found'});const lost=db.prepare('SELECT * FROM lost_items WHERE id=?').get(match.lost_item_id) as any;const questions=generateQuestions(lost);if(!questions.length)return res.status(400).json({error:'No private questions configured'});const inserts=questions.map(q=>{const answer=q.includes('brand')?lost.brand||'':q.includes('colour')?lost.colour||'':lost.distinctive_characteristics||'';return db.prepare('INSERT INTO verification_questions(claim_id,question,protected_answer_hash) VALUES (?,?,?)').run(match.id,q,hashAnswer(answer)).lastInsertRowid;});res.json({claimId:match.id,questions:questions.map((question,i)=>({id:inserts[i],question}))});});
router.post('/matches/:matchId/verification/submit',authRequired,(req:AuthRequest,res)=>{const answers=z.record(z.string(),z.string()).parse(req.body.answers||{});const questionRows=db.prepare('SELECT * FROM verification_questions WHERE claim_id=?').all(req.params.matchId) as any[];let total=0;for(const q of questionRows){const answer=answers[String(q.id)]||'';const score=hashAnswer(answer)==q.protected_answer_hash?1:0;db.prepare('INSERT INTO verification_answers(claim_id,question_id,answer,score) VALUES (?,?,?,?)').run(req.params.matchId,q.id,answer,score);total+=score;}const average=questionRows.length?total/questionRows.length:0;db.prepare('UPDATE matches SET status=? WHERE id=?').run(average>=0.67?'verified':'review',req.params.matchId);res.json({status:average>=0.67?'verified':'review',score:average,recommendation:average>=0.67?'approved':'manual-review-required'});});

router.post('/matches/:matchId/recover',authRequired,(req:AuthRequest,res)=>{const parsed=z.object({handoverLocation:z.string().optional(),handoverAt:z.string().optional(),notes:z.string().optional()}).parse(req.body);db.prepare('INSERT INTO recovery_records(match_id,user_id,status,handover_location,handover_at,notes) VALUES (?,?,?,?,?,?)').run(req.params.matchId,req.user!.id,'completed',parsed.handoverLocation||null,parsed.handoverAt||null,parsed.notes||null);db.prepare('UPDATE matches SET status=? WHERE id=?').run('completed',req.params.matchId);res.status(201).json({status:'completed'});});

router.use('/uploads', (req,res,next) => { const file=path.join(uploadDir,path.basename(req.path)); if(!fs.existsSync(file))return res.status(404).json({error:'Image not found'});res.sendFile(file); });
export default router;
