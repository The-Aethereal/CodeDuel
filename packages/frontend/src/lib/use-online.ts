import { useSyncExternalStore } from 'react';

const subscribe = (run: () => void) => {
  window.addEventListener('online', run);
  window.addEventListener('offline', run);
  return () => {
    window.removeEventListener('online', run);
    window.removeEventListener('offline', run);
  };
};
/** Whether the device has a network at all. The socket can be down while requests still get through. */
export const useOnline = () => useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
