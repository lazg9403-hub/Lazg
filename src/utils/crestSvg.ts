import DOMPurify from 'dompurify';
import type { CrestConfig, CrestLayerConfig, ShieldShape, TeamConfig } from '../types/game';

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getShieldPath(shape: ShieldShape): string {
  switch (shape) {
    case 'classic':
      return 'M60 12 L100 24 L100 62 C100 84 82 100 60 110 C38 100 20 84 20 62 L20 24 Z';
    case 'crest':
      return 'M60 10 L96 18 L104 42 C104 74 84 96 60 110 C36 96 16 74 16 42 L24 18 Z';
    case 'hexagon':
      return 'M60 10 L102 34 L102 82 L60 108 L18 82 L18 34 Z';
    case 'circle':
      return 'M60 12 A48 48 0 1 1 59.99 12 Z';
  }
}

export function buildCrestSvg(crest: CrestConfig, uniqueId = 'main'): string {
  const shieldPath = getShieldPath(crest.shape);
  const clipId = `clip-${crest.shape}-${uniqueId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const safeTitle = escapeXml(crest.titleText.trim() || 'نادي');
  const safeSubtitle = escapeXml(crest.subtitleText.trim());

  const renderLayer = (layer: CrestLayerConfig): string => {
    if (!layer.visible) return '';
    const c = escapeXml(layer.color);

    switch (layer.id) {
      case 'shield':
        return `<g id="layer-shield" data-layer="shield">
          <path d="${shieldPath}" fill="${c}" />
        </g>`;

      case 'stripes':
        return `<g id="layer-stripes" data-layer="stripes" clip-path="url(#${clipId})">
          <rect x="26" y="8" width="13" height="106" fill="${c}" opacity="0.28" />
          <rect x="53.5" y="8" width="13" height="106" fill="${c}" opacity="0.28" />
          <rect x="81" y="8" width="13" height="106" fill="${c}" opacity="0.28" />
        </g>`;

      case 'border':
        return `<g id="layer-border" data-layer="border">
          <path d="${shieldPath}" fill="none" stroke="${c}" stroke-width="5" stroke-linejoin="round" />
        </g>`;

      case 'star':
        return `<g id="layer-star" data-layer="star">
          <polygon points="60,21 63.2,29.5 72.2,29.8 65.1,35.4 67.6,44 60,39 52.4,44 54.9,35.4 47.8,29.8 56.8,29.5" fill="${c}" />
        </g>`;

      case 'ball':
        return `<g id="layer-ball" data-layer="ball">
          <circle cx="60" cy="60" r="14" fill="#F8FAFC" stroke="${c}" stroke-width="2.5" />
          <polygon points="60,51 66,55.5 64,62.5 56,62.5 54,55.5" fill="${c}" />
          <line x1="60" y1="51" x2="60" y2="46" stroke="${c}" stroke-width="1.8" />
          <line x1="66" y1="55.5" x2="72" y2="53.5" stroke="${c}" stroke-width="1.8" />
          <line x1="54" y1="55.5" x2="48" y2="53.5" stroke="${c}" stroke-width="1.8" />
          <line x1="64" y1="62.5" x2="68" y2="69" stroke="${c}" stroke-width="1.8" />
          <line x1="56" y1="62.5" x2="52" y2="69" stroke="${c}" stroke-width="1.8" />
        </g>`;

      case 'ribbon':
        return `<g id="layer-ribbon" data-layer="ribbon">
          <path d="M16 79 L104 79 L98 96 L22 96 Z" fill="${c}" stroke="#0F172A" stroke-width="1.5" stroke-linejoin="round" />
        </g>`;

      case 'text':
        return `<g id="layer-text" data-layer="text">
          <text x="60" y="91.5" text-anchor="middle" fill="${c}" font-family="Cairo, sans-serif" font-weight="800" font-size="11.5">${safeTitle}</text>
          ${
            safeSubtitle
              ? `<text x="60" y="106" text-anchor="middle" fill="${c}" opacity="0.92" font-family="IBM Plex Mono, monospace" font-weight="700" font-size="8.2">${safeSubtitle}</text>`
              : ''
          }
        </g>`;
    }
  };

  const layerMarkup = crest.layers.map(renderLayer).join('\n');

  const rawSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" role="img" aria-label="${safeTitle}">
    <defs>
      <clipPath id="${clipId}">
        <path d="${shieldPath}" />
      </clipPath>
    </defs>
    ${layerMarkup}
  </svg>`;

  return DOMPurify.sanitize(rawSvg, { USE_PROFILES: { svg: true } });
}

