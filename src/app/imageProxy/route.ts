import {NextRequest, NextResponse} from "next/server";
import {retrieveImage} from '@/lib/images/safeImageRetrieval';
import {resolveProxyImageRequest} from '@/lib/webcams/cameraUrl';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const url = searchParams.get('url');

  if (!url) {
    return NextResponse.json(
      { error: 'URL parameter is required' },
      { status: 400 }
    );
  }

  const imageRequest = resolveProxyImageRequest(url);
  if (!imageRequest) {
    return NextResponse.json(
      { error: 'URL not allowed' },
      { status: 403 }
    );
  }

  const image = await retrieveImage(imageRequest.url, {headers: imageRequest.headers});
  if (!image) {
    return NextResponse.json({error: 'Unable to load image'}, {status: 502});
  }

  return new NextResponse(new Uint8Array(image.image), {
    headers: {
      'Content-Type': image.contentType,
      'Cache-Control': 'no-store',
    },
  });
}
