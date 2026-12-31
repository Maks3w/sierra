import Image from 'next/image';
import styles from './DgtPmv.module.css';
import {PANEL_BACKGROUND, PMVData} from '@/lib/dgt/etrafficApi';

interface DgtPmvProps {
  panel?: PMVData;
  urlBase: string;
}

export default function DgtPmv({panel, urlBase}: DgtPmvProps) {
  if (!panel || panel.alternancias.length === 0) {
    return <p className="p-4">Este panel no tiene un mensaje activo.</p>;
  }

  return (
    <div className={styles.panel}>
      {panel.alternancias.map((alternation) => {
        const leftPictogram = alternation.graficos.find((graphic) => graphic.subpanel === 1)?.pictograma;
        const rightPictogram = alternation.graficos.find((graphic) => graphic.subpanel === 3)?.pictograma;
        const message = alternation.textos
          .find((text) => text.subpanel === 2)
          ?.texto.replaceAll('XXXXXXXXXXXX', '');

        return (
          <div
            className={styles.fondo_cms}
            id={`panel_${panel.idPMV}_${alternation.alternancia}`}
            key={alternation.alternancia}
            style={{backgroundImage: `url(${PANEL_BACKGROUND})`}}
          >
            <div className={styles.pictogram}>
              {leftPictogram && leftPictogram !== '0' && !leftPictogram.includes('--') && (
                <Image
                  src={`${urlBase}/${leftPictogram}.png`}
                  width={42}
                  height={42}
                  alt="Señal izquierda"
                />
              )}
            </div>
            <p className={styles.cmsText}>{message}</p>
            <div className={styles.pictogram}>
              {rightPictogram && rightPictogram !== '0' && !rightPictogram.includes('--') && (
                <Image
                  src={`${urlBase}/${rightPictogram}.png`}
                  width={42}
                  height={42}
                  alt="Señal derecha"
                />
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
