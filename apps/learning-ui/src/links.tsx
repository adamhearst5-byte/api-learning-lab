import type { ComponentProps } from 'react';

// Fragment paths work from an offline file and from any static host subdirectory.
export const inBrowser = import.meta.env.MODE === 'browser';
export function labUrl(path: string) {
  return inBrowser && /^\/(?:learn|portal)(?:[/?]|$)/.test(path) ? '#' + path : path;
}
export function currentPath() {
  return inBrowser ? location.hash.slice(1).split('?')[0] || '/learn' : location.pathname;
}
export function search() {
  return inBrowser ? (location.hash.split('?')[1] ?? '') : location.search;
}
export function LabLink({ href, ...props }: ComponentProps<'a'>) {
  return <a {...props} href={href && labUrl(href)} />;
}
