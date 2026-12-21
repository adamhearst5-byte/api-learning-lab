const ui = 'apps/learning-ui/src/client.ts';
const server = 'apps/demo-bff/src/server.ts';
const gateway = 'apps/demo-bff/src/gateway.ts';
const client = 'packages/bff-core/src/client.ts';
const core = 'packages/bff-core/src/index.ts';

function step(
  service: string,
  eventType: string,
  sourceFile: string,
  sourceSymbol: string,
  explanation: string,
  simulated = false,
) {
  return { service, eventType, sourceFile, sourceSymbol, explanation, simulated };
}

// A slot describes where to look. Only an observed event fills it.
export const stages = [
  step(
    'Browser',
    'Portal action',
    ui,
    'portalClient',
    'The portal starts a typed operation. Its correlation ID follows all the fields in this call.',
  ),
  step(
    'Browser',
    'Apollo routing',
    ui,
    'portalClient',
    'A network operation reaches Apollo Link. A cached view can also be read locally.',
  ),
  step(
    'Browser',
    'Adviser label',
    ui,
    'portalClient',
    'The selected account supplies a demo label. No identity provider or silent login runs here.',
    true,
  ),
  step(
    'BFF',
    'HTTP entry',
    server,
    'createLocalBff',
    'Express receives POST /graphql and assigns the hop ID. The JSON parser limits requests to 32 KiB.',
  ),
  step(
    'BFF',
    'Caller check',
    server,
    'advisers',
    'The local host recognises the adviser label and reads the channel. Each REST service checks its own channel rules.',
    true,
  ),
  step(
    'BFF',
    'Request context',
    core,
    'createContext',
    'Apollo builds a context for this request after JSON parsing. Sibling fields share the verified caller.',
  ),
  step(
    'BFF',
    'GraphQL document',
    server,
    'requestDidStart',
    'Apollo selects a validated operation or reports a document error before execution. It can reuse a parsed document.',
  ),
  step(
    'BFF',
    'Resolver input',
    server,
    'willResolveField',
    'Each root field receives its own arguments. Only the number of arguments is recorded.',
  ),
  step(
    'BFF',
    'Portal permission',
    core,
    'authorise',
    'Check the operation scope and the learner assignment separately. A session lookup also checks the returned owner. Compare the decisions for each field.',
  ),
  step(
    'BFF',
    'Domain service',
    'packages/bff-core/src/services.ts',
    'createServices',
    'The service chooses a downstream operation. A write can require a record check before a second call.',
  ),
  step(
    'BFF',
    'Grant cache',
    'packages/bff-core/src/tokens.ts',
    'getToken',
    'The cache key combines audience and scope. A parallel call can share an acquisition.',
  ),
  step(
    'BFF',
    'Application grant',
    client,
    'attempt',
    'The BFF uses its own demo grant for the target API. A rejected read may renew once.',
    true,
  ),
  step(
    'BFF',
    'Outbound HTTP',
    client,
    'attempt',
    'Each attempt gets a new request ID. Resource identifiers and request values are omitted.',
  ),
  step(
    'Gateway',
    'Forwarding policy',
    gateway,
    'createGateway',
    'The optional proxy checks the local grant and rate limit. A forwarded call gets another request ID.',
    true,
  ),
  step(
    'REST',
    'REST handler',
    'apps/local-apis/src/host.ts',
    'createHttpHost',
    'The API checks the application scope, channel and business rules. Look for a domain code on a rejection.',
  ),
  step(
    'Gateway',
    'Gateway response',
    gateway,
    'createGateway',
    'The proxy returns an HTTP status. A policy rejection can end here without reaching REST.',
  ),
  step(
    'BFF',
    'Response contract',
    client,
    'request',
    'The client checks HTTP status and validates successful bodies against the expected Zod schema.',
  ),
  step(
    'BFF',
    'Field result',
    server,
    'willResolveField',
    'The service maps verified data or raises a safe error. A failed field can leave sibling fields usable.',
  ),
  step(
    'BFF',
    'GraphQL result',
    server,
    'willSendResponse',
    'Apollo assembles data and field errors. HTTP 200 can still carry GraphQL errors.',
  ),
  step(
    'BFF',
    'HTTP response',
    server,
    'createLocalBff',
    'Express finishes the response with the original correlation ID and the BFF request ID.',
  ),
  step(
    'Browser',
    'Apollo result',
    ui,
    'record',
    'The link reports the network result to Apollo. The operation policy determines how Apollo caches it.',
  ),
  step(
    'Browser',
    'React commit',
    'apps/learning-ui/src/Portal.tsx',
    'Portal',
    'React committed the portal activity update. Inspect the result for errors and partial data.',
  ),
];
