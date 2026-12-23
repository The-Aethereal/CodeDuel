'use client';

import { useSyncExternalStore } from 'react';
import { sessionStore, type Session } from './auth';
import { connectionStore } from './realtime';

const LOADING: Session = { status: 'loading', user: null };
export const useSession = () => useSyncExternalStore(sessionStore.subscribe, sessionStore.get, () => LOADING);
export const useConnection = () => useSyncExternalStore(connectionStore.subscribe, connectionStore.get, () => 'idle' as const);
