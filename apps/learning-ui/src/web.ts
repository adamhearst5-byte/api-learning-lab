import { installBrowserLab } from './browser/install';
import { mount } from './app';

// Keep the private host's tutor transport separate from the simulated APIs.
const tutorFetch = globalThis.fetch.bind(globalThis);
installBrowserLab();
mount(tutorFetch);
