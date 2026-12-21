/**
 * Shared helpers for component tests. wrec renders asynchronously
 * (connectedCallback awaits template setup), so assertions poll with
 * `until` instead of sleeping fixed amounts.
 */

/** Poll until `predicate` holds; throws after `timeoutMs`. */
export async function until(
  predicate: () => boolean,
  timeoutMs = 2000,
): Promise<void> {
  const start = Date.now();
  while (!predicate()) {
    if (Date.now() - start > timeoutMs) {
      throw new Error('condition not met within ' + timeoutMs + 'ms');
    }
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}
