// The uniform painted on a human body (docs/plan/2026-12-05-00_figure-motion.md
// 4.5, S9): three.js's standard material with a part of rcssmonitor's
// skinned.frag put in by onBeforeCompile(), so that the figures are lit and
// shaded (and cast shadows) as the other solids. For every pixel, the part
// of the body and the point at rest, carried from the vertices
// (figure-uniform.ts: their parts, their places at rest, their scalp
// marks), decide what it wears, as FigureUniform's partAt(), regionAt() and
// colorOf() do: the shirt and the socks in the material's color (the
// figure's), the shorts darker, the shoes, the skin; the skin under a
// hairstyle worn in the hair's color.
import { Color, type MeshStandardMaterial, SRGBColorSpace, Vector4 } from 'three';
import { type Rgb } from './figure-looks';
import { COLLAR_SLOPE, Cut, type Cuts, SHOE_COLOR, SHORTS_SHADE } from './figure-uniform';

/** The vertex attributes of a body's skin that the uniform needs. */
export const UNIFORM_ATTRIBUTES = {
  /** Where the vertex is at rest, in the model (3). */
  rest: 'figureRest',
  /** How much the arms' and the legs' bones move it (2). */
  part: 'figurePart',
  /** Under each hairstyle of the model's scalps or not (SCALP_HAIRS). */
  scalp: 'figureScalp',
} as const;

/** Where the uniform goes into three.js's standard material's shaders (checked by the unit tests). */
export const UNIFORM_ANCHORS = {
  vertexDeclarations: '#include <common>',
  vertexMain: '#include <begin_vertex>',
  fragmentDeclarations: '#include <common>',
  fragmentColor: 'vec4 diffuseColor = vec4( diffuse, opacity );',
} as const;

const VERTEX_DECLARATIONS = /* glsl */ `
attribute vec3 ${UNIFORM_ATTRIBUTES.rest};
attribute vec2 ${UNIFORM_ATTRIBUTES.part};
attribute vec4 ${UNIFORM_ATTRIBUTES.scalp};
varying vec3 vFigRest;
varying vec2 vFigPart;
varying vec4 vFigScalp;
`;

const VERTEX_MAIN = /* glsl */ `
vFigRest = ${UNIFORM_ATTRIBUTES.rest};
vFigPart = ${UNIFORM_ATTRIBUTES.part};
vFigScalp = ${UNIFORM_ATTRIBUTES.scalp};
`;

// FigureUniform's planes by Cut: 0, 1 the sleeves, 2, 3 the hems, 4, 5 the
// socks, 6, 7 the shoes, 8 the collar, 9 the waist, 10 the left side, 11
// the chin, 12 the neck's middle line and the collar's radius.
const FRAGMENT_DECLARATIONS = /* glsl */ `
varying vec3 vFigRest;
varying vec2 vFigPart;
varying vec4 vFigScalp;
uniform vec4 uFigCuts[${Cut.Count}];
uniform vec3 uFigSkin;
uniform vec3 uFigHair;
uniform vec3 uFigShoe;
uniform float uFigShortsShade;
uniform float uFigCollarSlope;
uniform vec4 uFigScalp;
uniform float uFigWorn;

// how far the point is beyond a plane
float figBeyond( int plane ) {
  return dot( uFigCuts[plane].xyz, vFigRest ) + uFigCuts[plane].w;
}

// the skin of the neck within the collar (wider higher up), and all above the chin
bool figInCollar() {
  vec3 axis = uFigCuts[${Cut.Collar}].xyz;
  vec3 d = vFigRest - uFigCuts[${Cut.Neck}].xyz;
  float h = figBeyond( ${Cut.Collar} );
  return figBeyond( ${Cut.Chin} ) > 0.0
    || ( h > 0.0 && length( d - axis * dot( d, axis ) ) < uFigCuts[${Cut.Neck}].w + uFigCollarSlope * h );
}

vec3 figToSrgb( vec3 c ) {
  return mix( c * 12.92, 1.055 * pow( c, vec3( 1.0 / 2.4 ) ) - 0.055, step( vec3( 0.0031308 ), c ) );
}
vec3 figToLinear( vec3 c ) {
  return mix( c / 12.92, pow( ( c + 0.055 ) / 1.055, vec3( 2.4 ) ), step( vec3( 0.04045 ), c ) );
}

// FigureUniform's partAt(), regionAt() and colorOf() (rcssmonitor's
// skinned.frag): the shirt and the socks in the figure's color (diffuse)
vec3 figUniformColor() {
  // an arm or a leg where its bones move it more than half (left or right
  // by the plane between the shoulders), else the torso with the head
  int side = figBeyond( ${Cut.Left} ) >= 0.0 ? 0 : 1;
  int part = vFigPart.x > 0.5 ? 1 + side : ( vFigPart.y > 0.5 ? 3 + side : 0 );
  // the shorts darker, as rcssmonitor's (its colors are sRGB)
  vec3 shorts = figToLinear( figToSrgb( diffuse ) * uFigShortsShade );
  if ( part == 1 || part == 2 ) {
    return figBeyond( part - 1 ) > 0.0 ? uFigSkin : diffuse;
  }
  if ( part == 3 || part == 4 ) {
    int s = part - 3;
    if ( figBeyond( ${Cut.HemLeft} + s ) <= 0.0 ) return shorts;
    if ( figBeyond( ${Cut.SockLeft} + s ) <= 0.0 ) return uFigSkin;
    if ( figBeyond( ${Cut.ShoeLeft} + s ) <= 0.0 ) return diffuse;
    return uFigShoe;
  }
  // the torso: under a hairstyle worn the hair (no scalp through its gaps),
  // the neck and the head above the collar, the shorts below the waist
  uint worn = uint( uFigWorn + 0.5 );
  uvec4 bits = uvec4( uFigScalp + 0.5 );
  vec4 wears = vec4( ( worn & bits.x ) != 0u ? 1.0 : 0.0,
                     ( worn & bits.y ) != 0u ? 1.0 : 0.0,
                     ( worn & bits.z ) != 0u ? 1.0 : 0.0,
                     ( worn & bits.w ) != 0u ? 1.0 : 0.0 );
  if ( dot( vFigScalp, wears ) > 0.5 ) return uFigHair;
  if ( figInCollar() ) return uFigSkin;
  if ( figBeyond( ${Cut.Waist} ) > 0.0 ) return shorts;
  return diffuse;
}
`;

