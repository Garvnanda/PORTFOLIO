import { Suspense } from 'react';
import { useTexture } from '@react-three/drei';
import { SRGBColorSpace } from 'three';
import { CHAPTERS } from '../content/chapters';
import { useGame } from '../store/useGame';

/**
 * A chapter's `window` image: seen through the windscreen once the skids are down,
 * rather than on the display. Rides in the rig, so it hangs ahead of the aircraft
 * whichever way it landed.
 */
const POSITION: [number, number, number] = [0.6, 1.9, -13]; // m from the pilot's eye
const HEIGHT = 5; // m

function Picture({ src }: { src: string }) {
  const map = useTexture(src, (t) => {
    t.colorSpace = SRGBColorSpace;
  });
  const image = map.image as { width: number; height: number };
  return (
    <mesh position={POSITION}>
      <planeGeometry args={[(HEIGHT * image.width) / image.height, HEIGHT]} />
      <meshBasicMaterial map={map} toneMapped={false} fog={false} />
    </mesh>
  );
}

export function WindowImage() {
  const pad = useGame((s) => s.pad);
  const landed = useGame((s) => s.phase === 'landed' || s.phase === 'chapter');
  const block = CHAPTERS[pad].blocks.find((b) => b.kind === 'window');
  if (!landed || !block?.src) return null;
  return (
    <Suspense fallback={null}>
      <Picture src={block.src} />
    </Suspense>
  );
}
