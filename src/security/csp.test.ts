import { describe, expect, it } from 'vitest';
import { COVER_HOSTS } from '../data/collection';
import { contentSecurityPolicy } from './csp';

const directives = () =>
  Object.fromEntries(
    contentSecurityPolicy()
      .split(';')
      .map((d) => d.trim().split(/\s+/))
      .map(([name, ...values]) => [name, values]),
  );

describe('contentSecurityPolicy', () => {
  it('only allows the page itself by default', () => {
    expect(directives()['default-src']).toEqual(["'self'"]);
    expect(directives()['object-src']).toEqual(["'none'"]);
    expect(directives()['base-uri']).toEqual(["'none'"]);
  });

  it('allows images from every cover host and their subdomains, nothing else remote', () => {
    const img = directives()['img-src'];
    for (const host of COVER_HOSTS) {
      expect(img).toContain(`https://${host}`);
      expect(img).toContain(`https://*.${host}`);
    }
    expect(img.filter((v: string) => v.startsWith('https://'))).toHaveLength(
      COVER_HOSTS.length * 2,
    );
  });

  it('lets YouTube in for its API scripts and privacy-enhanced player frame only', () => {
    expect(directives()['script-src']).toEqual([
      "'self'",
      'https://www.youtube.com/iframe_api',
      'https://www.youtube.com/s/player/',
    ]);
    expect(directives()['frame-src']).toEqual(['https://www.youtube-nocookie.com']);
  });

  it('never allows inline scripts or eval', () => {
    expect(contentSecurityPolicy()).not.toMatch(/unsafe-inline|unsafe-eval/);
  });
});
