import WeatherImageCardView from '@/components/WeatherImageCardView';
import {getImageResourceConfig} from '@/config/imagePipelineConfig';
import {getWeatherImageFreshness} from '@/lib/weather/weatherFreshness';
import type {Weather} from '@/types/Places';

interface WeatherImageCardProps {
  weather: Weather;
  placeName: string;
}

interface WeatherImageCardFallbackProps {
  weather: Weather;
  placeName?: string;
}

export function WeatherImageCardFallback({weather, placeName = ''}: WeatherImageCardFallbackProps) {
  const resource = getImageResourceConfig(weather.imageResourceId);
  const isProxy = resource?.proxy ?? false;
  const imageUrl = isProxy
    ? `/imageProxy?url=${encodeURIComponent(weather.value)}`
    : weather.value;

  return <WeatherImageCardView weather={weather} placeName={placeName} imageUrl={imageUrl} isProxy={isProxy}/>;
}

export default async function WeatherImageCard({weather, placeName}: WeatherImageCardProps) {
  const resource = getImageResourceConfig(weather.imageResourceId);
  const freshness = await getWeatherImageFreshness(
    weather.value,
    resource?.headers,
    placeName,
  );
  const isProxy = resource?.proxy ?? false;
  const imageUrl = isProxy
    ? `/imageProxy?url=${encodeURIComponent(`${weather.value}?t=${freshness.checkedAt}`)}`
    : weather.value;

  return <WeatherImageCardView
    weather={weather}
    placeName={placeName}
    imageUrl={imageUrl}
    isProxy={isProxy}
    freshness={freshness}
  />;
}