import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CircuitNet } from './types';
import { RECOGNIZE_PROMPT } from './prompt';

/**
 * 识别结果的本地缓存。
 *
 * 目的不是省钱，是保命：路演现场如果模型接口挂了，同一张图还能出结果。
 * 命中的结果会在 notes 里标注来源，不做隐瞒。
 *
 * key 里带上提示词指纹——提示词一改，旧缓存自动失效，避免拿到过时的结果。
 */
const DIR = join(process.cwd(), '.cache', 'recognize');
const PROMPT_FINGERPRINT = createHash('sha256').update(RECOGNIZE_PROMPT).digest('hex').slice(0, 8);

export function cacheKeyOf(imageBase64: string, model: string): string {
  return createHash('sha256')
    .update(model)
    .update(PROMPT_FINGERPRINT)
    .update(imageBase64)
    .digest('hex')
    .slice(0, 32);
}

export function readCache(key: string): CircuitNet | null {
  try {
    const raw = readFileSync(join(DIR, `${key}.json`), 'utf8');
    return JSON.parse(raw) as CircuitNet;
  } catch {
    return null;
  }
}

export function writeCache(key: string, net: CircuitNet): void {
  try {
    mkdirSync(DIR, { recursive: true });
    writeFileSync(join(DIR, `${key}.json`), JSON.stringify(net), 'utf8');
  } catch {
    // 缓存写失败不影响主流程（例如只读文件系统）
  }
}
