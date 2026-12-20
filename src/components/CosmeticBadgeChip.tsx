/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { COSMETIC_BADGES, CosmeticBadgeId } from '../game/dailyChallenges';

interface CosmeticBadgeChipProps {
  badgeId: CosmeticBadgeId;
  size?: 'xs' | 'sm' | 'md';
  showRarity?: boolean;
  locked?: boolean;
}

const BadgeGlyphSvg: React.FC<{ badgeId: CosmeticBadgeId; primary: string; secondary: string; sizePx: number }> = ({
  badgeId,
  primary,
  secondary,
  sizePx,
}) => {
  switch (badgeId) {
    case 'deadeye_emblem':
      return (
        <svg width={sizePx} height={sizePx} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" stroke={primary} strokeWidth="2" />
          <circle cx="12" cy="12" r="4" stroke={secondary} strokeWidth="1.75" />
          <circle cx="12" cy="12" r="1.6" fill={primary} />
          <path d="M12 1.5V5.5M12 18.5V22.5M1.5 12H5.5M18.5 12H22.5" stroke={primary} strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case 'iron_architect':
      return (
        <svg width={sizePx} height={sizePx} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3" y="4" width="18" height="16" rx="2" stroke={primary} strokeWidth="1.9" />
          <path d="M3 10H21M3 15H21M9 4V10M15 10V15M9 15V20" stroke={secondary} strokeWidth="1.6" />
          <path d="M12 2L14 5H10L12 2Z" fill={primary} />
        </svg>
      );
    case 'kinetic_phantom':
      return (
        <svg width={sizePx} height={sizePx} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M13.5 2L5 13H11.5L10.5 22L19 11H12.5L13.5 2Z"
            fill={primary}
            stroke={secondary}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'crimson_reaper':
      return (
        <svg width={sizePx} height={sizePx} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M12 3C7.58 3 4 6.58 4 11C4 13.7 5.34 16.08 7.4 17.52V20C7.4 20.55 7.85 21 8.4 21H15.6C16.15 21 16.6 20.55 16.6 20V17.52C18.66 16.08 20 13.7 20 11C20 6.58 16.42 3 12 3Z"
            stroke={primary}
            strokeWidth="1.8"
            fill={secondary}
            fillOpacity="0.28"
          />
          <circle cx="9.2" cy="11.2" r="1.5" fill={primary} />
          <circle cx="14.8" cy="11.2" r="1.5" fill={primary} />
          <path d="M10 17.5V20.5M14 17.5V20.5" stroke={primary} strokeWidth="1.5" />
        </svg>
      );
    case 'arcane_sovereign':
      return (
        <svg width={sizePx} height={sizePx} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <polygon
            points="12,2 20,8 17,19 7,19 4,8"
            stroke={primary}
            strokeWidth="1.8"
            fill={secondary}
            fillOpacity="0.3"
          />
          <circle cx="12" cy="11.5" r="3.2" fill={primary} />
          <path d="M12 4.5V7M12 16V18.5" stroke={primary} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'crown_victor':
      return (
        <svg width={sizePx} height={sizePx} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M3 18L5 7L9.5 11.5L12 5L14.5 11.5L19 7L21 18H3Z"
            fill={primary}
            fillOpacity="0.3"
            stroke={primary}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <rect x="4" y="19.5" width="16" height="2" rx="1" fill={secondary} />
        </svg>
      );
    case 'celestial_paragon':
      return (
        <svg width={sizePx} height={sizePx} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M12 2L14.6 8.6L21.5 9.2L16.2 13.8L17.9 20.6L12 17L6.1 20.6L7.8 13.8L2.5 9.2L9.4 8.6L12 2Z"
            fill={primary}
            fillOpacity="0.35"
            stroke={primary}
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="12" r="2.4" fill={secondary} />
        </svg>
      );
    case 'rookie_spark':
    default:
      return (
        <svg width={sizePx} height={sizePx} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M12 2.5L19.5 5.5V11.5C19.5 16.3 16.3 20.4 12 21.8C7.7 20.4 4.5 16.3 4.5 11.5V5.5L12 2.5Z"
            fill={secondary}
            fillOpacity="0.3"
            stroke={primary}
            strokeWidth="1.8"
          />
          <path d="M9 12L11.2 14.2L15.5 9.5" stroke={primary} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
};

export const CosmeticBadgeChip: React.FC<CosmeticBadgeChipProps> = ({
  badgeId,
  size = 'sm',
  showRarity = false,
  locked = false,
}) => {
  const badge = COSMETIC_BADGES[badgeId];
  if (!badge) return null;

  const sizePx = size === 'xs' ? 12 : size === 'sm' ? 14 : 18;
  const padClass =
    size === 'xs'
      ? 'px-1.5 py-0.5 text-[9px] gap-1'
      : size === 'sm'
      ? 'px-2 py-0.5 text-[10px] gap-1.5'
      : 'px-2.5 py-1 text-xs gap-2';

  return (
    <span
      title={`${badge.name} (${badge.rarity}) — ${badge.description}`}
      className={`inline-flex items-center rounded-lg border font-mono font-black tracking-wide ${padClass} ${
        locked
          ? 'bg-slate-950/90 border-slate-800 text-slate-500 opacity-70'
          : `${badge.bgClass} ${badge.borderClass} ${badge.textClass}`
      }`}
    >
      <BadgeGlyphSvg
        badgeId={badge.id}
        primary={locked ? '#64748b' : badge.primaryColor}
        secondary={locked ? '#334155' : badge.secondaryColor}
        sizePx={sizePx}
      />
      <span>{size === 'md' ? badge.name : badge.shortTag}</span>
      {showRarity && (
        <span className="text-[8px] uppercase px-1 py-0.2 rounded bg-black/40 border border-white/10 opacity-90">
          {badge.rarity}
        </span>
      )}
    </span>
  );
};