const FRAGMENT_COLOR = 'vec4 diffuseColor = vec4( figUniformColor(), opacity );';

/** Put the uniform into three.js's shaders (the standard material's): its declarations and its use, at the anchors. */
export function uniformShaders(
  vertex: string,
  fragment: string,
): { vertex: string; fragment: string } {
  return {
    vertex: vertex
      .replace(
        UNIFORM_ANCHORS.vertexDeclarations,
        `${UNIFORM_ANCHORS.vertexDeclarations}\n${VERTEX_DECLARATIONS}`,
      )
      .replace(UNIFORM_ANCHORS.vertexMain, `${UNIFORM_ANCHORS.vertexMain}\n${VERTEX_MAIN}`),
    fragment: fragment
      .replace(
        UNIFORM_ANCHORS.fragmentDeclarations,
        `${UNIFORM_ANCHORS.fragmentDeclarations}\n${FRAGMENT_DECLARATIONS}`,
      )
      .replace(UNIFORM_ANCHORS.fragmentColor, FRAGMENT_COLOR),
  };
}

/** A copy's uniform: its colors and the hairstyles it wears, set every time it is drawn. */
export interface UniformPaint {
  /** The skin (sRGB in, kept linear as three.js's colors). */
  setSkin(c: Rgb): void;
  setHair(c: Rgb): void;
  /** The hairstyles worn (bits). */
  setWorn(bits: number): void;
}

/**
 * Paint a material (a copy's own, of a body's skin) with the uniform: the
 * material's color is the figure's (the shirt). Its program is shared by
 * all the copies (customProgramCacheKey), each with its own uniforms.
 * @param cuts the body's planes and scalps (cutsOf(), paintScalp())
 */
export function paintUniform(material: MeshStandardMaterial, cuts: Cuts): UniformPaint {
  const skin = { value: new Color() };
  const hair = { value: new Color() };
  const worn = { value: 0 };
  const uniforms = {
    uFigCuts: { value: cuts.planes.map((p) => new Vector4(p[0], p[1], p[2], p[3])) },
    uFigSkin: skin,
    uFigHair: hair,
    uFigShoe: { value: new Color().setRGB(...SHOE_COLOR, SRGBColorSpace) },
    uFigShortsShade: { value: SHORTS_SHADE },
    uFigCollarSlope: { value: COLLAR_SLOPE },
    // the hairstyles' bits of the scalp marks (SCALP_HAIRS of them)
    uFigScalp: {
      value: new Vector4(
        cuts.scalp[0] ?? 0,
        cuts.scalp[1] ?? 0,
        cuts.scalp[2] ?? 0,
        cuts.scalp[3] ?? 0,
      ),
    },
    uFigWorn: worn,
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    const s = uniformShaders(shader.vertexShader, shader.fragmentShader);
    shader.vertexShader = s.vertex;
    shader.fragmentShader = s.fragment;
  };
  material.customProgramCacheKey = () => 'figure-uniform';
  return {
    setSkin: (c) => skin.value.setRGB(c[0], c[1], c[2], SRGBColorSpace),
    setHair: (c) => hair.value.setRGB(c[0], c[1], c[2], SRGBColorSpace),
    setWorn: (bits) => {
      worn.value = bits;
    },
  };
}
