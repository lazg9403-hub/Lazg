import { useId, useMemo } from 'react';
import type { CrestConfig } from '../types/game';
import { buildCrestSvg } from '../utils/crestSvg';

interface TeamCrestProps {
  crest: CrestConfig;
  size?: number;
  className?: string;
}

export function TeamCrest({ crest, size = 40, className = '' }: TeamCrestProps) {
  const uid = useId();
  const sanitizedSvg = useMemo(() => buildCrestSvg(crest, uid), [crest, uid]);

  return (
    <div
      className={`shrink-0 flex items-center justify-center [&>svg]:w-full [&>svg]:h-full ${className}`}
      style={{ width: size, height: size }}
      dangerouslySetInnerHTML={{ __html: sanitizedSvg }}
    />
  );
}
