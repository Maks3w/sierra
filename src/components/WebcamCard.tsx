import WebcamImage from './WebcamImage';
import CardTitle from './CardTitle';
import {Webcam} from '@/types/Places';

interface WebcamCardProps {
  webcam: Webcam;
}

const WebcamCard = ({webcam}: WebcamCardProps) => {
  return (
    <div className="bg-gray-800 rounded-lg shadow-md overflow-hidden">
      <CardTitle category="camera">{webcam.name}</CardTitle>
      <div className="aspect-w-16 aspect-h-9 relative">
        <WebcamImage
          webcam={webcam}
          className="max-w-full h-auto cursor-pointer"
        />
        <p className="px-4 py-2 text-center text-sm text-gray-400">
          Recarga cada {webcam.refreshInterval} min · retraso estimado: {webcam.delayTime} min
        </p>
      </div>
    </div>
  );
};

export default WebcamCard;