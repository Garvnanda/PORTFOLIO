import { useEffect } from 'react';
import gsap from 'gsap';
import { Quaternion, Vector3, type Mesh, type PerspectiveCamera } from 'three';
import { reducedMotion } from '../device';
import { useGame } from '../store/useGame';
import { MAIN_SCREEN } from './aircraft';

/**
 * Leans the camera from the seat to a straight-on reading view of the main display, and back.
 *
 * All that is animated is one number, how far it has leant. Both ends are worked out again
 * every frame, so the aircraft can be put down somewhere else, or take off, underneath it.
 */
export const reading = { p: 0 };
/** Where the camera would be if it were not reading. `CameraRig` writes it every frame. */
export const seat = { position: new Vector3(), quaternion: new Quaternion(), fov: 62 };

const DURATION = 0.95; // s
/**
 * How much of the frame the display fills in the reading view. Solved for rather
 * than fixed: one distance that reads well on a laptop leaves a phone held upright
 * looking at a display wider than its screen. `ui/Page.tsx` sizes the page by these
 * same two numbers, which is why it lands exactly on the screen.
 */
export const FILL_HEIGHT = 0.8;
export const FILL_WIDTH = 0.94;
/**
 * m. The reading view is a hand's breadth from the glass, and the metal round it stands
 * proud: the seat's near plane would slice it off and leave the page floating in the dark.
 */
const NEAR_READING = 0.02;
const NEAR_SEAT = 0.1; // m, as in App.tsx

let display: Mesh | null = null;
const _readPos = new Vector3();
const _readQuat = new Quaternion();
const _forward = new Vector3();

/** Called with the camera in the seat, once the aircraft is where it is going to be this frame. */
export function blendToPage(camera: PerspectiveCamera): void {
  const { p } = reading;
  camera.near = NEAR_SEAT + (NEAR_READING - NEAR_SEAT) * p;
  if (p === 0 || !display) return;
  const half = Math.tan((camera.fov * Math.PI) / 360);
  display.getWorldPosition(_readPos);
  display.getWorldQuaternion(_readQuat); // Facing the panel means sharing its orientation.
  _forward.set(0, 0, 1).applyQuaternion(_readQuat);
  _readPos.addScaledVector(_forward, Math.max(MAIN_SCREEN.h / (2 * half * FILL_HEIGHT), MAIN_SCREEN.w / (2 * half * camera.aspect * FILL_WIDTH)));
  camera.position.lerp(_readPos, p);
  camera.quaternion.slerp(_readQuat, p);
}

export function PageCamera({ panel }: { panel: React.RefObject<Mesh | null> }) {
  const opening = useGame((s) => s.phase === 'page');

  useEffect(() => {
    display = panel.current;
    if (!opening && reading.p === 0) return;
    const tween = gsap.to(reading, {
      p: opening ? 1 : 0,
      duration: reducedMotion() ? 0 : DURATION,
      ease: 'power2.inOut',
      // Only now is there nothing moving for the page to lag behind.
      onComplete: () => {
        if (opening) useGame.setState({ reading: true });
      },
    });
    return () => {
      tween.kill();
    };
  }, [opening, panel]);

  return null;
}
