import { Bloom, EffectComposer, FXAA, HueSaturation, Noise, Vignette } from '@react-three/postprocessing';
import { BlendFunction, Effect, type BloomEffect } from 'postprocessing';
import { UnsignedByteType } from 'three';

/**
 * The search for bright pixels runs at full resolution by default and the blur starts at
 * half. Both one step smaller: the result is a blur either way, and it is half the price.
 */
function smallerBloom(bloom: BloomEffect | null): void {
  if (!bloom) return;
  bloom.luminancePass.resolution.scale = 0.5;
  const blur = bloom.mipmapBlurPass;
  const { setSize } = blur;
  blur.setSize = (width, height) => setSize.call(blur, Math.ceil(width / 2), Math.ceil(height / 2));
}

/**
 * Deepens the shadows like film does. Not `BrightnessContrast`: that takes the near-black
 * half of these scenes below zero, and the display conversion turns negatives into solid
 * white patches. This curve cannot leave zero.
 */
const GRADE = new Effect(
  'GradeEffect',
  `void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    vec3 c = max(inputColor.rgb, 0.0);
    outputColor = vec4(c * 1.2 * (c + 0.004) / (c + 0.028), inputColor.a);
  }`,
);

/**
 * The post stack. TECHNICAL.md's list, and nothing beyond it: half-res bloom,
 * LUT colour grade, vignette, subtle grain. No SSAO, no SSR, no depth of
 * field — those three are explicitly banned in CLAUDE.md, and the four that
 * are here do most of the perceived-quality work per screen-space millisecond
 * spent.
 *
 * **"LUT grade" is approximated** by `GRADE` and a small loss of saturation, with no
 * colour cube.
 */
export function Effects() {
  return (
    <EffectComposer multisampling={0} frameBufferType={UnsignedByteType}>
      {/* The cockpit is all long dark edges against the sky, where stair-steps
          crawl with every movement. MSAA costs several times this on a laptop GPU. */}
      <FXAA />
      {/* mipmapBlur is the library's own cheap-bloom path — a mip chain
          rather than a full-resolution blur pass, which is what "half-res"
          is standing in for here. */}
      <Bloom
        ref={smallerBloom}
        mipmapBlur
        levels={4}
        intensity={0.65}
        luminanceThreshold={0.6}
        luminanceSmoothing={0.2}
      />
      <primitive object={GRADE} />
      <HueSaturation saturation={-0.08} />
      <Vignette eskil={false} offset={0.25} darkness={0.6} />
      {/* PremultiplyAlpha would remove the alpha grain has by default and
          costs nothing extra; kept default. Low intensity — grain reads as
          film stock at this level, as static noise a step above it. */}
      <Noise blendFunction={BlendFunction.OVERLAY} opacity={0.05} />
    </EffectComposer>
  );
}
