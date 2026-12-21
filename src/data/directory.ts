import { useState, useEffect } from 'react';
import { studioRequest } from './api';
export const professions = [
  'Traditional Photographer',
  'Candid Photographer',
  'Traditional Videographer',
  'Cinematographer',
  'Drone Operator',
  'Photo Editor',
  'Video Editor',
  'Album Designer',
  'Assistant',
  'Photography Assistant',
];
export const businessDay = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(
    new Date(),
  );
export function useQuery<T>(path: string) {
  const [version, bump] = useState(0);
  const [response, receive] = useState<{
    key: string;
    data?: T;
    error?: string;
  }>({ key: '' });
  const key = path + '#' + version;
  useEffect(() => {
    if (!path) return;
    const c = new AbortController();
    studioRequest<T>(path, undefined, c.signal)
      .then((data) => {
        if (!c.signal.aborted) receive({ key, data });
      })
      .catch((e) => {
        if (!c.signal.aborted)
          receive({ key, error: e.message || 'Could not load Studio data.' });
      });
    return () => c.abort();
  }, [key, path]);
  return {
    ...response,
    loading: response.key !== key,
    reload: () => bump((x) => x + 1),
  };
}
