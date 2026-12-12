#version 300 es
precision highp float;
in vec2 uv;
out vec4 result;
uniform sampler2D mountains,clouds,noiseMap,bolt;
uniform vec2 sun,moon;
uniform float t,aspect,day,dusk,storm,fog,snow,cover,flash,strike,wind,shore,drift;
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
float noise(vec2 p){return texture(noiseMap,p/256.).r;}
float fbm(vec2 p){
  return noise(p)*.5+noise(p*2.07)*.26+noise(p*4.15)*.14+noise(p*8.1)*.07+noise(p*16.)*.03;
}
float sq(float x){return x*x;}
float glow(float x,float spread){return exp(-abs(x)*spread);}
float randomCell(vec2 p){
  vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float starfield(vec2 p,float scale){
  vec2 cell=floor(p*scale),offset=fract(p*scale)-.5;
  float bright=randomCell(cell*3.1);
  offset+=(vec2(randomCell(cell),randomCell(cell+5.))-.5)*.7;
  return step(.91,bright)*exp(-dot(offset,offset)*155.)*(.73+.27*sin(t*2.+bright*371.));
}
vec3 atmosphere(float y){
  vec3 noon=mix(vec3(.009,.211,.581),vec3(.06,.52,.936),smoothstep(-.12,.44,y));
  noon=mix(noon,vec3(.69,.876,.996),smoothstep(.26,.59,y));
  vec3 eve=mix(vec3(.155,.135,.39),vec3(.955,.353,.305),smoothstep(-.05,.41,y));
  eve=mix(eve,vec3(1.,.76,.33),smoothstep(.29,.55,y));
  vec3 night=mix(vec3(.008,.017,.077),vec3(.093,.245,.45),pow(max(0.,y*1.74),1.58));
  vec3 c=mix(mix(night,noon,day),eve,dusk);
  c=mix(c,vec3(.37,.50,.64)+y*.67,cover*.56*day);
  c=mix(c,mix(vec3(.087,.119,.21),vec3(.43,.52,.62),y*1.7),storm);
  return c;
}
vec3 sky(vec2 p){
  vec3 c=atmosphere(p.y);
  vec2 st=p*vec2(aspect,1.);
  vec2 a=st-sun*vec2(aspect,1.);
  float r=length(a),angle=atan(a.y,a.x);
  float sunPower=clamp(day+dusk,0.,1.)*(1.-storm)*(1.-snow)*(1.-fog);
  float beams=pow(.5+.5*cos(14.*angle),5.)*.52+pow(.5+.5*sin(angle*23.),3.)*.20;
  vec3 solar=mix(vec3(1.,.89,.77),vec3(1.,.55,.17),dusk);
  c+=solar*sunPower*(.24*glow(r,4.)+(.76+beams*.66)*glow(r,23.)+1.27*glow(r,59.));
  c=mix(c,vec3(1.,1.,.97),sunPower*(1.-smoothstep(.016,.019,r)));
  float night=(1.-day)*(1.-dusk);
  if(night>.001){
    vec2 coords=st+vec2(.00032*t,0.);
    float milky=fbm(coords*vec2(6.,12.)+3.);
    float band=glow((p.x-.67+p.y*.41)*aspect+milky*.22-.1,7.);
    c+=night*band*vec3(.42,.36,.58)*pow(milky,1.74);
    c+=night*(starfield(coords,98.)*.85+starfield(coords,182.)*.55+starfield(coords,49.));
    vec2 m=st-moon*vec2(aspect,1.);
    float rad=length(m);
    c+=vec3(.50,.68,1.)*night*(.24*glow(rad,9.)+.52*glow(rad,39.));
    float craters=fbm(m*125.);
    float face=1.-smoothstep(.032,.033,rad);
    c=mix(c,vec3(.78,.84,.91)+craters*.27,night*face);
  }
  // Wispy high cirrus flow independently of the cumulus layer.
  float wisps=fbm(st*vec2(4.,21.)-vec2(drift*.015,0.));
  c+=smoothstep(.56,.91,wisps)*vec3(.25,.23,.19)*sunPower*.58;
  vec2 layer=texture(clouds,vec2(p.x,1.-p.y)).rg;
  layer *= .96+.04*smoothstep(.1,.65,p.x);
  float lit=clamp(layer.r/max(.001,layer.g),0.,1.);
  vec3 shade=mix(vec3(.041,.083,.19),vec3(.253,.512,.821),day);
  vec3 white=mix(vec3(.25,.38,.61),vec3(1.14,1.12,1.09),day);
  shade=mix(shade,vec3(.29,.161,.332),dusk);
  white=mix(white,vec3(1.3,.631,.28),dusk);
  shade=mix(shade,vec3(.07,.092,.158),storm);
  white=mix(white,vec3(.42,.49,.64),storm);
  vec3 vapor=mix(shade,white,pow(lit,.78));
  vapor+=sunPower*solar*glow(r,10.)*.32;
  c=mix(c,vapor,layer.g*(1.-night*.82));
  vec2 axis=(sun-vec2(.5,.48))*vec2(aspect,1.);
  float flare=glow(length(a+.123*axis),57.)*.34+glow(length(a+.24*axis),35.)*.31;
  c+=vec3(.69,.54,.83)*flare*sunPower;
  if(flash>.001){
    float lightning=texture(bolt,p).r;
    c+=vec3(.66,.72,1.)*flash*(.25+(layer.r+.3)*glow(length((p-vec2(strike,.2))*vec2(aspect,1.)),4.)+lightning*2.6);
  }
  return c;
}
vec3 land(vec4 mat,vec2 p){
  float d=mat.b,light=mat.r;
  float forest=smoothstep(.37,.96,mat.a);
  float rockSnow=smoothstep(.12,.84,mat.g);
  vec3 stone=mix(vec3(.014,.069,.146),vec3(.36,.50,.6),light);
  vec3 tree=mix(vec3(.002,.091,.095),vec3(.56,.701,.12),pow(light,1.45));
  vec3 ground=mix(stone,tree,smoothstep(.05,.74,mat.a));
  float shine=mix(.4,1.,light);
  vec3 ice=mix(vec3(.18,.42,.728),vec3(1.48,1.52,1.6),light);
  ground=mix(ground,ice,max(rockSnow,snow*(.46+.54*light)));
  float mist=clamp(d*1.17+snow*.22+storm*.12,0.,.95);
  vec3 haze=mix(vec3(.113,.417,.731),vec3(.54,.818,.98),smoothstep(.39,.61,p.y));
  ground=mix(ground,haze,mist*(1.-rockSnow*.74));
  ground*=.93+.15*shine;
  vec3 sunset=mix(ground*vec3(.74,.39,.51),vec3(.95,.391,.27),d*d*.91);
  sunset+=rockSnow*vec3(.29,.13,.015)+vec3(1.,.44,.16)*glow(length((p-sun)*vec2(aspect,1.)),10.)*.48;
  ground=mix(mix(ground*vec3(.12,.2,.34),ground,day),sunset,dusk);
  ground=mix(ground,vec3(.12,.19,.27)*(.27+mist+light),storm*.92);
  ground+=flash*vec3(.48,.58,.92)*(.28+light*.5+d*.41);
  return ground;
}
vec4 relief(vec2 p){
  float x=(p.x-.5)*min(aspect/1.55,1.)+.5;
  return texture(mountains,vec2(x,(shore-p.y)/.397));
}
vec3 lake(vec2 p){
  float h=max(.0001,p.y-shore);
  float dist=1./(h+.032);
  vec2 q=vec2((p.x-.5)*aspect*dist*11.,dist*5.8);
  float wave=noise(q+vec2(t*.45,t*.76))*.48 + noise(q*2.13-vec2(t*.64,t*.71))*.27
    + noise(q*4.6+vec2(t,t*.37))*.16+noise(q*9.2-t*.87)*.09;
  float slope=(wave-.5)*(1.+storm*.51);
  float rough=smoothstep(.0,.028,h);
  vec2 reflection=vec2(p.x+slope*h*.68,shore-abs(h*1.49+slope*rough*.52));
  vec4 m=relief(reflection);
  vec3 c=mix(atmosphere(clamp(reflection.y,.0,.54)),land(m,reflection),step(.001,m.a));
  vec3 deep=mix(vec3(.009,.044,.115),vec3(.004,.236,.418),day);
  deep=mix(deep,vec3(.19,.081,.18),dusk);
  c=mix(deep,c,clamp(.57-h*.91+slope*.54,.12,.81));
  c+=vec3(.0,.124,.19)*(day*(1.-dusk)*(1.-storm));
  c*=.91+slope*.87;
  float dx=(p.x-mix(moon.x,sun.x,clamp(day+dusk,0.,1.)))*aspect;
  float gleam=exp(-sq(dx/(.125+h*.42)));
  float glint=smoothstep(.235,.32,slope+gleam*.15);
  float power=(1.-cover*.92)*(1.-fog)*(1.-snow);
  vec3 color=mix(vec3(.78,.9,1.),vec3(1.,.58,.24),dusk);
  c+=color*power*(gleam*.22+glint*(.025+gleam*1.6))*(.64+.41*day);
  c+=vec3(.4,.51,.77)*flash*(.24+glint+glow(p.x-strike,9.));
  return c;
}
void main(){
  vec3 c;
  if(uv.y>=shore)c=lake(uv);
  else{
    vec4 mat=relief(uv);
    c=mat.a>.011 ? land(mat,uv) : sky(uv);
  }
  float mist=clamp(fog+snow*.46,0.,1.);
  if(mist>.001){
    float veil=fbm(vec2(uv.x*aspect*3.2-drift*.03,uv.y*12.+.4));
    float density=clamp(.95-abs(uv.y-.44)*1.49+(veil-.47)*.65,.08,1.);
    vec3 haze=mix(vec3(.58,.68,.745),vec3(.86,.92,.95),veil);
    c=mix(c,haze,mist*density);
  }
  float shade=clamp(cover+snow+fog,0.,1.);
  float upper=(1.-smoothstep(.0,.24,uv.y))*shade;
  float leftShade=(1.-smoothstep(.21,.70+.29*(1.-smoothstep(.44,1.15,aspect)),uv.x))*(1.-smoothstep(.44,.60,uv.y));
  c=mix(c,vec3(.017,.104,.216),.26*upper+leftShade*(.08+.17*shade));
  c+=.009*(hash(gl_FragCoord.xy)-.5);
  result=vec4(c,1.);
}
