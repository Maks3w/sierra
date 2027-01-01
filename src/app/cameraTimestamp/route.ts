import {
  getCameraSnapshot,
  getCameraTimestampInfoForImage,
} from '@/lib/webcams/cameraTimestamp';
import {resolveImagePipelineConfig} from '@/config/imagePipelineConfig';
import {resolveCameraRequest} from '@/lib/webcams/cameraUrl';

export const revalidate = 0;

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

  const snapshot = await getCameraSnapshot(cameraRequest.url, cameraRequest.headers);
  if (!snapshot) {
    return Response.json({error: 'Unable to load camera snapshot'}, {status: 502});
  }

  const timestampInfo = await getCameraTimestampInfoForImage(
    cameraRequest.url,
    snapshot.image,
    snapshot.lastModified,
  );
  return Response.json(timestampInfo, {headers: {'Cache-Control': 'no-store'}});
}