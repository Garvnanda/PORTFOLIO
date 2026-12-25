import { BlobShadow } from './BlobShadow';
import { Arrows } from './Arrows';
import { Ground } from './Ground';
import { Helipad } from './Helipad';
import { Lighting } from './Lighting';
import { Rain } from './Rain';
import { Sky } from './Sky';
import { Streets } from './Streets';
import { Studio } from './Studio';
import { useGame } from '../store/useGame';

/** Everything that is not the aircraft: one city, laid out by `city` and lit by `Lighting`. */
export function World() {
  const inside = useGame((s) => s.phase === 'boot');
  return (
    <>
      <Lighting />
      <Studio />
      {/* Not the lights: with fewer of them, every material would be compiled again. */}
      <group visible={!inside}>
      <Sky />
      <Ground />
      <BlobShadow />
      <Helipad />
      <Streets />
      <Arrows />
      <Rain />
      </group>
    </>
  );
}
