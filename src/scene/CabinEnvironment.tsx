import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { PMREMGenerator } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/**
 * Gives the EC135's metals something to reflect.
 *
 * Every material on the model carries a real `metalnessMap` from the original
 * PBR authoring, so large parts of the instrument panel are genuinely metallic.
 * A metal surface has no diffuse response at all — it is *only* a reflection —
 * so under lights alone and no environment it renders very close to black, no
 * matter how many lamps are added. That is why the panel read as an unlit slab.
 *
 * `RoomEnvironment` ships inside three, so this costs no new dependency and
 * nothing against the 40MB download budget: the cube map is generated on the
 * GPU at boot from a handful of boxes. Not art direction — a stand-in so the
 * cockpit is legible until the Phase 3 lighting pass and the lightmap bake
 * replace it with something chosen.
 *
 * Runs once at mount. Nothing here touches the frame loop.
 */
export function CabinEnvironment() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);

  useEffect(() => {
    const room = new RoomEnvironment();
    const pmrem = new PMREMGenerator(gl);
    // 0.04 blurs the room's hard box edges into something that reads as light
    // rather than as furniture reflected in the glareshield.
    const target = pmrem.fromScene(room, 0.04);
    scene.environment = target.texture;

    return () => {
      scene.environment = null;
      target.dispose();
      pmrem.dispose();
      room.dispose();
    };
  }, [gl, scene]);

  return null;
}
