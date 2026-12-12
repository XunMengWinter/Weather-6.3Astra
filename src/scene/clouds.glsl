#version 300 es
precision highp float;
precision highp sampler3D;
in vec2 uv;
out vec4 result;
uniform sampler3D volume;
uniform float t, aspect, cover, dusk, drift;
uniform vec2 sun;
float hash(vec2 p) {return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
// Tileable turbulent density at three scales. Flow shears through the volume.
float density(vec3 p, float shape) {
  vec3 q = p*1.52;
  q.z += p.x*.27;
  q.x -= drift * (.0095 + .009*p.z);
  float low = textureLod(volume,q,0.).r;
  float mid = textureLod(volume,q*3.91+low*.085+vec3(0.,t*.002,0.),0.).r;
  float small = textureLod(volume,q*17.6+mid*.13,0.).r;
  return shape + (low-.5)*1.24 + (mid-.5)*.48 + (small-.5)*.21;
}
float body(vec3 p){
  float x = p.x/aspect;
  float narrow=1.-smoothstep(.44,1.15,aspect);
  float lane = smoothstep(.29+narrow*.28,.70+narrow*.15,x);
  float crest = .45-.255*lane-.055*sin(x*12.+1.1);
  float base = .49-.10*lane;
  float bank = min((p.y-crest)*2.7,(base-p.y)*5.);
  bank -= .53*(1.-lane);
  bank += .095*lane;
  float topCloud = .013 - abs(p.y-.07)*1.6 + .05*sin(x*9.);
  float shape = mix(bank,max(.02+bank,topCloud),cover);
  shape = mix(shape,.22+(.37-p.y)*.58,cover*.77);
  float away=length((vec2(x,p.y)-sun)*vec2(aspect,1.));
  shape -= (1.-smoothstep(.018,.145,away))*(dusk*.62+.18*(1.-cover));
  shape -= .41*(1.-smoothstep(.26+narrow*.31,.53+narrow*.24,x))*(1.-cover);
  return shape-.084-abs(p.z-.19)*1.31;
}
void main(){
  if(uv.y>.56){result=vec4(0.);return;}
  vec3 p=vec3(uv.x*aspect,uv.y,0.);
  vec3 light=normalize(vec3((sun.x-uv.x)*aspect*.56,min(-.12,sun.y-uv.y),.22));
  float trans=1., energy=0.;
  p.z=.003+hash(gl_FragCoord.xy)*.006;
  for(int i=0;i<32;i++){
    float shape=body(p);
    float d=density(p,shape);
    if(d>0.){
      vec3 s=p+light*.035;
      vec3 farP=p+light*.105;
      float ray=max(0.,density(s,body(s)))+max(0.,density(farP,body(farP)))*.59;
      float a=1.-exp(-d*4.2);
      float illum=exp(-ray*7.2)*.82 + .16 + clamp((.3-uv.y)*.9,-.1,.18);
      energy+=trans*a*illum;
      trans*=1.-a;
      if(trans<.012)break;
    }
    p.z+=.012;
  }
  result=vec4(energy,1.-trans,0.,1.);
}
