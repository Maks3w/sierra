import Image from 'next/image';
import CardTitle from '@/components/CardTitle';
import RoadLocationMapLink from '@/components/dgt/RoadLocationMapLink';
import type {SituationRecord} from '@/lib/dgt/etrafficApi';

const DGT_SUBTYPE_ICON_BASE = 'https://etraffic.dgt.es/estaticosEtraffic/Iconografia/iconografiaSubtipoVialidad';
// Source: Etraffic's ICONOGRAFIA_SUBTIPO_VIALIDAD registry in https://etraffic.dgt.es/etrafficWEB/.
const DGT_SUBTYPE_ICON_NAMES = new Map<string, string>([
  ['Abierto', 'abierto'],
  ['Circulacion Lenta', 'circulacionLenta'],
  ['Desvío obligatorio', 'giroDerecha'],
  ['Embolsamiento', 'giroDerecha'],
  ['Advertencia', 'advertenciaVialidad'],
  ['Excepto Autorizados', 'exceptoAutorizados'],
  ['Estrechamiento', 'estrechamiento'],
  ['Firme irregular', 'firmeIrregular'],
  ['Itinerario alternativo', 'itinerarioAlternativo'],
  ['Obligatorio cadenas o neumáticos invierno', 'cadenaObligatoria'],
  ['Parking', 'parking'],
  ['Pavimento deslizante', 'pavimentoDeslizante'],
  ['Prohibido adelantar', 'prohibidoAdelantar'],
  ['Restringido paso con altura superior a X', 'restriccionAltura'],
  ['Restringido paso con ancho superior a X', 'restriccionAncho'],
  ['Restringido paso con largo superior a X', 'restriccionLargo'],
  ['Restringido paso con masa por eje superior a X', 'restriccionMasaporEje'],
  ['Velocidad máxima limitada a X km/h', 'velocidadMaxima'],
  ['Restringido paso con masa superior a X T', 'restriccionMasa'],
  ['Visibilidad reducida', 'visibilidadReducida'],
  ['Carril único doble sentido', 'semaforo'],
  ['Ceda el paso', 'ceda'],
  ['Animales en la vía', 'animales'],
  ['Ciclistas en la vía', 'bicicleta'],
  ['Peatones en la vía', 'peatonVia'],
  ['Cortes en calzada', 'cerrado'],
  ['Corte móvil', 'cerrado'],
  ['Corte izquierdo', 'corteIzquierdo'],
  ['Corte derecho', 'corteDerecho'],
  ['Corte central', 'corteCentral'],
  ['Corte central izquierdo', 'corteCentralIzquierdo'],
  ['Corte central derecho', 'corteCentralDerecho'],
  ['Carril Bus-Vao cerrado', 'carrilBusVaoCerrado'],
  ['Carril reversible cerrado', 'carrilReversibleCerrado'],
  ['Carril adicional circulacion lenta', 'carrilAdicionalCirculacionLenta'],
  ['Carril adicional circulacion rapida', 'carrilAdicionalCirculacionRapida'],
  ['Carril adicional circustancial', 'carrilAdicionalCircustancial'],
  ['Carril Bus', 'carrilBus'],
  ['Carril sentido contrario al habitual', 'carrilSentidoContrarioAlHabitual'],
  ['Carril trenzado', 'carrilTrenzado'],
  ['Velocidad controlada por radar', 'controlTemporalVelocidad'],
  ['Carril cortado', 'carrilCortado'],
]);

const getDirectionLabel = (direction: string): string => {
  switch (direction) {
    case 'both':
      return 'Ambos sentidos';
    case 'positive':
      return 'Sentido creciente';
    case 'negative':
      return 'Sentido decreciente';
    default:
      return direction;
  }
};

const getPkRange = (pkIni?: number | null, pkFin?: number | null): string | null => {
  if (pkIni === null || pkIni === undefined) {
    return pkFin === null || pkFin === undefined ? null : String(pkFin);
  }
  if (pkFin === null || pkFin === undefined || pkFin === pkIni) {
    return String(pkIni);
  }

  return `${pkIni}–${pkFin}`;
};

const getPositions = (value: unknown): Array<[number, number]> => {
  if (!Array.isArray(value)) return [];
  if (
    typeof value[0] === 'number'
    && Number.isFinite(value[0])
    && typeof value[1] === 'number'
    && Number.isFinite(value[1])
  ) {
    return [[value[0], value[1]]];
  }

  return value.flatMap(getPositions);
};

const getIncidentCoordinates = (geometry: string) => {
  const parsed: unknown = JSON.parse(geometry);
  if (typeof parsed !== 'object' || parsed === null || !('coordinates' in parsed)) {
    return null;
  }

  const positions = getPositions(parsed.coordinates);
  const position = positions[Math.floor(positions.length / 2)];
  if (!position) return null;

  const [longitude, latitude] = position;
  return {latitude, longitude};
};

interface DgtIncidentCardProps {
  incident: SituationRecord;
}

export default function DgtIncidentCard({incident}: DgtIncidentCardProps) {
  const iconName = incident.subtipoVialidad
    ? DGT_SUBTYPE_ICON_NAMES.get(incident.subtipoVialidad)
    : undefined;
  const icon = iconName
    ? (
      <Image
        src={`${DGT_SUBTYPE_ICON_BASE}/${iconName}.png?inline`}
        alt=""
        width={32}
        height={32}
        unoptimized
      />
    )
    : undefined;
  const pkRange = getPkRange(incident.pkIni, incident.pkFin);
  const coordinates = getIncidentCoordinates(incident.geometria);

  return (
    <article className="bg-gray-800 rounded-lg shadow-md overflow-hidden">
      <CardTitle category="incident" icon={icon}>
        <RoadLocationMapLink
          road={incident.carretera}
          kilometerPoint={pkRange}
          latitude={coordinates?.latitude}
          longitude={coordinates?.longitude}
        >
          {incident.causa || 'Incidencia DGT'} - {incident.carretera || 'Carretera no especificada'}
          {pkRange !== null && ` PK ${pkRange}`}
        </RoadLocationMapLink>
      </CardTitle>
      <div className="p-4 text-white">
        {incident.subcausa && <p>{incident.subcausa}</p>}
        {incident.subtipoVialidad && incident.subtipoVialidad !== incident.subcausa && (
          <p>{incident.subtipoVialidad}</p>
        )}
        {incident.sentido && <p>Sentido: {getDirectionLabel(incident.sentido)}</p>}
        {incident.fuente && <p>Fuente: {incident.fuente}</p>}
      </div>
    </article>
  );
}
