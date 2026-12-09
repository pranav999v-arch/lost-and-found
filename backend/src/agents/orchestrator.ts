import { db } from '../config/database';
import { textSimilarity } from './description';
import { analyseImage } from './image';
import { dateTimeScore, locationScore } from './locationTime';

export async function runMatching(reportType: 'lost' | 'found', reportId: number) {
  const candidates = reportType === 'lost'
    ? db.prepare('SELECT * FROM found_items WHERE status = ?').all('available') as any[]
    : db.prepare('SELECT * FROM lost_items WHERE status = ?').all('open') as any[];
  const report = db.prepare(reportType === 'lost' ? 'SELECT * FROM lost_items WHERE id = ?' : 'SELECT * FROM found_items WHERE id = ?').get(reportId) as any;
  if (!report) throw new Error('Report not found');
  const analyses = [];
  for (const candidate of candidates) {
    const lost = reportType === 'lost' ? report : candidate;
    const found = reportType === 'lost' ? candidate : report;
    const lostText = `${lost.item_name} ${lost.description} ${lost.brand || ''} ${lost.colour || ''} ${lost.distinctive_characteristics || ''}`;
    const foundText = `${found.item_name} ${found.description} ${found.brand || ''} ${found.colour || ''} ${found.distinctive_characteristics || ''}`;
    const vision = await analyseImage(found.image_url, foundText);
    const descriptionScore = textSimilarity(lostText, foundText);
    const location = locationScore(lost.location, found.location);
    const time = dateTimeScore(lost.lost_date || lost.lost_date, lost.lost_time, found.found_date, found.found_time);
    const category = lost.category.toLowerCase() === found.category.toLowerCase() ? 1 : 0;
    const imageScore = vision.mode === 'openai-vision' ? descriptionScore : 0.35;
    const confidence = imageScore * 0.4 + descriptionScore * 0.25 + location * 0.15 + time * 0.1 + category * 0.1;
    if (confidence >= 0.35) {
      db.prepare(`INSERT INTO matches (lost_item_id,found_item_id,confidence,image_score,description_score,location_score,time_score,category_score,explanation,model_estimate)
        VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(lost_item_id,found_item_id) DO UPDATE SET confidence=excluded.confidence,image_score=excluded.image_score,description_score=excluded.description_score,location_score=excluded.location_score,time_score=excluded.time_score,category_score=excluded.category_score,explanation=excluded.explanation,model_estimate=excluded.model_estimate,updated_at=CURRENT_TIMESTAMP`).run(lost.id, found.id, confidence, imageScore, descriptionScore, location, time, category, `Matched on category, description, location and timing. Image score: ${vision.mode === 'openai-vision' ? 'AI-assisted estimate' : 'development estimate unavailable'}.`, vision.mode === 'openai-vision' ? 1 : 0);
      db.prepare('INSERT INTO agent_logs(agent_name,report_type,report_id,action,status,result) VALUES (?,?,?,?,?,?)').run('Orchestrator Agent', reportType, reportId, 'match-evaluation', 'completed', JSON.stringify({confidence, visionMode: vision.mode}));
      const matchRow=db.prepare('SELECT id FROM matches WHERE lost_item_id=? AND found_item_id=?').get(lost.id,found.id) as any;
      db.prepare('INSERT INTO notifications(user_id,title,message,type,link) VALUES (?,?,?,?,?)').run(lost.user_id,'Potential match found','A found report may match your lost item.', 'match', matchRow?`/matches/${matchRow.id}`:'/matches');
      analyses.push({ lostId: lost.id, foundId: found.id, confidence });
    }
  }
  return analyses;
}
