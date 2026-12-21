// Each run gets a fresh fixture. Evidence contains only small, synthetic
// observations. There is no URL, free text, executable input or wall clock.
export type Evidence = Record<string, string | number>;
interface Trial {
  label: string;
  run: () => Evidence | Promise<Evidence>;
}
export interface Fault {
  id: string;
  area: 'Browser' | 'Gateway' | 'GraphQL' | 'Resilience' | 'Writes' | 'Configuration';
  title: string;
  symptom: string;
  question: string;
  // One observation to predict. The expected value is independent of the model.
  observe: string;
  choices: (string | number)[];
  initial: Evidence;
  target: Evidence;
  trials: Trial[];
  explanation: string;
  tryNext: string;
}

export function matches(actual: Evidence, expected: Evidence) {
  return Object.entries(expected).every(([name, value]) => actual[name] === value);
}

// A passing regression reproduces the failure AND distinguishes exactly
// one effective intervention from the other policies.
export async function checkScenario(item: Fault) {
  const results = await Promise.all(item.trials.map((t) => t.run()));
  return (
    matches(results[0]!, item.initial) &&
    !matches(results[0]!, item.target) &&
    results.slice(1).filter((r) => matches(r, item.target)).length === 1
  );
}
