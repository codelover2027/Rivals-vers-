/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export const PUBLIC_GAME_URL =
  'https://ais-pre-rlpv4ipgtncgzgqs4z4vxp-971070936498.europe-west2.run.app';

export function getDefaultGameWebsiteUrl(): string {
  if (typeof window === 'undefined') return PUBLIC_GAME_URL;
  const { hostname, origin, pathname } = window.location;
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    return PUBLIC_GAME_URL;
  }
  const cleanPath = pathname === '/' ? '' : pathname;
  return `${origin}${cleanPath}`;
}

interface QrCodeGraphicProps {
  url: string;
  size?: number;
  className?: string;
}

export const QrCodeGraphic: React.FC<QrCodeGraphicProps> = ({
  url,
  size = 240,
  className = '',
}) => {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [error, setError] = useState<string>('');

  useEffect(() => {
    let cancelled = false;
    const safeUrl = (url || PUBLIC_GAME_URL).trim() || PUBLIC_GAME_URL;

    QRCode.toDataURL(safeUrl, {
      width: Math.max(240, size * 2),
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#020617',
        light: '#ffffff',
      },
    })
      .then((generated) => {
        if (!cancelled) {
          setDataUrl(generated);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to generate QR code');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [url, size]);

  return (
    <div
      className={`inline-flex flex-col items-center justify-center rounded-2xl bg-white p-3 shadow-xl border-4 border-cyan-400/80 ${className}`}
    >
      {error ? (
        <div
          style={{ width: size, height: size }}
          className="flex items-center justify-center text-xs font-mono text-rose-600 text-center p-4"
        >
          {error}
        </div>
      ) : dataUrl ? (
        <img
          src={dataUrl}
          alt={`QR code to open ${url}`}
          width={size}
          height={size}
          className="block rounded-lg"
          style={{ width: size, height: size, imageRendering: 'pixelated' }}
        />
      ) : (
        <div
          style={{ width: size, height: size }}
          className="flex items-center justify-center text-xs font-mono text-slate-500"
        >
          Generating QR...
        </div>
      )}
    </div>
  );
};
