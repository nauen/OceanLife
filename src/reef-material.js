// Moving interference patterns approximate shallow-water caustics.
// No texture downloads: local world coordinates drive grain, ripples and light.
export function addReefDetail(material, time, sand=false) {
  material.onBeforeCompile = shader => {
    shader.uniforms.uReefTime = time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vReefWorld;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvReefWorld = (modelMatrix * vec4(position,1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vReefWorld;\nuniform float uReefTime;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 p = vReefWorld.xz;
        float w1 = sin(p.x*1.32 + sin(p.y*.93 + uReefTime*.26)*1.8 + uReefTime*.3);
        float w2 = sin(p.y*1.57 + sin(p.x*.62 - uReefTime*.22)*1.7 - uReefTime*.21);
        float cell = pow(max(0.0,1.0-abs(w1+w2)),9.0);
        float depthFade = exp(min(0.0,vReefWorld.y)*.035);
        float grain = fract(sin(dot(floor(vReefWorld*26.0),vec3(12.9898,78.233,37.719)))*43758.5453);
        float mottling = sin(p.x*.33 + sin(p.y*.29)*2.1)*sin(p.y*.47);
        float ripple = sin(p.y*2.7 + p.x*.7+sin(p.x*.48)*1.6);
        diffuseColor.rgb *= (0.91 + 0.09*grain + 0.10*mottling + ${sand?'0.10*ripple':'0.02*ripple'});
        diffuseColor.rgb *= 1.0 + cell*depthFade*0.68;
      `);
  };
  material.customProgramCacheKey = () => 'earth-reef-detail-'+(sand?'sand':'solid');
  material.needsUpdate = true;
  return material;
}
