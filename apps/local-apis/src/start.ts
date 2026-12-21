import { createHost, services, verifyLocalLabel, type Service } from './index';

const selected = process.argv.slice(2);
const names = Object.keys(services) as Service[];
if (selected.some((name) => !Object.hasOwn(services, name))) {
  throw new Error('Choose a service from ' + names.join(', '));
}

console.log('Local exercise only. Public demo labels are enabled. Restart to reset data.');
for (const name of names) {
  if (selected.length && !selected.includes(name)) continue;
  const { port } = services[name];
  createHost(name, verifyLocalLabel).listen(port, '127.0.0.1', (error) => {
    if (error) {
      console.error('Unable to start', name, 'on port', port);
      process.exit(1);
    }
    console.log(name, 'http://127.0.0.1:' + port + '/health');
  });
}
