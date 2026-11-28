import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import App from '../src/App';
import { runPool } from '../src/utils/pool';

const WILEY = 'https://onlinelibrary.wiley.com/doi/pdfdirect/10.1155/hbe2/9977058';
const MOZ = 'moz-extension://0d49fedb-7260-4838-949a-c8866363be5b/enhanced-reader.html?openApp&pdf=' + encodeURIComponent(WILEY);
const ok = (extra = {}) => ({ status: 'verified', verified: true, final_url: WILEY, http_status: 206, content_type: 'application/pdf', size: 2097152, filename: 'paper.pdf', format: 'pdf', detail: 'Content signature matches PDF', ...extra });
const reply = (body: object, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }));
function type(v: string, batch = false) {
  render(<App />);
  if (batch) fireEvent.click(screen.getByLabelText(/batch mode/i));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: v } });
  fireEvent.click(screen.getByRole('button', { name: /resolve/i }));
}
afterEach(() => vi.unstubAllGlobals());

describe('App', () => {
  it('shows brand and tagline', () => {
    render(<App />);
    expect(screen.getByText('Complex links. Simple downloads.')).toBeInTheDocument();
  });
  it('resolves offline and never claims verification when the backend is down (40)', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('offline'))));
    type(MOZ);
    expect(await screen.findByText('Extracted (not verified)')).toBeInTheDocument();
    expect(screen.getAllByText(WILEY).length).toBeGreaterThan(0);
    expect(screen.queryByRole('link', { name: /download/i })).toBeNull();
    expect(screen.getByRole('link', { name: /open/i })).toHaveAttribute('href', WILEY);
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
  });
  it('offers Download only after backend verification', async () => {
    vi.stubGlobal('fetch', vi.fn(() => reply(ok())));
    type(MOZ);
    expect(await screen.findByText('Download available')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /download/i })).toHaveAttribute('href', '/api/download?url=' + encodeURIComponent(WILEY));
    expect(screen.getByText(/2\.0 MB/)).toBeInTheDocument();
  });
  it('flags restricted documents and keeps the Open fallback', async () => {
    vi.stubGlobal('fetch', vi.fn(() => reply(ok({ verified: false, status: 'restricted', detail: 'Access forbidden', filename: null, format: null }))));
    type(MOZ);
    expect(await screen.findByText('Restricted')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /download/i })).toBeNull();
    expect(screen.getByRole('link', { name: /open/i })).toBeInTheDocument();
  });
  it('batch: a bad line fails alone and the rest still verify (39)', async () => {
    vi.stubGlobal('fetch', vi.fn(() => reply(ok())));
    type(`${WILEY}\nnot a url\nhttps://b.example/b.pdf`, true);
    await waitFor(() => expect(screen.getAllByText('Download available')).toHaveLength(3 - 1));
    expect(screen.getByText('Failed')).toBeInTheDocument();
    expect(screen.getAllByText('Malformed URL').length).toBeGreaterThan(0);
  });
  it('single mode uses only the first line', async () => {
    const f = vi.fn(() => reply(ok())); vi.stubGlobal('fetch', f);
    type(`${WILEY}\nhttps://b.example/b.pdf`);
    await screen.findByText('Download available');
    expect(f).toHaveBeenCalledTimes(1);
  });
  it('clear removes results', async () => {
    vi.stubGlobal('fetch', vi.fn(() => reply(ok()))); type(WILEY);
    await screen.findByText('Download available');
    fireEvent.click(screen.getByRole('button', { name: /clear/i }));
    expect(screen.queryByText('Download available')).toBeNull();
  });
});

describe('runPool', () => {
  it('never exceeds the concurrency limit and survives worker errors', async () => {
    let live = 0, peak = 0, done = 0;
    await runPool([1, 2, 3, 4, 5, 6, 7], 3, async n => {
      live++; peak = Math.max(peak, live); await new Promise(r => setTimeout(r, 5)); live--; done++;
      if (n === 2) throw new Error('boom');
    });
    expect(peak).toBeLessThanOrEqual(3); expect(done).toBe(7);
  });
});
