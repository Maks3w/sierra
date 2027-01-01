import PlaceWebcams, {getUnavailableWebcams, PlaceWebcamsFallback} from '@/components/PlaceWebcams';
import InfonieveWidget from '@/components/InfonieveWidget';
import places from '@/config/imagePipelineConfig';
import AemetWidget from "@/components/AemetWidget";
import WeatherImageCard, {WeatherImageCardFallback} from '@/components/WeatherImageCard';
import {notFound} from "next/navigation";
import StopTimes from "@/components/crtm/StopTimes";
import {Suspense} from "react";
import Section from "@/components/Section";
import CardTitle from "@/components/CardTitle";
import AutoRefresh from '@/components/AutoRefresh';
import UnavailableItems from '@/components/UnavailableItems';
import {PublicTransportDirection, PublicTransportType} from "@/types/Places";
import {UnavailableResourcesProvider} from '@/components/UnavailableResources';
import UnavailableResourcesSummary from '@/components/UnavailableResourcesSummary';
import {resolveImagePipelineConfig} from '@/config/imagePipelineConfig';

export const maxDuration = 30;

const getTransportTypeLabel = (type: PublicTransportType) => (
  type === PublicTransportType.BUS ? 'Autobús' : 'Tren'
);

const getTransportDirectionLabel = (direction: string) => {
  switch (direction) {
    case PublicTransportDirection.UP:
      return 'Subida';
    case PublicTransportDirection.DOWN:
      return 'Bajada';
    case PublicTransportDirection.BOTH:
      return 'Ambos sentidos';
    default:
      return direction;
  }
};

export default async function Home({params}: {
  params: Promise<{ placeName: string }>
}) {
  const {placeName: _placeName} = await params
  const placeName = decodeURIComponent(_placeName)

  const selectedPlace = places.find(p => p.name === placeName);
  if (!selectedPlace) {
    notFound()
  }

  const {infoNieve, socialNetwork, weather: weatherSources, publicTransport} = selectedPlace;
  const imageWeatherSources = weatherSources.filter((weather) => Boolean(weather.imageResourceId));
  const weatherRefreshIntervalMinutes = imageWeatherSources.length > 0
    ? Math.min(...imageWeatherSources.map(({value}) => {
      const pipelineConfig = resolveImagePipelineConfig(new URL(value));
      if (!pipelineConfig) throw new Error(`Unknown image configuration: ${value}`);
      return pipelineConfig.freshness.refreshIntervalMinutes;
    }))
    : null;

  const pageContent = (
    <div>
      <div className="mb-4 flex flex-wrap items-baseline gap-x-3 gap-y-2">
        <h1 className="text-2xl font-bold">{selectedPlace.name}</h1>
        <UnavailableResourcesSummary
          resources={[
            {
              category: 'camera',
              singularLabel: 'cámara activa',
              pluralLabel: 'cámaras activas',
              total: selectedPlace.webcams.length,
              unavailableCount: selectedPlace.webcams.filter(({unavailableReason}) => unavailableReason).length,
            },
            {
              category: 'weather',
              singularLabel: 'reporte meteorológico activo',
              pluralLabel: 'reportes meteorológicos activos',
              total: imageWeatherSources.length,
            },
            {
              category: 'transport',
              singularLabel: 'tarjeta de transporte activa',
              pluralLabel: 'tarjetas de transporte activas',
              total: publicTransport.length,
            },
          ]}
        />
      </div>
      <Suspense fallback={<PlaceWebcamsFallback place={selectedPlace}/>}>
        <PlaceWebcams place={selectedPlace}/>
      </Suspense>
      {(infoNieve || socialNetwork.twitter) && <Section
        title={infoNieve ? 'Estación y redes sociales' : 'Redes sociales'}
      >
        {infoNieve && (
          <div className="bg-gray-800 rounded-lg shadow-md overflow-hidden">
            <CardTitle category="ski">Estación de esquí</CardTitle>
            <div className="aspect-w-16 aspect-h-9 relative text-center">
              <InfonieveWidget estacion={infoNieve}/>
            </div>
          </div>
        )}
        {socialNetwork.twitter && (
          <div className="bg-gray-800 rounded-lg shadow-md overflow-hidden">
            <CardTitle category="social">Redes Sociales</CardTitle>
            <div className="aspect-w-16 aspect-h-9 relative text-center">
              <a className="twitter-timeline" data-dnt="true" data-theme="dark" href={`https://x.com/${socialNetwork.twitter}`}>Publicaciones de @{socialNetwork.twitter}</a> <script async src="https://platform.x.com/widgets.js" charSet="utf-8"></script>
            </div>
          </div>
        )}
      </Section>}
      {weatherSources.length > 0 && <Section title="Tiempo">
        {weatherSources.map((weather) => (
          weather.type === 'Aemet' ? (
            <div className="bg-gray-800 rounded-lg shadow-md overflow-hidden" key={weather.type}>
              <CardTitle category="weather">{weather.type}</CardTitle>
              <div className="aspect-w-16 aspect-h-9 relative text-center bg-white">
                <AemetWidget locationId={weather.value}/>
              </div>
            </div>
          ) : (
            <Suspense
              key={weather.type}
              fallback={<WeatherImageCardFallback weather={weather} placeName={selectedPlace.name}/>}
            >
              <WeatherImageCard weather={weather} placeName={selectedPlace.name}/>
            </Suspense>
          )
        ))}
      </Section>}
      {publicTransport.length > 0 && <Section title="Transporte público">
        {publicTransport.map((transport) => (
          <div className="bg-gray-800 rounded-lg shadow-md overflow-hidden" key={transport.id}>
            <CardTitle category={transport.type === PublicTransportType.BUS ? 'bus' : 'train'}>
              {getTransportTypeLabel(transport.type)} · {getTransportDirectionLabel(transport.direction)} · Parada {transport.id}
            </CardTitle>
            <div className="aspect-w-16 aspect-h-9 relative p-4 text-left">
              <Suspense fallback={<p role="status">Cargando horarios…</p>}>
                <StopTimes
                  stopId={transport.id}
                  title={`${getTransportTypeLabel(transport.type)} · ${getTransportDirectionLabel(transport.direction)} · Parada ${transport.id}`}
                  titleCategory={transport.type === PublicTransportType.BUS ? 'bus' : 'train'}
                />
              </Suspense>
            </div>
          </div>
        ))}
      </Section>}
      <UnavailableItems cameras={getUnavailableWebcams(selectedPlace)}/>
    </div>
  );

  return (
    <UnavailableResourcesProvider>
      {weatherRefreshIntervalMinutes === null
        ? pageContent
        : <AutoRefresh interval={weatherRefreshIntervalMinutes * 60}>{pageContent}</AutoRefresh>}
    </UnavailableResourcesProvider>
  );
}
