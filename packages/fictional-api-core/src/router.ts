// A very small path matcher.
//
// Express does this for you. It is written out here so that the routing step
// is visible, and so the fictional APIs do not depend on any web framework.

/**
 * Matches a path against a pattern such as `/learners/:learnerId/modules`.
 *
 * Returns the captured parameters when the path matches, or null when it
 * does not. Segments starting with `:` capture one path segment each.
 */
export function matchPath(pattern: string, path: string): Record<string, string> | null {
  const patternSegments = pattern.split('/').filter(Boolean);
  const pathSegments = path.split('/').filter(Boolean);

  if (patternSegments.length !== pathSegments.length) {
    return null;
  }

  const params: Record<string, string> = {};

  for (let index = 0; index < patternSegments.length; index += 1) {
    // Both arrays have the same length, so these lookups always succeed.
    const expected = patternSegments[index] as string;
    const actual = pathSegments[index] as string;

    if (expected.startsWith(':')) {
      try {
        params[expected.slice(1)] = decodeURIComponent(actual);
      } catch {
        // A malformed percent-encoding such as "%E0%A4%A" cannot be decoded.
        // Treat it as "no such route" instead of letting the error escape.
        return null;
      }
    } else if (expected !== actual) {
      return null;
    }
  }

  return params;
}
