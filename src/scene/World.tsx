import { PAD } from '../sim/pad';
import { BlobShadow } from './BlobShadow';
import { Ground } from './Ground';
import { Helipad } from './Helipad';
import { Lighting } from './Lighting';
import { Sky } from './Sky';
import { Terrain } from './Terrain';

/**
 * Everything that is not the aircraft. All four pads are this same world, lit by
 * `Lighting` and laid out by `terrainParts` according to which one is active.
 */
export function World() {
  return (
    <>
      <Lighting />
      <Sky />
      <Ground />
      <BlobShadow />
      <group position={[PAD.x, 0, PAD.z]}>
        <Helipad />
        <Terrain />
      </group>
    </>
  );
}
