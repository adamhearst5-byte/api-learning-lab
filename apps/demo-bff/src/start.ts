import { TraceCollector } from '@lab/request-tracing';
import { startLocalApis } from '@lab/local-apis';
import { createGateway } from './gateway';
import { httpTransport, localDependencies } from './local';
import { createLocalBff } from './server';

const traces = new TraceCollector();
const gateway = process.argv.includes('--gateway');
if (gateway) {
  createGateway(localDependencies().send, 240, traces).listen(4105, '127.0.0.1', (error) => {
    if (error) throw error;
    console.log('Local downstream gateway on port 4105');
  });
}
const transport = gateway ? httpTransport((name) => 'http://127.0.0.1:4105/' + name) : undefined;
const { app } = await createLocalBff(localDependencies(transport), traces);
startLocalApis([], traces);
app.listen(4100, '127.0.0.1', (error) => {
  if (error) {
    console.error('Unable to start the BFF on port 4100');
    process.exit(1);
  }
  console.log('Local GraphQL endpoint ready at http://127.0.0.1:4100/graphql');
});
