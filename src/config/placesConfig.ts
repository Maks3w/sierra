import {Place, PublicTransportDirection, PublicTransportType} from "@/types/Places";

const places: Place[] = [
  {
    name: 'Cotos',
    webcams: [
      {
        name: 'Puerto de Cotos',
        providerName: 'DGT',
        providerImage: 'SG-615 PK 6.7 D',
        refreshInterval: 5,
        delayTime: 10,
        url: 'https://etraffic.dgt.es/camarasEtraffic/161042.jpg',
      },
      {
        name: 'Parada de autobús',
        providerName: 'Venta Marcelino',
        providerImage: 'Venta Marcelino Oeste',
        refreshInterval: 5,
        delayTime: 0,
        url: 'https://meteocercedilla.com/webcams/webcamoeste.jpg',
      },
      {
        name: 'Helipuerto',
        providerName: 'Venta Marcelino',
        providerImage: 'Venta Marcelino Sur',
        refreshInterval: 5,
        delayTime: 0,
        url: 'https://meteocercedilla.com/webcams/webcamsur.jpg',
      },
      {
        name: 'Refugio',
        providerName: 'Venta Marcelino',
        providerImage: 'Venta Marcelino Norte',
        refreshInterval: 5,
        delayTime: 0,
        url: 'https://meteocercedilla.com/webcams/webcamnorte.jpg',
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
        value: 'https://meteocercedilla.com/estacion/heatchillcomp.png',
        needsProxy: true,
        headers: {
          'Referer': 'https://meteocercedilla.com/',
        },
      },
      {
        type: 'Velocidad del viento',
        value: 'https://meteocercedilla.com/estacion/wspeeddaycomp.png',
        needsProxy: true,
        headers: {
          'Referer': 'https://meteocercedilla.com/',
        },
      },
      {
        type: 'Precipitaciones',
        value: 'https://meteocercedilla.com/estacion/rainday.png',
        needsProxy: true,
        headers: {
          'Referer': 'https://meteocercedilla.com/',
        },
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
        url: 'https://etraffic.dgt.es/camarasEtraffic/163996.jpg',
      },
      {
        name: 'Pista El Telégrafo',
        providerName: 'SkiNavacerrada',
        providerImage: 'El Telégrafo',
        refreshInterval: 5,
        delayTime: 10,
        url: 'https://puertonavacerrada.com/webcam/WEBcamTeleg.jpg',
        needsProxy: true,
      },
      {
        name: 'Estacion de Tren',
        providerName: 'Meteosierra',
        providerImage: 'Puerto de Navacerrada',
        refreshInterval: 5,
        delayTime: 0,
        url: 'https://meteosierra.com/cams/puerto-de-navacerrada/webcam.jpg',
        needsProxy: true,
        headers: {
          'Referer': 'https://meteosierra.com/webcams/puerto-de-navacerrada/',
        },
      },
      {
        name: 'Pica de nieve',
        providerName: 'Meteosierra',
        providerImage: 'Webcam Telégrafo',
        refreshInterval: 5,
        delayTime: 0,
        url: 'https://meteosierra.com/cams/telegrafo/webcam.jpg',
        needsProxy: true,
        headers: {
          'Referer': 'https://meteosierra.com/webcams/telegrafo/',
        },
      },
      {
        name: 'Fuente de los Geólogos',
        providerName: 'DGT',
        providerImage: 'M-601 PK 18.5 D',
        refreshInterval: 5,
        delayTime: 10,
        url: 'https://etraffic.dgt.es/camarasEtraffic/161041.jpg',
      },
      {
        name: 'El Ventorillo',
        providerName: 'DGT',
        providerImage: 'M-601 PK 15.6 D',
        refreshInterval: 5,
        delayTime: 10,
        url: 'https://etraffic.dgt.es/camarasEtraffic/161040.jpg',
      },
      {
        name: 'La Fonda Real',
        providerName: 'DGT',
        providerImage: 'M-601 PK 12.7 C',
        refreshInterval: 5,
        delayTime: 10,
        url: 'https://etraffic.dgt.es/camarasEtraffic/168411.jpg',
      },
      {
        name: 'Cruce M-601, M-607, M-614',
        providerName: 'DGT',
        providerImage: 'M-601 PK 12.5 C',
        refreshInterval: 5,
        delayTime: 10,
        url: 'https://etraffic.dgt.es/camarasEtraffic/163994.jpg',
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
        value: 'https://meteosierra.com/weewx/puerto/banner.png',
        needsProxy: true,
        headers: {
          'Referer': 'https://meteosierra.com/',
        },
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
        url: 'https://valdesqui.es/~cam/parkingnew.jpg',
      },
      {
        name: 'Pradera',
        providerName: 'Valdesquí',
        providerImage: 'Valdesquí 1800',
        refreshInterval: 5,
        delayTime: 0,
        url: 'https://valdesqui.es/~cam/cota1800new.jpg',
      },
      {
        name: 'Bola del mundo',
        providerName: 'Valdesquí',
        providerImage: 'Bola del mundo',
        refreshInterval: 5,
        delayTime: 0,
        url: 'https://valdesqui.es/~cam/bolanew.jpg',
      },
      {
        name: 'Estadio',
        providerName: 'Valdesquí',
        providerImage: 'Estadio',
        refreshInterval: 5,
        delayTime: 0,
        url: 'https://valdesqui.es/~cam/estadiumnew.jpg',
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

const sortedPlaces = [
  places[1],
  places[0],
  places[2],
]

export default sortedPlaces;

export const placesWithInfoNieve = places.filter(place => place.infoNieve !== undefined);
export const webcamsWithProxy = places.flatMap(place => place.webcams.filter(webcam => webcam.needsProxy));
export const weatherWithProxy = places.flatMap(place => place.weather.filter(weather => weather.needsProxy));
