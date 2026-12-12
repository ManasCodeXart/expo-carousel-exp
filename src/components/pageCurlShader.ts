export type PageCurlUniforms = {
  u_width: number;
  u_height: number;
  u_progress: number;
  u_tangent: number;
  u_radius: number;
  u_crease: number;
  u_backside_shade: number;
  u_anchor_y: number;
  u_tilt_strength: number;
  u_light_x: number;
  u_light_y: number;
  u_light_z: number;
};

export type PageCurlGeometry = {
  radius: number;
  tangent: number;
  activity: number;
  backsideShade: number;
};

const LIGHT_SCREEN: [number, number, number] = [-0.42, -0.52, 0.74];

const CURL_RADIUS_WIDTH_RATIO = 0.22;
const CURL_RADIUS_MIN = 40;
const CURL_RADIUS_MAX = 96;
const BACKSIDE_SHADE_FLAT = 0.6;
const BACKSIDE_SHADE_FORMED = 0.42;
const TILT_STRENGTH_WIDTH_RATIO = 0.35;

function clamp01(value: number) {
  'worklet';
  return Math.max(0, Math.min(1, value));
}

function smoothstep(edge0: number, edge1: number, value: number) {
  'worklet';
  const t = clamp01((value - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function getCurlRadius(progress: number, width: number) {
  'worklet';
  const base = Math.max(
    CURL_RADIUS_MIN,
    Math.min(CURL_RADIUS_MAX, width * CURL_RADIUS_WIDTH_RATIO),
  );
  const formed = 0.45 + 0.55 * smoothstep(0, 0.5, Math.abs(progress));
  return base * formed;
}

export function getCurlGeometry(
  progress: number,
  width: number,
): PageCurlGeometry {
  'worklet';
  const radius = getCurlRadius(progress, width);

  const tangent = Math.abs(progress) * (width + radius);
  const activity = smoothstep(0.02, 0.3, Math.abs(progress));
  const backsideShade =
    BACKSIDE_SHADE_FLAT +
    (BACKSIDE_SHADE_FORMED - BACKSIDE_SHADE_FLAT) * activity;
  return { radius, tangent, activity, backsideShade };
}

export function buildPageCurlUniforms(
  progress: number,
  width: number,
  height: number,
  anchorY: number,
): PageCurlUniforms {
  'worklet';
  const clamped = Math.max(-1, Math.min(1, progress));
  const { radius, tangent, activity, backsideShade } = getCurlGeometry(
    clamped,
    width,
  );

  const frameXSign = clamped < 0 ? 1 : -1;
  return {
    u_width: width,
    u_height: height,
    u_progress: clamped,
    u_tangent: tangent,
    u_radius: radius,
    u_crease: activity,
    u_backside_shade: backsideShade,
    u_anchor_y: clamp01(anchorY),
    u_tilt_strength: TILT_STRENGTH_WIDTH_RATIO * width * activity,
    u_light_x: LIGHT_SCREEN[0] * frameXSign,
    u_light_y: LIGHT_SCREEN[1],
    u_light_z: LIGHT_SCREEN[2],
  };
}

export const PAGE_CURL_SKSR = `uniform shader u_image;
uniform float u_width;
uniform float u_height;
uniform float u_progress;
uniform float u_tangent;
uniform float u_radius;
uniform float u_crease;
uniform float u_light_x;
uniform float u_light_y;
uniform float u_light_z;
uniform float u_backside_shade;
uniform float u_anchor_y;
uniform float u_tilt_strength;

float backsideShade(float past, float v, float r) {
  float pastC = max(past, 0.0);
  float continuedT = smoothstep(0.0, 1.0, atan(pastC / r) * 0.6366198);
  float depthT = mix(smoothstep(0.0, r * 1.8, pastC), continuedT, 0.35);
  float outerShade = min(u_backside_shade + 0.38, 0.88);
  float shade = mix(u_backside_shade, outerShade, depthT);

  float shadowDist = (past - r * 0.7) / (r * 0.45);
  shade *= 1.0 - 0.3 * u_crease * exp(-shadowDist * shadowDist);

  float echoDist = (past - r * 1.7) / (r * 0.55);
  shade *= 1.0 - 0.16 * u_crease * exp(-echoDist * echoDist);

  float diagDist = (past - (r * 3.4 + (v - 0.5) * r * 1.15)) / (r * 0.5);
  shade *= 1.0 - 0.12 * u_crease * exp(-diagDist * diagDist);
  return shade;
}

half3 gradeBackside(half3 col, float shade) {
  float3 c = float3(col);
  float luma = dot(c, float3(0.2126, 0.7152, 0.0722));
  half3 desat = mix(half3(luma), col, 0.4);

  half3 cool = half3(0.8874 * luma, 1.0098 * luma, 1.2546 * luma);
  half3 graded = mix(desat, cool, 0.2);
  graded = graded * 0.94 + half3(0.03, 0.033, 0.04);
  return graded * shade;
}

float backsideSampleM(float m, float past, float t, float r) {
  float horizonM = t - r;
  float flatAtHorizon = u_width - horizonM;
  float horizonSheet = t - r * 1.5707963;
  float jump = flatAtHorizon - horizonSheet;
  float tau = r * 1.4;
  if (jump < 0.0) {
    tau = max(tau, -jump / 0.85);
  }
  float arcDecay = exp(-max(past, 0.0) / tau);
  float sampleM = (u_width - m) - jump * arcDecay;
  return clamp(sampleM, 0.0, u_width);
}

float curlHash(float2 p) {
  float3 p3 = fract(float3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float curlValueNoise(float2 p) {
  float2 i = floor(p);
  float2 f = fract(p);
  float2 u = f * f * (3.0 - 2.0 * f);
  float a = curlHash(i);
  float b = curlHash(i + float2(1.0, 0.0));
  float c = curlHash(i + float2(0.0, 1.0));
  float d = curlHash(i + float2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float paperGrain(float2 p) {
  return curlValueNoise(p * 0.55) * 0.65 + curlValueNoise(p * 0.16 + 7.31) * 0.35;
}

float grainAmount() {
  return 0.11 * (0.25 + 0.75 * u_crease);
}

half4 main(float2 fragCoord) {
  float fromRight = step(0.0, -u_progress);
  float m = mix(fragCoord.x, u_width - fragCoord.x, fromRight);

  float yOffset = fragCoord.y / max(u_height, 1.0) - u_anchor_y;
  float tiltedT = u_tangent + u_tilt_strength * yOffset * abs(yOffset);
  float tiltedR = max(u_radius, 1.0) * (1.0 - 0.25 * abs(yOffset));
  float t = tiltedT;
  float r = max(tiltedR, 1.0);

  float sampleM;
  float theta = 0.0;
  float distToTangent;

  if (m > t) {
    sampleM = m;
    distToTangent = m - t;
  } else if (m >= t - r) {
    float s = clamp((t - m) / r, 0.0, 1.0);
    theta = asin(s);
    sampleM = t - r * theta;
    distToTangent = r * theta;
  } else {
    float past = (t - r) - m;
    float backSampleM = backsideSampleM(m, past, t, r);
    float backSampleX = mix(backSampleM, u_width - backSampleM, fromRight);
    half4 backCol = u_image.eval(float2(backSampleX, fragCoord.y));
    float backV = fragCoord.y / max(u_height, 1.0);
    backCol.rgb = gradeBackside(backCol.rgb, backsideShade(past, backV, r));
    backCol.rgb *= 1.0 + (paperGrain(float2(backSampleX, fragCoord.y)) - 0.5) * grainAmount();
    return backCol;
  }

  float sampleX = mix(sampleM, u_width - sampleM, fromRight);
  half4 col = u_image.eval(float2(sampleX, fragCoord.y));

  float3 n = float3(sin(theta), 0.0, cos(theta));
  float3 rawLight = float3(u_light_x, u_light_y, u_light_z);

  float3 safeLight = length(rawLight) > 0.0001 ? rawLight : float3(0.0, 0.0, 1.0);
  float3 l = normalize(safeLight);
  float3 flatN = float3(0.0, 0.0, 1.0);

  float3 halfVec = l + flatN;
  if (dot(halfVec, halfVec) < 0.000001) {
    halfVec = flatN;
  }
  float3 h = normalize(halfVec);
  float lit = 0.62 + 0.48 * max(dot(n, l), 0.0)
      + 0.18 * pow(max(dot(n, h), 0.0), 28.0);
  float litFlat = 0.62 + 0.48 * max(dot(flatN, l), 0.0)
      + 0.18 * pow(max(dot(flatN, h), 0.0), 28.0);
  float shade = lit / max(litFlat, 0.0001);

  float creaseBand = r * 0.55;
  float creaseDist = distToTangent / creaseBand;
  shade *= 1.0 - 0.28 * u_crease * exp(-creaseDist * creaseDist);

  float frontShadowDist = (distToTangent - r * 0.85) / (r * 0.5);
  shade *= 1.0 - 0.18 * u_crease * exp(-frontShadowDist * frontShadowDist);

  float horizon = sin(theta);
  float v = fragCoord.y / max(u_height, 1.0);
  shade *= mix(1.0, 0.45, smoothstep(0.55, 1.0, horizon));
  shade *= 1.0 - 0.04 * (v - 0.5) * horizon;

  float frontDiagDist =
      (distToTangent - (r * 2.6 - (v - 0.5) * r * 1.15)) / (r * 0.5);
  shade *= 1.0 - 0.12 * u_crease * exp(-frontDiagDist * frontDiagDist);

  col.rgb *= shade;

  float backMix = smoothstep(0.72, 1.0, horizon);
  if (backMix > 0.0) {
    float pastEff = (t - r) - m;
    float backSampleM = backsideSampleM(m, pastEff, t, r);
    float backSampleX = mix(backSampleM, u_width - backSampleM, fromRight);
    half4 backCol = u_image.eval(float2(backSampleX, fragCoord.y));
    backCol.rgb = gradeBackside(backCol.rgb, backsideShade(pastEff, v, r));
    col = mix(col, backCol, backMix);
  }

  col.rgb *= 1.0 + (paperGrain(float2(sampleX, fragCoord.y)) - 0.5) * grainAmount();
  return col;
}`;
