import Image from 'next/image';
import CardTitle from '@/components/CardTitle';
import type {SituationRecord} from '@/lib/dgt/etrafficApi';

const DGT_SUBTYPE_ICON_BASE = 'https://etraffic.dgt.es/estaticosEtraffic/Iconografia/iconografiaSubtipoVialidad';
const VERIFIED_DGT_SUBTYPES = new Set([
  'Abierto',
  'Carril cortado',
  'Estrechamiento',
  'Firme irregular',
  'Itinerario alternativo',
  'Pavimento deslizante',
  'Prohibido adelantar',
  'Visibilidad reducida',
]);

const toCamelCase = (label: string): string => {
  const [first, ...rest] = label
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .match(/[A-Za-z0-9]+/g) ?? [];

  if (!first) return '';

  return first.toLowerCase() + rest
    .map((word) => word[0].toUpperCase() + word.slice(1).toLowerCase())
    .join('');
};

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

interface DgtIncidentCardProps {
  incident: SituationRecord;
}

export default function DgtIncidentCard({incident}: DgtIncidentCardProps) {
  const iconName = incident.subtipoVialidad
    && VERIFIED_DGT_SUBTYPES.has(incident.subtipoVialidad)
    ? toCamelCase(incident.subtipoVialidad)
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

  return (
    <article className="bg-gray-800 rounded-lg shadow-md overflow-hidden">
      <CardTitle category="incident" icon={icon}>
        {incident.causa || 'Incidencia DGT'} - {incident.carretera || 'Carretera no especificada'}
        {pkRange !== null && ` PK ${pkRange}`}
      </CardTitle>
      <div className="p-4 text-white">
        {incident.subcausa && <p>{incident.subcausa}</p>}
        {incident.subtipoVialidad && incident.subtipoVialidad !== incident.subcausa && (
          <p>{incident.subtipoVialidad}</p>
        )}
        {incident.sentido && <p>Sentido: {getDirectionLabel(incident.sentido)}</p>}
      </div>
    </article>
  );
}
