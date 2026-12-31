// These servers answer 200 with a fixed "not available" picture when a camera is down.
// Its exact size in bytes identifies it without downloading every image.
const PLACEHOLDER_SIZES = new Map<string, number>([
  ['etraffic.dgt.es', 32634],
  ['valdesqui.es', 89746],
]);
const TIMEOUT = 4000;

export const isWebcamAvailable = async (url: string): Promise<boolean> => {
  const placeholderSize = PLACEHOLDER_SIZES.get(new URL(url).hostname);
  if (placeholderSize === undefined) return true;

  try {
    const response = await fetch(`${url}?${Date.now()}`, {
      method: 'HEAD',
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT),
    });
    return response.headers.get('content-length') !== String(placeholderSize);
  } catch {
    // Without proof that the camera is down, keep showing it.
    return true;
  }
};

export const splitByAvailability = async <T>(
  items: T[],
  getUrl: (item: T) => string,
): Promise<{available: T[]; unavailable: T[]}> => {
  const availability = await Promise.all(items.map((item) => isWebcamAvailable(getUrl(item))));
  return {
    available: items.filter((_, index) => availability[index]),
    unavailable: items.filter((_, index) => !availability[index]),
  };
};
