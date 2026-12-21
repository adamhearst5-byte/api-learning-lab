import { createTokenService } from '@lab/bff-core';
import type { Role } from '../../client';

// A closed, offline exercise. The issuer and both verifiers deliberately live
// in one browser. No real credential is accepted, returned or stored on disk.
const issuer = 'fictional-lab';
const bff = 'learning-bff';
const algorithms = { name: 'ECDSA', hash: 'SHA-256' };
const bytes = (s: string) => new TextEncoder().encode(s);
function encode(data: Uint8Array) {
  return btoa(String.fromCharCode(...data))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}
const random = () => encode(crypto.getRandomValues(new Uint8Array(32)));
async function challenge(verifier: string) {
  return encode(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes(verifier))));
}

type Claims = {
  iss: string;
  aud: string;
  sub: Role | 'app';
  purpose: 'id' | 'delegated' | 'application';
  permissions: string[];
  nbf: number;
  exp: number;
};
type Gate =
  | 'accepted'
  | 'missing'
  | 'retired'
  | 'signature'
  | 'issuer'
  | 'audience'
  | 'purpose'
  | 'early'
  | 'expired';
type Proof = { kid: number; claims: Claims; signature: ArrayBuffer };

// Web Crypto signs the fixed teaching fields. These envelopes are private to
// this exercise. A deployed API needs its own trusted issuer and JWT library.
function content(kid: number, claims: Claims) {
  return bytes(JSON.stringify({ kid, claims }));
}
class FictionalIssuer {
  #kid = 0;
  #pair?: CryptoKeyPair;
  #initial?: Promise<void>;
  async rotate() {
    const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, [
      'sign',
      'verify',
    ]);
    this.#pair = pair;
    this.#kid++;
  }
  async issue(claims: Claims): Promise<Proof> {
    if (!this.#pair) await (this.#initial ??= this.rotate());
    const kid = this.#kid;
    const signature = await crypto.subtle.sign(
      algorithms,
      this.#pair!.privateKey,
      content(kid, claims),
    );
    return { kid, claims, signature };
  }
  async verify(
    proof: Proof | undefined,
    audience: string,
    purpose: Claims['purpose'],
    now: number,
  ): Promise<Gate> {
    if (!proof) return 'missing';
    const { kid, claims, signature } = proof;
    if (kid !== this.#kid || !this.#pair) return 'retired';
    if (
      !(await crypto.subtle.verify(
        algorithms,
        this.#pair.publicKey,
        signature,
        content(kid, claims),
      ))
    )
      return 'signature';
    if (claims.iss !== issuer) return 'issuer';
    if (claims.aud !== audience) return 'audience';
    if (claims.purpose !== purpose) return 'purpose';
    if (now < claims.nbf) return 'early';
    if (now >= claims.exp) return 'expired';
    return 'accepted';
  }
}

type Caller = { code: string; verifier: string };
type Pending = { code: string; challenge: string; role: Role; deadline: number };
type Session = { id: Proof; access: Proof };
export type Fault =
  | 'valid'
  | 'missing'
  | 'id'
  | 'issuer'
  | 'audience'
  | 'early'
  | 'expired'
  | 'signature'
  | 'retired';
export type Target = 'modules' | 'cases' | 'create';
const targets = {
  modules: ['module-catalogue-api', 'module-catalogue.read'],
  cases: ['support-request-api', 'support-request.read'],
  create: ['support-request-api', 'support-request.write'],
} as const;

export class Workshop {
  #authority = new FictionalIssuer();
  #client?: Caller;
  #pending?: Pending;
  #session?: Session;
  #consentNeeded = false;
  #now = 0; // Virtual time in seconds. Time only passes when the learner advances it.
  #grants = new Map<string, Proof>();
  #issued = 0;
  #getGrant = createTokenService(
    async (aud, scope) => {
      const proof = await this.#authority.issue({
        iss: issuer,
        aud,
        sub: 'app',
        permissions: [scope],
        purpose: 'application',
        nbf: this.#now,
        exp: this.#now + 60,
      });
      const handle = random();
      this.#grants.set(handle, proof);
      this.#issued++;
      return { accessToken: handle, expiresAtMs: proof.claims.exp * 1000 };
    },
    () => this.#now * 1000,
  );

  advance(seconds: number) {
    if (!Number.isSafeInteger(seconds) || seconds < 0)
      throw new Error('Use a positive whole number of seconds.');
    this.#now += seconds;
    for (const [handle, proof] of this.#grants)
      if (proof.claims.exp <= this.#now) this.#grants.delete(handle);
  }

  async begin(role: Role) {
    this.signOut();
    const verifier = random();
    const code = random();
    this.#pending = { code, challenge: await challenge(verifier), role, deadline: this.#now + 30 };
    this.#client = { code, verifier };
  }

  async exchange(useOriginal = true) {
    const client = this.#client;
    const pending = this.#pending;
    // Consume the code before the first await. A parallel replay cannot redeem it.
    this.#client = undefined;
    this.#pending = undefined;
    if (!pending || !client || pending.code !== client.code) return 'missing';
    if (this.#now >= pending.deadline) return 'expired';
    if ((await challenge(useOriginal ? client.verifier : random())) !== pending.challenge)
      return 'mismatch';
    const sub = pending.role;
    const claims = { sub, iss: issuer, nbf: this.#now, exp: this.#now + 60 };
    const id = await this.#authority.issue({
      ...claims,
      aud: 'learning-portal',
      purpose: 'id',
      permissions: [],
    });
    if ((await this.#authority.verify(id, 'learning-portal', 'id', this.#now)) !== 'accepted')
      return 'invalid';
    const access = await this.#authority.issue({
      ...claims,
      aud: bff,
      purpose: 'delegated',
      permissions: sub === 'adviser' ? ['portal.read', 'portal.write'] : ['portal.read'],
    });
    this.#session = { id, access };
    return 'signed-in';
  }
  signOut() {
    this.#session = undefined;
    this.#client = undefined;
    this.#pending = undefined;
    this.#consentNeeded = false;
  }
  requireInteraction() {
    this.#consentNeeded = true;
  }
  async silent() {
    if (!this.#session) return 'signed-out';
    if (this.#consentNeeded) return 'interaction';
    const access = this.#session.access;
    if (access.claims.exp > this.#now + 5) return 'cached';
    this.#session.access = await this.#authority.issue({
      ...access.claims,
      nbf: this.#now,
      exp: this.#now + 60,
    });
    return 'renewed';
  }

  async check(
    role: Role,
    learner: 'learner-001' | 'learner-002',
    operation: 'read' | 'write',
    fault: Fault,
  ) {
    await this.begin(role);
    if ((await this.exchange()) !== 'signed-in' || !this.#session)
      throw Error('Sign-in unavailable');
    let proof: Proof | undefined = this.#session.access;
    const claims = proof.claims;
    switch (fault) {
      case 'missing':
        proof = undefined;
        break;
      case 'id':
        proof = this.#session.id;
        break;
      case 'issuer':
        proof = await this.#authority.issue({ ...claims, iss: 'other-lab' });
        break;
      case 'audience':
        proof = await this.#authority.issue({ ...claims, aud: 'module-catalogue-api' });
        break;
      case 'expired':
        this.advance(60);
        break;
      case 'early':
        proof = await this.#authority.issue({ ...claims, nbf: this.#now + 1 });
        break;
      case 'signature':
        proof = { ...proof, signature: new ArrayBuffer(proof.signature.byteLength) };
        break;
      case 'retired':
        await this.#authority.rotate();
        break;
    }
    const gateway = await this.#authority.verify(proof, bff, 'delegated', this.#now);
    if (gateway !== 'accepted' || !proof) return { decision: gateway, status: 401 } as const;
    const second = await this.#authority.verify(proof, bff, 'delegated', this.#now);
    if (second !== 'accepted') return { decision: second, status: 401 } as const;
    if (!proof.claims.permissions.includes('portal.' + operation))
      return { decision: 'scope' as const, status: 403 as const };
    if (proof.claims.sub === 'reader' && learner === 'learner-002')
      return { decision: 'assignment' as const, status: 403 as const };
    return { decision: 'accepted' as const, status: 200 as const };
  }

  async parallel(target: Target, advance = 0) {
    this.advance(advance);
    const [aud, scope] = targets[target];
    const before = this.#issued;
    let calls = 0;
    const decisions = await Promise.all(
      [0, 1].map(async () => {
        let decision = '';
        const handle = await this.#getGrant(aud, scope, undefined, (value) => {
          decision = value;
        });
        const proof = this.#grants.get(handle);
        const authorised = async () =>
          (await this.#authority.verify(proof, aud, 'application', this.#now)) === 'accepted' &&
          proof?.claims.sub === 'app' &&
          proof.claims.permissions.includes(scope);
        // The gateway and the receiving service each check the same proof.
        if ((await authorised()) && (await authorised())) calls++;
        return decision;
      }),
    );
    return { aud, scope, calls, decisions, issued: this.#issued - before, now: this.#now };
  }
}
