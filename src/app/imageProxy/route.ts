import axios from 'axios';
import {NextRequest, NextResponse} from "next/server";
import { webcamsWithProxy, weatherWithProxy } from '@/config/placesConfig';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const url = searchParams.get('url');

  if (!url) {
    return NextResponse.json(
      { error: 'URL parameter is required' },
      { status: 400 }
    );
  }

  const urlWithoutTimestamp = url.split('?')[0];
  const webcam = webcamsWithProxy.find(w => w.url.split('?')[0] === urlWithoutTimestamp);
  const weather = weatherWithProxy.find(w => w.value.split('?')[0] === urlWithoutTimestamp);

  if (!webcam && !weather) {
    return NextResponse.json(
      { error: 'URL not allowed' },
      { status: 403 }
    );
  }

  const configuredUrl = webcam ? webcam.url : weather!.value;
  const targetUrl = new URL(configuredUrl);
  const query = url.slice(url.indexOf('?') + 1);
  if (/^(?:\d+|t=\d+)$/.test(query)) {
    targetUrl.search = `?${query}`;
  }

  const res = await axios.get(targetUrl.toString(), {
    responseType: 'arraybuffer',
    headers: webcam?.headers ?? weather?.headers ?? {},
    maxRedirects: 0,
  });

  return new NextResponse(res.data, {
    status: res.status,
    headers: {
      'Content-Type': String(res.headers['content-type'] || 'image/jpeg'),
      'Cache-Control': 'no-store',
    },
  });
}
