import { BlobShadow } from './BlobShadow';
import { Gates } from './Gates';
import { Ground } from './Ground';
import { Helipad } from './Helipad';
import { Lighting } from './Lighting';
import { NameSign } from './NameSign';
import { Rain } from './Rain';
import { Sky } from './Sky';
import { Streets } from './Streets';

/** Everything that is not the aircraft: one city, laid out by `city` and lit by `Lighting`. */
export function World() {
  return (
    <>
      <Lighting />
      <Sky />
      <Ground />
      <BlobShadow />
      <Helipad />
      <Streets />
      <NameSign />
      <Gates />
      <Rain />
    </>
  );
}
