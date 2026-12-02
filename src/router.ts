import { useEffect, useState } from 'react';

/** 해시 라우팅: #/e/driver-license/quiz  (정적 호스팅 어디서나 새로고침 가능) */
export function useRoute(): string[] {
  const [hash, setHash] = useState(() => location.hash);
  useEffect(() => {
    const on = () => {
      setHash(location.hash);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return hash.replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean).map(decodeURIComponent);
}

export function go(path: string) {
  location.hash = '#/' + path.replace(/^\//, '');
}
