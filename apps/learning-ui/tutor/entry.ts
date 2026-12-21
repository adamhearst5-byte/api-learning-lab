import { host } from './worker';
import html from '../dist/browser/index.html?raw';
const page = html
  .replace("connect-src 'none'", "connect-src 'self'")
  .replace('<head>', '<head><meta name="lab-tutor" content="available">');
export default host(page);
