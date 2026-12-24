import { useEffect } from 'react';
import { setMuted, tickSound } from '../audio/sound';
import { flight } from '../sim/state';
import { useGame } from '../store/useGame';
import { useSettings } from '../store/useSettings';

/** 20Hz: the loops are damped, so faster is inaudible and slower steps. */
const TICK_MS = 50;

/** Keeps the loops following the aircraft. Renders nothing. */
export function Sound() {
  const sound = useSettings((s) => s.sound);

  useEffect(() => {
    // A helicopter still running in a tab nobody is looking at is how a tab gets closed.
    const apply = () => setMuted(!sound || document.hidden);
    apply();
    document.addEventListener('visibilitychange', apply);
    return () => document.removeEventListener('visibilitychange', apply);
  }, [sound]);

  useEffect(() => {
    const id = setInterval(
      () => tickSound(flight, useGame.getState().view === 'first', TICK_MS / 1000),
      TICK_MS,
    );
    return () => clearInterval(id);
  }, []);

  return null;
}