export function exportCrestSvg(crest: CrestConfig, filename = 'team-crest.svg') {
  const sanitized = buildCrestSvg(crest);
  const blob = new Blob([sanitized], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

export const KIT_SWATCHES = [
  { label: 'أزرق ملكي', primary: '#2563EB', secondary: '#93C5FD', number: '#FFFFFF' },
  { label: 'أحمر قرمزي', primary: '#DC2626', secondary: '#FCA5A5', number: '#FFFFFF' },
  { label: 'أخضر زمردي', primary: '#059669', secondary: '#6EE7B7', number: '#FFFFFF' },
  { label: 'ذهبي عنبري', primary: '#D97706', secondary: '#FDE68A', number: '#0F172A' },
  { label: 'أرجواني داكن', primary: '#7C3AED', secondary: '#C4B5FD', number: '#FFFFFF' },
  { label: 'أبيض لؤلؤي', primary: '#E2E8F0', secondary: '#64748B', number: '#0F172A' },
  { label: 'سماوي داكن', primary: '#0284C7', secondary: '#7DD3FC', number: '#FFFFFF' },
  { label: 'كحلي ليلي', primary: '#1E293B', secondary: '#38BDF8', number: '#FFFFFF' },
];

export function createDefaultHomeTeam(): TeamConfig {
  return {
    id: 'home',
    name: 'الصقور',
    shortName: 'صقر',
    primaryColor: '#2563EB',
    secondaryColor: '#93C5FD',
    numberColor: '#FFFFFF',
    roster: ['طارق', 'يوسف', 'سالم'],
    crest: {
      shape: 'classic',
      titleText: 'الصقور',
      subtitleText: '2026',
      layers: [
        { id: 'shield', label: 'الدرع الأساسي', visible: true, color: '#1D4ED8' },
        { id: 'stripes', label: 'الخطوط الرأسية', visible: true, color: '#93C5FD' },
        { id: 'star', label: 'نجمة البطولة', visible: true, color: '#FBBF24' },
        { id: 'ball', label: 'كرة القدم', visible: true, color: '#1E293B' },
        { id: 'border', label: 'الإطار الخارجي', visible: true, color: '#E2E8F0' },
        { id: 'ribbon', label: 'شريط الاسم', visible: true, color: '#0F172A' },
        { id: 'text', label: 'النصوص', visible: true, color: '#FFFFFF' },
      ],
    },
  };
}

export function createDefaultAwayTeam(): TeamConfig {
  return {
    id: 'away',
    name: 'النسور',
    shortName: 'نسر',
    primaryColor: '#DC2626',
    secondaryColor: '#FCA5A5',
    numberColor: '#FFFFFF',
    roster: ['كريم', 'مازن', 'فيصل'],
    crest: {
      shape: 'crest',
      titleText: 'النسور',
      subtitleText: '2026',
      layers: [
        { id: 'shield', label: 'الدرع الأساسي', visible: true, color: '#B91C1C' },
        { id: 'stripes', label: 'الخطوط الرأسية', visible: true, color: '#FCA5A5' },
        { id: 'star', label: 'نجمة البطولة', visible: true, color: '#FCD34D' },
        { id: 'ball', label: 'كرة القدم', visible: true, color: '#1E293B' },
        { id: 'border', label: 'الإطار الخارجي', visible: true, color: '#F8FAFC' },
        { id: 'ribbon', label: 'شريط الاسم', visible: true, color: '#111827' },
        { id: 'text', label: 'النصوص', visible: true, color: '#FFFFFF' },
      ],
    },
  };
}

export const CREST_PRESETS: Array<{ name: string; crest: CrestConfig }> = [
  {
    name: 'الدرع الملكي',
    crest: createDefaultHomeTeam().crest,
  },
  {
    name: 'النسر القرمزي',
    crest: createDefaultAwayTeam().crest,
  },
  {
    name: 'السداسي الذهبي',
    crest: {
      shape: 'hexagon',
      titleText: 'الأبطال',
      subtitleText: 'EST 24',
      layers: [
        { id: 'shield', label: 'الدرع الأساسي', visible: true, color: '#0F172A' },
        { id: 'stripes', label: 'الخطوط الرأسية', visible: true, color: '#F59E0B' },
        { id: 'star', label: 'نجمة البطولة', visible: true, color: '#FBBF24' },
        { id: 'ball', label: 'كرة القدم', visible: true, color: '#B45309' },
        { id: 'border', label: 'الإطار الخارجي', visible: true, color: '#F59E0B' },
        { id: 'ribbon', label: 'شريط الاسم', visible: true, color: '#B45309' },
        { id: 'text', label: 'النصوص', visible: true, color: '#FFFFFF' },
      ],
    },
  },
  {
    name: 'الزمرد الكلاسيكي',
    crest: {
      shape: 'circle',
      titleText: 'الأخضر',
      subtitleText: '1998',
      layers: [
        { id: 'shield', label: 'الدرع الأساسي', visible: true, color: '#065F46' },
        { id: 'stripes', label: 'الخطوط الرأسية', visible: true, color: '#34D399' },
        { id: 'star', label: 'نجمة البطولة', visible: true, color: '#FDE047' },
        { id: 'ball', label: 'كرة القدم', visible: true, color: '#064E3B' },
        { id: 'border', label: 'الإطار الخارجي', visible: true, color: '#ECFDF5' },
        { id: 'ribbon', label: 'شريط الاسم', visible: true, color: '#022C22' },
        { id: 'text', label: 'النصوص', visible: true, color: '#FFFFFF' },
      ],
    },
  },
];
