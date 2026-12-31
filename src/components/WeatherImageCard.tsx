import WeatherImageCardView from '@/components/WeatherImageCardView';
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
  const imageUrl = weather.needsProxy
    ? `/imageProxy?url=${encodeURIComponent(weather.value)}`
    : weather.value;

  return <WeatherImageCardView weather={weather} placeName={placeName} imageUrl={imageUrl}/>;
}

export default async function WeatherImageCard({weather, placeName}: WeatherImageCardProps) {
  const freshness = await getWeatherImageFreshness(
    weather.value,
    weather.headers,
    placeName,
  );
  const imageUrl = weather.needsProxy
    ? `/imageProxy?url=${encodeURIComponent(`${weather.value}?t=${freshness.checkedAt}`)}`
    : weather.value;

  return <WeatherImageCardView weather={weather} placeName={placeName} imageUrl={imageUrl} freshness={freshness}/>;
}