import { describe, it, expect } from 'vitest';
import { resolve, resolveMany } from '../src/resolver';

const WILEY = 'https://onlinelibrary.wiley.com/doi/pdfdirect/10.1155/hbe2/9977058';
describe('resolver', () => {
  it('1 direct PDF', () => {
    const r = resolve('https://example.org/a/paper.pdf');
    expect(r).toMatchObject({ wrapper: 'direct', resolved: 'https://example.org/a/paper.pdf', format: 'pdf' });
  });
  it('2 encoded PDF', () => {
    const r = resolve('https://viewer.example/v?file=' + encodeURIComponent('https://example.org/p.pdf'));
    expect(r.resolved).toBe('https://example.org/p.pdf');
    expect(r.wrapper).toBe('viewer');
  });
  it('3 nested encoded PDF', () => {
    const inner = encodeURIComponent('https://example.org/p.pdf');
    const r = resolve('https://viewer.example/v?url=' + encodeURIComponent(inner));
    expect(r.resolved).toBe('https://example.org/p.pdf');
  });
  it('4 Mozilla Enhanced Reader (spec example)', () => {
    const r = resolve('moz-extension://0d49fedb-7260-4838-949a-c8866363be5b/enhanced-reader.html?openApp&pdf=' + encodeURIComponent(WILEY));
    expect(r).toMatchObject({ wrapper: 'moz-extension', param: 'pdf', resolved: WILEY, format: 'pdf', verification: 'unverified' });
  });
  it('5 Chrome extension wrapper', () => {
    const r = resolve('chrome-extension://abcdefgh/viewer.html?file=' + encodeURIComponent('https://example.org/x.pdf'));
    expect(r).toMatchObject({ wrapper: 'chrome-extension', resolved: 'https://example.org/x.pdf' });
  });
  it('6 multiple embedded URLs are ranked, pdf param + extension wins', () => {
    const r = resolve('https://v.example/?src=' + encodeURIComponent('https://a.example/page') + '&pdf=' + encodeURIComponent('https://b.example/d.pdf'));
    expect(r.candidates).toHaveLength(2);
    expect(r.resolved).toBe('https://b.example/d.pdf');
  });
  it('7 duplicate parameters are deduplicated', () => {
    const u = encodeURIComponent('https://a.example/d.pdf');
    const r = resolve(`https://v.example/?pdf=${u}&file=${u}&pdf=${u}`);
    expect(r.candidates).toHaveLength(1);
  });
  it('8 malformed URL', () => {
    expect(resolve('not a url').error).toBe('Malformed URL');
  });
  it('9 unsupported schemes', () => {
    for (const s of ['javascript:alert(1)', 'file:///etc/passwd', 'ftp://x.org/a.pdf', 'data:text/html,hi'])
      expect(resolve(s).error).toMatch(/Unsupported scheme/);
  });
  it('10 signed URL query is preserved byte-for-byte', () => {
    const signed = 'https://bucket.s3.amazonaws.com/f.pdf?X-Amz-Signature=ab%2Bcd%3D&X-Amz-Expires=300&response-content-disposition=attachment%3B%20filename%3D%22a.pdf%22';
    expect(resolve(signed).resolved).toBe(signed);
    const wrapped = resolve('moz-extension://id/r.html?pdf=' + encodeURIComponent(signed));
    expect(wrapped.resolved).toBe(signed);
  });
  it('extension URL without destination fails; non-http values ignored', () => {
    expect(resolve('moz-extension://id/r.html?openApp').error).toBeTruthy();
    expect(resolve('moz-extension://id/r.html?pdf=' + encodeURIComponent('file:///etc/passwd')).error).toBeTruthy();
  });
  it('batch input splits lines and isolates failures', () => {
    const rs = resolveMany('https://a.example/a.pdf\n\nbad url\nhttps://b.example/b.pdf');
    expect(rs.map(r => !!r.error)).toEqual([false, true, false]);
  });
});
