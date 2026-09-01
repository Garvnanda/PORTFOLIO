import { BrightnessContrast, Bloom, EffectComposer, HueSaturation, Noise, Vignette } from '@react-three/postprocessing';
import { BlendFunction } from 'postprocessing';

/**
 * The post stack. TECHNICAL.md's list, and nothing beyond it: half-res bloom,
 * LUT colour grade, vignette, subtle grain. No SSAO, no SSR, no depth of
 * field — those three are explicitly banned in CLAUDE.md, and the four that
 * are here do most of the perceived-quality work per screen-space millisecond
 * spent.
 *
 * **"LUT grade" is approximated, not implemented.** A real LUT needs a
 * colour-cube texture, and this project has no licensed one to ship — the
 * same asset gap that is blocking the cockpit texture pass. `BrightnessContrast`
 * + `HueSaturation` get most of the way to "graded" (a small desaturation and
 * a contrast lift reads as intentional rather than as a raw render) without
 * needing a file. Swap for `LUT` from the same package the day a real one
 * exists — nothing else here has to change.
 */
export function Effects() {
  return (
    <EffectComposer multisampling={0}>
      {/* mipmapBlur is the library's own cheap-bloom path — a mip chain
          rather than a full-resolution blur pass, which is what "half-res"
          is standing in for here. */}
      <Bloom
        mipmapBlur
        intensity={0.4}
        luminanceThreshold={0.85}
        luminanceSmoothing={0.2}
      />
      <BrightnessContrast brightness={0} contrast={0.08} />
      <HueSaturation saturation={-0.06} />
      <Vignette eskil={false} offset={0.25} darkness={0.6} />
      {/* PremultiplyAlpha would remove the alpha grain has by default and
          costs nothing extra; kept default. Low intensity — grain reads as
          film stock at this level, as static noise a step above it. */}
      <Noise blendFunction={BlendFunction.OVERLAY} opacity={0.05} />
    </EffectComposer>
  );
}
