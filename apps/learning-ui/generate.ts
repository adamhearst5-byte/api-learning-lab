import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { buildSchema, parse } from 'graphql';
import { typeDefs } from '@lab/bff-core';
import { codegen } from '@graphql-codegen/core';
import * as operations from '@graphql-codegen/typescript-operations';
import * as typed from '@graphql-codegen/typed-document-node';

const path = new URL('src/operations.graphql', import.meta.url);
const output = new URL('src/generated/', import.meta.url);
const document = parse(await readFile(path, 'utf8'));
const result = await codegen({
  filename: 'portal.ts',
  schema: parse(typeDefs),
  schemaAst: buildSchema(typeDefs),
  documents: [{ location: path.pathname, document }],
  config: { useTypeImports: true, inlineFragmentTypes: 'inline', skipTypename: true },
  plugins: [{ operations: {} }, { typed: {} }],
  pluginMap: { operations, typed },
});
await mkdir(output, { recursive: true });
await writeFile(new URL('portal.ts', output), result);

import { material } from './tutor/material';
await writeFile(new URL('material.ts', output), await material());
