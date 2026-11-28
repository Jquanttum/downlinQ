import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach } from 'vitest';
import { cleanup } from '@testing-library/react';
beforeEach(() => { (globalThis as any).indexedDB = new IDBFactory(); localStorage.clear(); window.location.hash = ''; document.documentElement.removeAttribute('data-theme'); });
afterEach(cleanup);
