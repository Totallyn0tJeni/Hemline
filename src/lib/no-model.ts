/**
 * Stands in for @imgly/background-removal in the one-page demo build, which
 * would otherwise grow past 100 megabytes. The demo uses the simple cut-out.
 */
export function removeBackground(): Promise<Blob> {
  return Promise.reject(new Error('The cut-out model is not part of the one-page demo.'))
}
