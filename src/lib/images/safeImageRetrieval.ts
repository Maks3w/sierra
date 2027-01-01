import {resolveImagePipelineConfig} from '@/config/imagePipelineConfig';

export interface RetrievedImage {
  image: Buffer;
  contentType: string;
  lastModified: string | null;
}

export interface RetrieveImageOptions {
  headers?: Record<string, string>;
  cacheBust?: boolean;
}

export const retrieveImage = async (
  value: string,
  {headers, cacheBust = false}: RetrieveImageOptions = {},
): Promise<RetrievedImage | null> => {
  try {
    const url = new URL(value);
    const settings = resolveImagePipelineConfig(url);
    if (!settings) {
      console.warn(`Image URL is not registered: ${value}`);
      return null;
    }
    if (url.origin !== settings.origin) {
      console.warn(`Image URL origin mismatch: ${value}`);
      return null;
    }

    const requestUrl = new URL(url.pathname, settings.origin);
    const query = url.search.slice(1);
    if (/^(?:\d+|t=\d+)$/.test(query)) requestUrl.search = `?${query}`;
    if (cacheBust) requestUrl.searchParams.set('t', String(Date.now()));

    const maxBytes = settings.maxImageBytes;
    const timeoutMs = settings.requestTimeoutMs;

    const response = await fetch(requestUrl, {
      headers: {...settings.headers, ...headers},
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
      console.warn(`Image source returned HTTP ${response.status}: ${value}`);
      return null;
    }

    const responseContentType = response.headers.get('content-type');
    const mediaType = responseContentType?.split(';', 1)[0].trim();
    if (mediaType && !/^image\/[a-z0-9.+-]+$/i.test(mediaType)) {
      console.warn(`Image source returned a non-image content type: ${value}`);
      return null;
    }
    const contentType = responseContentType ?? settings.contentTypeFallback;
    if (!contentType) {
      console.warn(`Image source omitted its content type and has no configured fallback: ${value}`);
      return null;
    }

    const contentLengthHeader = response.headers.get('content-length');
    const contentLength = contentLengthHeader === null ? Number.NaN : Number(contentLengthHeader);
    if (Number.isFinite(contentLength) && contentLength > maxBytes) {
      console.warn(`Image exceeds the maximum size: ${value}`);
      return null;
    }

    const reader = response.body?.getReader();
    if (!reader) return null;
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    try {
      while (true) {
        const {done, value: chunk} = await reader.read();
        if (done) break;
        totalBytes += chunk.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel();
          console.warn(`Image exceeds the maximum size: ${value}`);
          return null;
        }
        chunks.push(Buffer.from(chunk));
      }
    } finally {
      reader.releaseLock();
    }

    return {
      image: Buffer.concat(chunks, totalBytes),
      contentType,
      lastModified: response.headers.get('last-modified'),
    };
  } catch (error) {
    console.error('Failed to retrieve image: %s', value, error);
    return null;
  }
};