import { db } from '../config/database';

export function notifyMatch(lostUserId: number, lostItemId: number, foundItemId: number) {
  db.prepare('INSERT INTO notifications(user_id,title,message,type,link) VALUES (?,?,?,?,?)').run(lostUserId, 'Potential match found', 'A found item may match your lost report.', 'match', `/matches/${lostItemId}/${foundItemId}`);
}
