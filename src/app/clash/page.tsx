import type { Metadata } from 'next';
import { ClashFrame } from '@/components/ClashFrame';

export const metadata: Metadata = {
  title: 'Astral Clash',
  description: 'A tactical trading card game built on real astronomy. Battle an AI with stars, black holes and galaxies.',
};

export default function ClashPage() {
  return <ClashFrame />;
}
