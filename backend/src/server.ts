import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'node:path';
import apiRouter from './routes/api';

const app = express();
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({
  origin: (origin, callback) => {
    const allowed=(process.env.CLIENT_URL?.split(',')||['http://localhost:5173']).map(value=>value.trim());
    if (!origin || allowed.includes(origin) || /^http:\/\/((localhost)|(127\.0\.0\.1)):\d+$/.test(origin)) return callback(null,true);
    callback(new Error('Origin not allowed'));
  },
  credentials: true,
}));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(express.json({ limit: '1mb' }));
app.use('/api', apiRouter);
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));
app.use((_req,res) => res.status(404).json({error:'Route not found'}));
app.use((error:any,_req:express.Request,res:express.Response,_next:express.NextFunction) => {
  console.error(error);
  res.status(error.status || 500).json({error:process.env.NODE_ENV==='production'?'Internal server error':error.message});
});

const port=Number(process.env.PORT||4000);
if (process.env.NODE_ENV !== 'test') app.listen(port,()=>console.log(`Lost & Found API listening on http://localhost:${port}`));
export default app;
