import type {NextConfig} from "next";

const tesseractRuntimeFiles = [
  'node_modules/tesseract.js-core/*.wasm',
  'node_modules/@tesseract.js-data/eng/4.0.0_best_int/*.gz',
];

const nextConfig: NextConfig = {
  allowedDevOrigins: process.env.ALLOWED_DEV_ORIGINS
    ?.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean) ?? [],
  serverExternalPackages: ['@tesseract.js-data/eng', 'tesseract.js'],
  outputFileTracingIncludes: {
    '/[placeName]': tesseractRuntimeFiles,
    '/carousel': tesseractRuntimeFiles,
    '/roads': tesseractRuntimeFiles,
    '/roads/carousel': tesseractRuntimeFiles,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'etraffic.dgt.es',
        port: '',
        pathname: '/camarasEtraffic/**',
      },
      {
        protocol: 'https',
        hostname: 'etraffic.dgt.es',
        port: '',
        pathname: '/estaticosEtraffic/Iconografia/**',
      },
      {
        protocol: 'https',
        hostname: 'meteocercedilla.com',
        port: '',
        pathname: '/webcams/**',
      },
      {
        protocol: 'https',
        hostname: 'meteosierra.com',
        port: '',
        pathname: '/weewx/puerto/**',
      },
      {
        protocol: 'https',
        hostname: 'puertonavacerrada.com',
        port: '',
        pathname: '/webcam/**',
      },
      {
        protocol: 'https',
        hostname: 'valdesqui.es',
        port: '',
        pathname: '/~cam/**',
      },
      {
        protocol: 'https',
        hostname: 'www.ventamarcelino.com',
        port: '',
        pathname: '/meteo/**',
      },
    ],
  },
  async redirects() {
    return [
      {
        source: '/',
        destination: '/Navacerrada',
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
