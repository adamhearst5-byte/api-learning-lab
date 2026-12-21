import { startLocalApis } from '@lab/local-apis';
import { localDependencies } from './local';
import { createLocalBff } from './server';

const { app } = await createLocalBff(localDependencies());
startLocalApis();
app.listen(4100, '127.0.0.1', (error) => {
  if (error) {
    console.error('Unable to start the BFF on port 4100');
    process.exit(1);
  }
  console.log('Local GraphQL endpoint ready at http://127.0.0.1:4100/graphql');
});
