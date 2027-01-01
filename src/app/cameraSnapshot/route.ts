import {
  getCameraSnapshot,
  getCameraTimestampInfoForImage,
} from '@/lib/webcams/cameraTimestamp';
import {resolveCameraRequest} from '@/lib/webcams/cameraUrl';
import {resolveImagePipelineConfig} from '@/config/imagePipelineConfig';

export const revalidate = 0;

export async function GET(request: Request) {
  const requestedUrl = new URL(request.url).searchParams.get('url');
  if (!requestedUrl) {
    return Response.json({error: 'URL parameter is required'}, {status: 400});
  }

  const cameraRequest = resolveCameraRequest(requestedUrl);
  if (!cameraRequest) {
    return Response.json({error: 'URL not allowed'}, {status: 403});
  }

  const snapshot = await getCameraSnapshot(cameraRequest.url, cameraRequest.headers);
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

const readImageBody = async (request: Request, maxBytes: number): Promise<Buffer | null> => {
  const reader = request.body?.getReader();
  if (!reader) return null;

  const chunks: Buffer[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const {done, value} = await reader.read();
      if (done) return Buffer.concat(chunks, totalBytes);
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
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

  const cameraRequest = resolveCameraRequest(requestedUrl);
  if (!cameraRequest) {
    return Response.json({error: 'URL not allowed'}, {status: 403});
  }
  const pipelineConfig = resolveImagePipelineConfig(new URL(cameraRequest.url));
  if (!pipelineConfig) {
    return Response.json({error: 'URL not allowed'}, {status: 403});
  }

  const contentLength = Number(request.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength > pipelineConfig.maxImageBytes) {
    return Response.json({error: 'Image is too large'}, {status: 413});
  }
  if (!request.headers.get('content-type')?.startsWith('image/')) {
    return Response.json({error: 'An image body is required'}, {status: 415});
  }

  const image = await readImageBody(request, pipelineConfig.maxImageBytes);
  if (!image || image.length === 0) {
    return Response.json({error: 'Image is missing or too large'}, {status: 413});
  }

  const timestampInfo = await getCameraTimestampInfoForImage(
    cameraRequest.url,
    image,
    request.headers.get('x-camera-last-modified'),
  );
  const lastModified = request.headers.get('x-camera-last-modified');
  return Response.json(
    timestampInfo
      ? {...timestampInfo, ...(lastModified === null ? {} : {lastModified})}
      : null,
    {headers: {'Cache-Control': 'no-store'}},
  );
}