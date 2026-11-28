import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import App from '../src/App';

const OK = (name: string) => ({ status: 'verified', verified: true, final_url: 'https://a.example/' + name, http_status: 206, content_type: 'application/pdf', size: 1024, filename: name, format: 'pdf', detail: 'Content signature matches PDF' });
const stubVerify = () => vi.stubGlobal('fetch', vi.fn(async (_u: string, init: any) => new Response(JSON.stringify(OK(JSON.parse(init.body).url.split('/').pop())))));
const resolveLink = async (url: string) => {
  fireEvent.change(screen.getByRole('textbox'), { target: { value: url } });
  fireEvent.click(screen.getByRole('button', { name: /resolve/i }));
  await screen.findByText('Download available');
};
const nav = async (name: RegExp) => { await act(async () => { fireEvent.click(screen.getByRole('link', { name })); await new Promise(r => setTimeout(r, 30)); }); };
afterEach(() => { vi.unstubAllGlobals(); Object.defineProperty(navigator, 'onLine', { value: true, configurable: true }); });

describe('navigation and layout (37, 38)', () => {
  it('renders the main navigation with all tabs', () => {
    render(<App />);
    const n = screen.getByRole('navigation', { name: 'Main' });
    ['Home', 'History', 'Settings', 'About'].forEach(l => expect(n).toHaveTextContent(l));
  });
  it('opens About and Privacy pages', async () => {
    render(<App />); await nav(/about/i);
    expect(await screen.findByRole('heading', { name: /about downlinq/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: /privacy information/i }));
    expect(await screen.findByRole('heading', { name: 'Privacy' })).toBeInTheDocument();
  });
});

describe('history', () => {
  it('saves a resolved link and shows it in History; search, remove and two-step clear work', async () => {
    stubVerify(); render(<App />);
    await resolveLink('https://a.example/one.pdf'); await waitFor(() => {});
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'https://a.example/two.pdf' } });
    fireEvent.click(screen.getByRole('button', { name: /resolve/i }));
    await waitFor(() => expect(screen.getAllByText('Download available')).toHaveLength(2));
    await nav(/history/i);
    expect(await screen.findByRole('article', { name: 'one.pdf' })).toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'two.pdf' })).toBeInTheDocument();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'two' } });
    expect(screen.queryByRole('article', { name: 'one.pdf' })).toBeNull();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '' } });
    fireEvent.click(screen.getAllByRole('button', { name: /remove/i })[0]);
    await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(1));
    fireEvent.click(screen.getByRole('button', { name: /clear all/i }));
    fireEvent.click(screen.getByRole('button', { name: /confirm/i }));
    expect(await screen.findByText(/nothing here yet/i)).toBeInTheDocument();
  });
  it('history can be disabled in Settings', async () => {
    stubVerify(); render(<App />);
    await nav(/settings/i); fireEvent.click(screen.getByLabelText(/save history/i)); await nav(/home/i);
    await resolveLink('https://a.example/x.pdf'); await waitFor(() => {});
    await nav(/history/i);
    expect(await screen.findByText(/history is turned off/i)).toBeInTheDocument();
    expect(screen.getByText(/nothing here yet/i)).toBeInTheDocument();
  });
  it('Retry from history re-resolves on Home', async () => {
    stubVerify(); render(<App />);
    await resolveLink('https://a.example/r.pdf'); await waitFor(() => {});
    await nav(/history/i); fireEvent.click(await screen.findByRole('button', { name: /retry/i }));
    await waitFor(() => expect(location.hash).toBe('#home'));
    await waitFor(() => expect(screen.getAllByText('Download available').length).toBeGreaterThan(0));
  });
});

describe('theme (41)', () => {
  it('switches theme, persists it, and applies it on the next load', async () => {
    const { unmount } = render(<App />); await nav(/settings/i);
    fireEvent.change(screen.getByLabelText(/theme/i), { target: { value: 'dark' } });
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(JSON.parse(localStorage.getItem('downlinq:settings')!).theme).toBe('dark');
    unmount(); document.documentElement.removeAttribute('data-theme'); render(<App />);
    expect(document.documentElement.dataset.theme).toBe('dark');
  });
});

describe('PWA behaviour (33, 34, 35)', () => {
  it('offline: banner shown, extraction works, verification is skipped (not faked)', async () => {
    const f = vi.fn(); vi.stubGlobal('fetch', f); render(<App />);
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
    act(() => { window.dispatchEvent(new Event('offline')); });
    expect(screen.getByRole('status')).toHaveTextContent(/you are offline/i);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'moz-extension://id/r.html?pdf=' + encodeURIComponent('https://a.example/p.pdf') } });
    fireEvent.click(screen.getByRole('button', { name: /resolve/i }));
    expect(await screen.findByText('Extracted (not verified)')).toBeInTheDocument();
    expect(screen.getByText(/verification was skipped/i)).toBeInTheDocument();
    expect(f).not.toHaveBeenCalled();
    expect(screen.queryByRole('link', { name: /download/i })).toBeNull();
  });
  it('shows an Install button when the browser offers installation and triggers the prompt', async () => {
    render(<App />);
    const prompt = vi.fn().mockResolvedValue(undefined);
    act(() => { window.dispatchEvent(Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt })); });
    fireEvent.click(await screen.findByRole('button', { name: /^install$/i }));
    await waitFor(() => expect(prompt).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByRole('button', { name: /^install$/i })).toBeNull());
  });
});
