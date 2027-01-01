export interface Webcam {
    name: string;
    providerName: string;
    providerImage: string;
    url: string;
    imageResourceId?: string;
    unavailableReason?: string;
}

export type CameraRefreshAttemptResult =
  | 'pending'
  | 'checked'
  | 'newer'
  | 'unchanged'
  | 'older'
  | 'unverified'
  | 'out-of-service'
  | 'error';

export interface CameraRefreshAttempt {
  scheduledAt: number;
  startedAt: number;
  completedAt: number | null;
  result: CameraRefreshAttemptResult;
  error?: string;
}

export type WebcamDefinition = Omit<Webcam, 'url' | 'imageResourceId'> & {imageResourceId: string};

export interface SocialNetwork {
    twitter?: string;
}

export enum PublicTransportType {
    BUS = "bus",
    TRAIN = "train",
}

export enum PublicTransportDirection {
    BOTH = "both",
    UP = "up",
    DOWN = "down",
}

export interface PublicTransport {
    type: PublicTransportType;
    id: string;
    direction: string;
}

export interface ImageWeather {
  type: string;
  value: string;
  imageResourceId: string;
}

export interface WidgetWeather {
  type: string;
  value: string;
  imageResourceId?: never;
}

export type Weather = ImageWeather | WidgetWeather;
export type WeatherDefinition = Omit<ImageWeather, 'value'> | WidgetWeather;

export interface Place {
    name: string;
    webcams: Webcam[];
    infoNieve?: number;
    socialNetwork: SocialNetwork;
    publicTransport: PublicTransport[];
    weather: Weather[];
}

export type PlaceDefinition = Omit<Place, 'webcams' | 'weather'> & {
    webcams: WebcamDefinition[];
    weather: WeatherDefinition[];
};
