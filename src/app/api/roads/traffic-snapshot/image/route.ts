import {Buffer} from 'node:buffer';
import {PICTOGRAM_BASE} from '@/lib/dgt/etrafficApi';

const ICON_PATTERN = /^[A-Za-z0-9_-]+$/;
const ICON_SIZE = 96;
const COLUMN_COUNT = 4;

const fetchPictogram = async (icon: string): Promise<string> => {
  const response = await fetch(
    `${PICTOGRAM_BASE}/${encodeURIComponent(icon)}.png`,
    {signal: AbortSignal.timeout(9000)},
  );
  if (!response.ok) {
    throw new Error(`Failed to load PMV pictogram ${icon} (${response.status}).`);
  }

  return Buffer.from(await response.arrayBuffer()).toString('base64');
};

export async function GET(request: Request) {
  const iconCodes = new URL(request.url).searchParams.get('icons')?.split(',') ?? [];
  if (iconCodes.length === 0 || iconCodes.some((icon) => !ICON_PATTERN.test(icon))) {
    return new Response('Invalid PMV pictograms.', {status: 400});
  }

  try {
    const pictograms = await Promise.all(iconCodes.map(fetchPictogram));
    const columns = Math.min(COLUMN_COUNT, pictograms.length);
    const rows = Math.ceil(pictograms.length / columns);
    const imageElements = pictograms.map((pictogram, index) => {
      const x = (index % columns) * ICON_SIZE;
      const y = Math.floor(index / columns) * ICON_SIZE;
      return `<image x="${x}" y="${y}" width="${ICON_SIZE}" height="${ICON_SIZE}" href="data:image/png;base64,${pictogram}" preserveAspectRatio="xMidYMid meet"/>`;
    });
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${columns * ICON_SIZE}" height="${rows * ICON_SIZE}" viewBox="0 0 ${columns * ICON_SIZE} ${rows * ICON_SIZE}">${imageElements.join('')}</svg>`;

    return new Response(svg, {
      headers: {
        'Cache-Control': 'public, max-age=300',
        'Content-Type': 'image/svg+xml',
      },
    });
  } catch {
    return new Response('Unable to build the PMV pictogram image.', {status: 502});
  }
}
