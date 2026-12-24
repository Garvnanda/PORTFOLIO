import { useEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import gsap from 'gsap';
import { Quaternion, Vector3, type Mesh, type PerspectiveCamera } from 'three';
import type { Phase } from '../sim/context';
import { useGame } from '../store/useGame';
import { reducedMotion } from '../device';
import { MAIN_SCREEN } from './cabin';

/**
 * Eases the camera from the seat to a straight-on reading view of the flight
 * display, and back again.
 *
 * The tween owns the camera for its duration — CameraRig stands down while
 * `cameraOwnership.tweening` is set, because two writers on one transform is how
 * a camera ends up fighting itself. Note that ownership outlasts the `chapter`
 * phase: the journey *back* to the seat happens after the phase has already
 * flipped to `landed`.
 */
export const cameraOwnership = { tweening: false };

const DURATION = 1.1; // s
/**
 * How much of the frame the display fills in the reading view. Solved for rather
 * than fixed: one distance that reads well on a laptop leaves a phone held upright
 * looking at a display wider than its screen. `ui/Chapter.tsx` sizes the page by these
 * same two numbers, which is why it lands exactly on the screen.
 */
export const FILL_HEIGHT = 0.8;
export const FILL_WIDTH = 0.94;

function readDistance(camera: PerspectiveCamera): number {
  const half = Math.tan((camera.fov * Math.PI) / 360);
  return Math.max(MAIN_SCREEN.h / (2 * half * FILL_HEIGHT), MAIN_SCREEN.w / (2 * half * camera.aspect * FILL_WIDTH));
}

// Allocated once at mount, reused by every tween. These are only touched when a
// chapter opens or closes, but there is no reason to make garbage either.
const _seatPos = new Vector3();
const _seatQuat = new Quaternion();
const _fromPos = new Vector3();
const _fromQuat = new Quaternion();
const _toPos = new Vector3();
const _toQuat = new Quaternion();
const _panelPos = new Vector3();
const _panelQuat = new Quaternion();
const _forward = new Vector3();

export function ChapterCamera({ panel }: { panel: React.RefObject<Mesh | null> }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const phase = useGame((s) => s.phase);
  const tween = useRef<gsap.core.Tween | null>(null);
  const progress = useRef({ t: 0 });
  const prevPhase = useRef<Phase>(phase);

  useEffect(() => {
    const opening = phase === 'chapter';
    const closing = prevPhase.current === 'chapter' && !opening;
    prevPhase.current = phase;

    // Every other phase change is none of this component's business. Without
    // this guard, mounting would tween the camera to an unset seat pose.
    if (!opening && !closing) return;

    const target = panel.current;
    if (!target) return;

    tween.current?.kill();

    _fromPos.copy(camera.position);
    _fromQuat.copy(camera.quaternion);

    if (opening) {
      // Remember where the seat was, so closing returns exactly there and the
      // handover back to CameraRig is invisible.
      _seatPos.copy(camera.position);
      _seatQuat.copy(camera.quaternion);

      target.getWorldPosition(_panelPos);
      target.getWorldQuaternion(_panelQuat);
      // Straight out from the panel's face, which is its local +Z.
      _forward.set(0, 0, 1).applyQuaternion(_panelQuat);
      _toPos.copy(_panelPos).addScaledVector(_forward, readDistance(camera));
      // Facing the panel means sharing its orientation.
      _toQuat.copy(_panelQuat);
    } else {
      _toPos.copy(_seatPos);
      _toQuat.copy(_seatQuat);
    }

    cameraOwnership.tweening = true;
    useGame.setState({ reading: false });
    progress.current.t = 0;
    tween.current = gsap.to(progress.current, {
      t: 1,
      duration: reducedMotion() ? 0 : DURATION,
      ease: 'power2.inOut',
      onUpdate: () => {
        const t = progress.current.t;
        camera.position.lerpVectors(_fromPos, _toPos, t);
        camera.quaternion.slerpQuaternions(_fromQuat, _toQuat, t);
      },
      onComplete: () => {
        // Hand the camera back only once it is home. Releasing early snaps.
        cameraOwnership.tweening = opening;
        // Only now is there nothing moving for the page to lag behind.
        if (opening) useGame.setState({ reading: true });
      },
    });

    return () => {
      tween.current?.kill();
    };
  }, [phase, camera, panel]);

  return null;
}
