'use client';

import { useEffect } from 'react';
import { getAssetImageUrl, getRoleImageUrl } from '@/shared/roles.registry';

interface ImagePreloaderProps {
  selectedDeck: string[];
}

/**
 * Silently warms the browser cache for purdah.png and all active match cards
 * while players are in Lobby / Rules so CurtainReveal, Night, Day, and Endgame feel instant.
 */
export function ImagePreloader({ selectedDeck }: ImagePreloaderProps) {
  useEffect(() => {
    const urls = new Set<string>([
      getAssetImageUrl('purdah', 560),
      getAssetImageUrl('purdah', 480),
    ]);

    for (const roleId of selectedDeck) {
      urls.add(getRoleImageUrl(roleId, 240));
      urls.add(getRoleImageUrl(roleId, 480));
      urls.add(getRoleImageUrl(roleId, 720));
    }

    const images: HTMLImageElement[] = [];
    for (const url of urls) {
      const img = new window.Image();
      img.decoding = 'async';
      img.src = url;
      images.push(img);
    }

    return () => {
      images.length = 0;
    };
  }, [selectedDeck]);

  return null;
}
