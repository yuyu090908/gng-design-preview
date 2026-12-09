// 管理ページ（/admin/）の API。中身は lib/admin-api.mjs を参照。
import { createHandler } from '../lib/admin-api.mjs';

export const config = { maxDuration: 30 };
export default createHandler();
