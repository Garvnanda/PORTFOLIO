import { useFrame } from '@react-three/fiber';
import { Bloom, EffectComposer, FXAA } from '@react-three/postprocessing';
import { Effect, type BloomEffect, type EffectComposer as Composer } from 'postprocessing';
import { UnsignedByteType, type Uniform } from 'three';
import { useGame } from '../store/useGame';
import { switches } from './switches';

const BLOOM = 0.65;

/**
 * The search for bright pixels runs at full resolution by default and the blur starts at
 * half. Both one step smaller: the result is a blur either way, and it is half the price.
 */
let bloom: BloomEffect | null = null;
function takeBloom(made: BloomEffect | null): void {
  bloom = made;
  if (!bloom) return;
  bloom.luminancePass.resolution.scale = 0.5;
  const blur = bloom.mipmapBlurPass;
  const { setSize } = blur;
  blur.setSize = (width, height) => setSize.call(blur, Math.ceil(width / 2), Math.ceil(height / 2));
}

/** Nothing is drawn while this is down. */
export const curtain = { down: false };

/**
 * On a screen taller than it is wide a page covers all of the picture, so once it is up the
 * drawing stops, and the whole graphics chip is there for scrolling text.
 */
const LAST_FEW = 4; // frames, for whatever was still settling
let unchanged = 0; // frames since the page came up or the canvas changed size
let width = 0;
let height = 0;
function takeComposer(made: Composer | null): void {
  if (!made) return;
  const { render } = made;
  made.render = (delta) => {
    if (unchanged <= LAST_FEW && !curtain.down) render.call(made, delta);
  };
}

const KNOBS = ['contrast', 'saturation', 'warmth', 'grain', 'vignette', 'nightVision', 'clock'] as const;

/**
 * Grade, vignette and grain in one go, each on a knob in the cockpit.
 *
 * The grade deepens the shadows like film does. Not `BrightnessContrast`: that takes the
 * near-black half of these scenes below zero, and the display conversion turns negatives
 * into solid white patches. This curve cannot leave zero.
 */
const GRADE = new Effect(
  'GradeEffect',
  `${KNOBS.map((k) => `uniform float ${k};`).join('\n')}
  float speck(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    // The screens in the panel leave no alpha. They are writing: neither smoothed nor with a glow over it.
    vec4 drawn = texture2D(inputBuffer, uv);
    vec3 c = max(mix(drawn.rgb, inputColor.rgb, drawn.a), 0.0);
    c = mix(c, c * 1.2 * (c + 0.004) / (c + 0.028), contrast);
    c = max(c, 0.0);
    float light = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = max(mix(vec3(light), c, 0.94 * saturation), 0.0);
    c *= vec3(1.0 + 0.16 * warmth, 1.0 + 0.02 * warmth, 1.0 - 0.18 * warmth);
    vec2 off = (uv - 0.5) * 2.0;
    float noise = speck(gl_FragCoord.xy + floor(fract(clock * 7.13) * 64.0) * vec2(61.0, 47.0)) - 0.5; // By the pixel, or it shows as stripes.
    if (nightVision > 0.0) {
      // A light amplifier: one colour, no black, and seen down a pair of tubes.
      float seen = light * 9.0 / (0.16 + light * 6.0);
      vec3 tube = vec3(0.12, 0.95, 0.38) * (seen + 0.03 + noise * 0.16);
      float round = length(off * vec2(resolution.x / resolution.y, 1.0) * 0.78);
      c = mix(c, tube * smoothstep(1.32, 0.95, round), nightVision);
    }
    c *= 1.0 - vignette * 0.42 * smoothstep(0.35, 1.7, dot(off, off));
    // In the mid-tones, where film has it. On black it would be a grey veil.
    c *= 1.0 + noise * 0.09 * grain;
    outputColor = vec4(max(c, 0.0), 1.0);
  }`,
  { uniforms: new Map(KNOBS.map((k) => [k, switches[k] as unknown as Uniform])) },
);

/**
 * The post stack. TECHNICAL.md's list, and nothing beyond it: half-res bloom, colour grade,
 * vignette, subtle grain. No SSAO, no SSR, no depth of field: those three are explicitly
 * banned in CLAUDE.md, and the four that are here do most of the perceived-quality work per
 * screen-space millisecond spent.
 *
 * **"LUT grade" is a curve** in `GRADE`, with no colour cube behind it.
 */
export function Effects() {
  useFrame(({ gl }) => {
    // Nothing on the start screen is a lamp, and a white word would glow like one.
    if (bloom) bloom.intensity = useGame.getState().phase === 'boot' ? 0 : BLOOM * switches.bloom.value;
    const { width: w, height: h } = gl.domElement;
    unchanged = useGame.getState().phase === 'page' && w < h && w === width && h === height ? unchanged + 1 : 0;
    width = w;
    height = h;
  });
  return (
    <EffectComposer ref={takeComposer} multisampling={0} frameBufferType={UnsignedByteType}>
      {/* The cockpit is all long dark edges against the sky, where stair-steps
          crawl with every movement. MSAA costs several times this on a laptop GPU. */}
      <FXAA />
      {/* mipmapBlur is the library's own cheap-bloom path: a mip chain
          rather than a full-resolution blur pass. */}
      <Bloom
        ref={takeBloom}
        mipmapBlur
        levels={4}
        intensity={BLOOM}
        luminanceThreshold={0.6}
        luminanceSmoothing={0.2}
      />
      <primitive object={GRADE} />
    </EffectComposer>
  );
}
