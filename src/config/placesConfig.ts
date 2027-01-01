import {PublicTransportDirection, PublicTransportType} from "@/types/Places";
import type {Place, PlaceDefinition} from '@/types/Places';
import {getImageResourceUrl} from './imagePipelineConfig';

const placeDefinitions: PlaceDefinition[] = [
  {
    name: 'Cotos',
    webcams: [
      {
        name: 'Puerto de Cotos',
        providerName: 'DGT',
        providerImage: 'SG-615 PK 6.7 D',
        refreshInterval: 5,
        delayTime: 10,
        imageResourceId: 'dgt.161042',
      },
      {
        name: 'Parada de autobús',
        providerName: 'Venta Marcelino',
        providerImage: 'Venta Marcelino Oeste',
        refreshInterval: 5,
        delayTime: 0,
        imageResourceId: 'meteocercedilla.webcam-oeste',
      },
      {
        name: 'Helipuerto',
        providerName: 'Venta Marcelino',
        providerImage: 'Venta Marcelino Sur',
        refreshInterval: 5,
        delayTime: 0,
        imageResourceId: 'meteocercedilla.webcam-sur',
      },
      {
        name: 'Refugio',
        providerName: 'Venta Marcelino',
        providerImage: 'Venta Marcelino Norte',
        refreshInterval: 5,
        delayTime: 0,
        imageResourceId: 'meteocercedilla.webcam-norte',
      },
    ],
    socialNetwork: {
      twitter: 'VentaMarcelino',
    },
    publicTransport: [
      {
        id: "8_09196",
        type: PublicTransportType.BUS,
        direction: PublicTransportDirection.UP,
      },
      {
        id: "8_09198",
        type: PublicTransportType.BUS,
        direction: PublicTransportDirection.DOWN,
      },
      {
        id: "5_23",
        type: PublicTransportType.TRAIN,
        direction: PublicTransportDirection.BOTH,
      }
    ],
    weather: [
      {
        type: 'Temperatura',
        imageResourceId: 'meteocercedilla.weather-temperature',
      },
      {
        type: 'Velocidad del viento',
        imageResourceId: 'meteocercedilla.weather-wind',
      },
      {
        type: 'Precipitaciones',
        imageResourceId: 'meteocercedilla.weather-rain',
      },
    ],
  },
  {
    name: 'Navacerrada',
    webcams: [
      {
        name: 'Puerto de Navacerrada',
        providerName: 'DGT',
        providerImage: 'CL-601 PK 24 C',
        refreshInterval: 5,
        delayTime: 10,
        imageResourceId: 'dgt.163996',
      },
      {
        name: 'Pista El Telégrafo',
        providerName: 'SkiNavacerrada',
        providerImage: 'El Telégrafo',
        refreshInterval: 5,
        delayTime: 10,
        imageResourceId: 'puertonavacerrada.telegrafo-webcam',
      },
      {
        name: 'Estacion de Tren',
        providerName: 'Meteosierra',
        providerImage: 'Puerto de Navacerrada',
        refreshInterval: 5,
        delayTime: 0,
        imageResourceId: 'meteosierra.puerto-webcam',
      },
      {
        name: 'Pica de nieve',
        providerName: 'Meteosierra',
        providerImage: 'Webcam Telégrafo',
        refreshInterval: 5,
        delayTime: 0,
        imageResourceId: 'meteosierra.telegrafo-webcam',
      },
      {
        name: 'Fuente de los Geólogos',
        providerName: 'DGT',
        providerImage: 'M-601 PK 18.5 D',
        refreshInterval: 5,
        delayTime: 10,
        imageResourceId: 'dgt.161041',
      },
      {
        name: 'El Ventorillo',
        providerName: 'DGT',
        providerImage: 'M-601 PK 15.6 D',
        refreshInterval: 5,
        delayTime: 10,
        imageResourceId: 'dgt.161040',
      },
      {
        name: 'La Fonda Real',
        providerName: 'DGT',
        providerImage: 'M-601 PK 12.7 C',
        refreshInterval: 5,
        delayTime: 10,
        imageResourceId: 'dgt.168411',
      },
      {
        name: 'Cruce M-601, M-607, M-614',
        providerName: 'DGT',
        providerImage: 'M-601 PK 12.5 C',
        refreshInterval: 5,
        delayTime: 10,
        imageResourceId: 'dgt.163994',
      },
    ],
    socialNetwork: {
      twitter: 'SkiNavacerrada',
    },
    infoNieve: 26,
    publicTransport: [
      {
        id: "8_09195",
        type: PublicTransportType.BUS,
        direction: PublicTransportDirection.UP,
      },
      {
        id: "8_09199",
        type: PublicTransportType.BUS,
        direction: PublicTransportDirection.DOWN,
      },
      {
        id: "5_63",
        type: PublicTransportType.TRAIN,
        direction: PublicTransportDirection.BOTH,
      }
    ],
    weather: [
      {
        type: 'Hotel Corzo',
        imageResourceId: 'meteosierra.weather-hotel-corzo',
      },
      {
        type: 'Aemet',
        value: 'navacerrada-id28093',
      },
    ],
  },
  {
    name: 'Valdesquí',
    webcams: [
      {
        name: 'Aparcamiento',
        providerName: 'Valdesquí',
        providerImage: 'Aparcamiento',
        refreshInterval: 5,
        delayTime: 0,
        imageResourceId: 'valdesqui.parking',
      },
      {
        name: 'Pradera',
        providerName: 'Valdesquí',
        providerImage: 'Valdesquí 1800',
        refreshInterval: 5,
        delayTime: 0,
        imageResourceId: 'valdesqui.pradera',
      },
      {
        name: 'Bola del mundo',
        providerName: 'Valdesquí',
        providerImage: 'Bola del mundo',
        refreshInterval: 5,
        delayTime: 0,
        imageResourceId: 'valdesqui.bola-del-mundo',
      },
      {
        name: 'Estadio',
        providerName: 'Valdesquí',
        providerImage: 'Estadio',
        refreshInterval: 5,
        delayTime: 0,
        imageResourceId: 'valdesqui.estadio',
        unavailableReason: 'La cámara está fuera de servicio.',
      }
    ],
    socialNetwork: {
      twitter: 'ValdesquiCotos',
    },
    infoNieve: 27,
    publicTransport: [
      {
        id: "8_09197",
        type: PublicTransportType.BUS,
        direction: PublicTransportDirection.BOTH,
      }
    ],
    weather: [],
  },
];

const places: Place[] = placeDefinitions.map((place) => ({
  ...place,
  webcams: place.webcams.map((webcam) => ({
    ...webcam,
    url: getImageResourceUrl(webcam.imageResourceId),
  })),
  weather: place.weather.map((weather) => {
    if (weather.imageResourceId) {
      return {...weather, value: getImageResourceUrl(weather.imageResourceId)};
    }
    if ('value' in weather) return weather;
    throw new Error(`Missing image resource ID for weather source: ${weather.type}`);
  }),
}));

const sortedPlaces = [
  places[1],
  places[0],
  places[2],
]

export default sortedPlaces;

export const placesWithInfoNieve = places.filter(place => place.infoNieve !== undefined);
