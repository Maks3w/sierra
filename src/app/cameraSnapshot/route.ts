import places from '@/config/placesConfig';
import {
  getCameraSnapshot,
  getCameraTimestampInfoForImage,
  MAX_CAMERA_IMAGE_BYTES,
} from '@/lib/webcams/cameraTimestamp';

export const revalidate = 0;

const configuredWebcams = places.flatMap(({webcams}) => webcams);

const getAllowedWebcam = (value: string) => {
  const webcam = configuredWebcams.find(({url}) => url === value);
  return webcam ? {url: webcam.url, headers: webcam.headers} : null;
};

const isAllowedRoadCamera = (value: string): boolean => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' &&
      url.hostname === 'etraffic.dgt.es' &&
      !url.port &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash &&
      /^\/camarasEtraffic\/\d+\.jpg$/.test(url.pathname);
  } catch {
    return false;
  }
};

export async function GET(request: Request) {
  const requestedUrl = new URL(request.url).searchParams.get('url');
  if (!requestedUrl) {
    return Response.json({error: 'URL parameter is required'}, {status: 400});
  }

  const webcam = getAllowedWebcam(requestedUrl);
  let resolvedUrl: string | null = null;
  if (webcam) {
    resolvedUrl = webcam.url;
  } else if (isAllowedRoadCamera(requestedUrl)) {
    resolvedUrl = new URL(requestedUrl).toString();
  } else {
    return Response.json({error: 'URL not allowed'}, {status: 403});
  }

  const snapshot = await getCameraSnapshot(resolvedUrl, webcam?.headers);
  if (!snapshot) {
    return Response.json({error: 'Unable to load camera snapshot'}, {status: 502});
  }

  const headers = new Headers({
    'Cache-Control': 'no-store',
    'Content-Type': snapshot.contentType,
    'X-Content-Type-Options': 'nosniff',
  });
  if (snapshot.lastModified) {
    headers.set('X-Camera-Last-Modified', snapshot.lastModified);
  }

  return new Response(new Uint8Array(snapshot.image), {headers});
}

const readImageBody = async (request: Request): Promise<Buffer | null> => {
  const reader = request.body?.getReader();
  if (!reader) return null;

  const chunks: Buffer[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const {done, value} = await reader.read();
      if (done) return Buffer.concat(chunks, totalBytes);
      totalBytes += value.byteLength;
      if (totalBytes > MAX_CAMERA_IMAGE_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }
};

export async function POST(request: Request) {
  const requestedUrl = new URL(request.url).searchParams.get('url');
  if (!requestedUrl) {
    return Response.json({error: 'URL parameter is required'}, {status: 400});
  }

  if (!getAllowedWebcam(requestedUrl) && !isAllowedRoadCamera(requestedUrl)) {
    return Response.json({error: 'URL not allowed'}, {status: 403});
  }

  const contentLength = Number(request.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength > MAX_CAMERA_IMAGE_BYTES) {
    return Response.json({error: 'Image is too large'}, {status: 413});
  }
  if (!request.headers.get('content-type')?.startsWith('image/')) {
    return Response.json({error: 'An image body is required'}, {status: 415});
  }

  const image = await readImageBody(request);
  if (!image || image.length === 0) {
    return Response.json({error: 'Image is missing or too large'}, {status: 413});
  }

  const timestampInfo = await getCameraTimestampInfoForImage(
    requestedUrl,
    image,
    request.headers.get('x-camera-last-modified'),
  );
  return Response.json(timestampInfo, {headers: {'Cache-Control': 'no-store'}});
}