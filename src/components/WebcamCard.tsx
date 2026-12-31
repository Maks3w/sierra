import WebcamImage from './WebcamImage';
import WebcamAge from './WebcamAge';
import CardTitle from './CardTitle';
import {Webcam} from '@/types/Places';

interface WebcamCardProps {
  webcam: Webcam;
  ageMinutes: number | null;
}

const WebcamCard = ({webcam, ageMinutes}: WebcamCardProps) => {
  return (
    <div className="bg-gray-800 rounded-lg shadow-md overflow-hidden">
      <CardTitle category="camera">{webcam.name}</CardTitle>
      <div className="aspect-w-16 aspect-h-9 relative">
        <WebcamImage
          webcam={webcam}
          className="max-w-full h-auto cursor-pointer"
        />
      </div>
      <WebcamAge ageMinutes={ageMinutes}/>
      <p className="px-4 py-2 text-center text-sm text-gray-400">
        Recarga cada {webcam.refreshInterval} min · retraso estimado: {webcam.delayTime} min
      </p>
    </div>
  );
};

export default WebcamCard;