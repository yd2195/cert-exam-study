import type { Question } from './types';

/** 서비스 워커(vite.config.ts runtimeCaching)와 같은 캐시 이름 */
const CACHE = 'exam-data';

/**
 * 시험 하나의 문제 데이터와 이미지를 모두 캐시에 미리 받아 둔다.
 * 서비스 워커가 같은 캐시에서 꺼내 쓰므로, 받은 뒤에는 네트워크 없이도 모든 그림이 보인다.
 */
export async function downloadForOffline(
  examId: string,
  questions: Question[],
  onProgress: (done: number, total: number) => void,
): Promise<{ ok: number; failed: number }> {
  if (!('caches' in window)) throw new Error('이 브라우저는 오프라인 저장을 지원하지 않습니다.');
  const base = new URL(`./exams/${examId}/`, location.href);
  const urls = [
    new URL('exam.json', base).href,
    new URL('questions.json', base).href,
    ...questions.flatMap((q) => [...(q.images ?? []), ...(q.explanationImages ?? [])]).map((p) => new URL(p, base).href),
  ];
  const cache = await caches.open(CACHE);
  let done = 0;
  let failed = 0;
  const queue = [...urls];
  const worker = async () => {
    for (let url = queue.shift(); url; url = queue.shift()) {
      try {
        if (!(await cache.match(url))) {
          const r = await fetch(url);
          if (!r.ok) throw new Error(String(r.status));
          await cache.put(url, r);
        }
      } catch {
        failed++;
      }
      onProgress(++done, urls.length);
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  return { ok: urls.length - failed, failed };
}
