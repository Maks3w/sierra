"use client"

import {Carousel as ResponsiveCarousel} from 'react-responsive-carousel';
import 'react-responsive-carousel/lib/styles/carousel.min.css';
import styles from './Carousel.module.css';
import {useRef, useState} from 'react';
import WebcamImage from './WebcamImage';
import WebcamAge from './WebcamAge';
import screenfull from 'screenfull';
import {Webcam} from "@/types/Places";

interface Props {
  webcams: Webcam[];
  ageMinutes?: (number | null)[];
  initialIndex: number;
  onClose: () => void;
}

const Carousel = ({webcams, ageMinutes, initialIndex, onClose}: Props) => {
  const ref = useRef<HTMLDivElement>(null);
  const [fullscreenError, setFullscreenError] = useState(false);

  const requestFullscreen = async () => {
    if (!ref.current || !screenfull.isEnabled) return;

    try {
      await screenfull.request(ref.current);
      setFullscreenError(false);
    } catch {
      setFullscreenError(true);
    }
  };

  return (
    <div ref={ref} className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50">
      <ResponsiveCarousel className={styles.carouselContainer} selectedItem={initialIndex} showThumbs={false}
                          showStatus={false} infiniteLoop useKeyboardArrows>
        {webcams.map((webcam, index) => (
          <div key={`${index}`} className={styles.imageContainer}>
            <WebcamImage webcam={webcam} className={styles.image}/>
            <WebcamAge ageMinutes={ageMinutes?.[index]}/>
          </div>
        ))}
      </ResponsiveCarousel>
      {screenfull.isEnabled && (
        <button
          className="absolute top-2 left-2 text-white"
          onClick={requestFullscreen}
          type="button"
        >
          Pantalla completa
        </button>
      )}
      <button className="absolute top-2 right-2 text-white text-2xl" onClick={onClose}>&times;</button>
      {fullscreenError && (
        <p role="status" className="absolute bottom-2 left-2 right-2 text-center text-sm text-white">
          El navegador no ha permitido activar la pantalla completa.
        </p>
      )}
    </div>
  );
};

export default Carousel;