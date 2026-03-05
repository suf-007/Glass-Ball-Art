import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.158/build/three.module.js";

//////////////////////////////////////////////////////
// BASIC SETUP
//////////////////////////////////////////////////////

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const renderer = new THREE.WebGLRenderer({ antialias: true });
document.body.appendChild(renderer.domElement);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

//////////////////////////////////////////////////////
// STATE
//////////////////////////////////////////////////////

let citySelected = false;
let activeMinTemp = -30;
let activeMaxTemp = 50;
let liveWeatherTemp = null;
let isDragging = false;

//////////////////////////////////////////////////////
// UNIFORMS
//////////////////////////////////////////////////////

const uniforms = {
  u_time: { value: 0 },
  u_resolution: { value: new THREE.Vector2() },
  u_weatherColor: { value: new THREE.Color(1,1,1) },
  u_targetColor: { value: new THREE.Color(1,1,1) }
};

//////////////////////////////////////////////////////
// FULLSCREEN QUAD
//////////////////////////////////////////////////////

const geometry = new THREE.PlaneGeometry(2, 2);

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: `
    void main(){
      gl_Position = vec4(position,1.0);
    }
  `,
  fragmentShader: `
precision highp float;

uniform float u_time;
uniform vec2 u_resolution;
uniform vec3 u_weatherColor;

void main(){

    float i=0.0, d=0.0, s, sd, n;
    float t=u_time;
    float m=1.0, l;

    vec3 p, k;
    vec3 r = vec3(u_resolution,1.0);

    mat2 R = mat2(cos(sin(t/2.)*.785 + vec4(0.0,33.0,11.0,0.0)));

    vec4 O = vec4(0.0);

    for(; i++<100.0;){

        p = vec3((gl_FragCoord.xy+gl_FragCoord.xy-r.xy)/r.y, d-14.0);

        l = length(p.xy-vec2(.2+sin(t)/4.,.3+sin(t+t)/6.));

        p.xy*=d;

        if(abs(p.x)>6.0) break;

        p.xz *= R;

        if(p.y < -6.3){
            p.y = -p.y-9.0;
            m = .5;
        }

        k=p;
        p*=.5;

        for(n=.01;n<1.0;n+=n){
            p.y += .9 + abs(dot(sin(p.x + 2.0*t + p/n), .2+p-p )) * n;
        }

        sd = mix(
            sin(length(ceil(k*8.0).x + k)),
            mix(sin(length(p)-.2),l,.3-l),
            smoothstep(5.5,6.0,p.y)
        );

        d += s = .012 + .08 * abs(max(sd,length(k)-5.0) - i/150.0);

        // ORIGINAL GEMMARIUM COLOR
        vec4 gemColor =
            sin(vec4(1.0,2.0,3.0,1.0)+i*.5)*1.5/s
            + vec4(1.0,2.0,3.0,1.0)*.04/l;

        O += max(gemColor,-length(k*k));
    }

    // Original tonemap
            O = tanh(O*O/8e5)*m;

            // Preserve crystal brightness
            vec3 gem = O.rgb;

            // Extract luminance
            float lum = dot(gem, vec3(0.299,0.587,0.114));

            // Temperature color only affects light energy
            vec3 tempInfluence = normalize(u_weatherColor + 0.001);

            // Sharper blending
            vec3 finalColor = mix(
                gem,                        // original vibrant gem
                tempInfluence * lum * 2.0,  // sharp temperature energy
                0.7                        // influence strength
            );

            gl_FragColor = vec4(finalColor,1.0);
}
`
});

scene.add(new THREE.Mesh(geometry, material));

//////////////////////////////////////////////////////
// ANIMATION
//////////////////////////////////////////////////////

const clock = new THREE.Clock();

function animate(){
  requestAnimationFrame(animate);

  uniforms.u_time.value = clock.getElapsedTime();
  uniforms.u_resolution.value.set(
    renderer.domElement.width,
    renderer.domElement.height
  );

  if(citySelected){
    uniforms.u_weatherColor.value.lerp(
      uniforms.u_targetColor.value,
      0.05
    );
  } else {
    uniforms.u_weatherColor.value.set(1,1,1);
  }

  renderer.render(scene, camera);
}
animate();

////////////////////////////////////////////////////////
// TEMPERATURE COLOR
////////////////////////////////////////////////////////

function getTemperatureColor(temp){
  if (temp <= -30) return new THREE.Color("#970397");
  else if (temp <= -25) return new THREE.Color("#8b3b92");
  else if (temp <= -20) return new THREE.Color("#d04cd0");
  else if (temp <= -15) return new THREE.Color("#020096");
  else if (temp <= -10) return new THREE.Color("#5766db");
  else if (temp <= 0)  return new THREE.Color("#2784da");
  else if (temp <= 5)  return new THREE.Color("#fcfc75");
  else if (temp <= 10) return new THREE.Color("#fcff51");
  else if (temp <= 15) return new THREE.Color("#ffff00");
  else if (temp <= 20) return new THREE.Color("#fdc945");
  else if (temp <= 25) return new THREE.Color("#dd9c4c");
  else if (temp <= 30) return new THREE.Color("#ffa600");
  else if (temp <= 35) return new THREE.Color("#ff6a00");
  else if (temp <= 40) return new THREE.Color("#ff6262");
  else if (temp <= 45) return new THREE.Color("#d31f1f");
  else return new THREE.Color("#ab0404");
}

////////////////////////////////////////////////////////
// CITY RANGES
////////////////////////////////////////////////////////

const cityTempRanges = {
  Dubai:{min:5,max:45}, Bangalore:{min:12,max:38},
  London:{min:-5,max:32}, Oslo:{min:-15,max:30},
  Tokyo:{min:0,max:36}, NewYork:{min:-15,max:35}
};

////////////////////////////////////////////////////////
// RAMP + SLIDER
////////////////////////////////////////////////////////

const ramp = document.getElementById("rampContainer");
const rampBar = document.getElementById("rampBar");
const handle = document.getElementById("rampHandle");
const bubble = document.getElementById("rampValue");
const minLabel = document.getElementById("minLabel");
const maxLabel = document.getElementById("maxLabel");

function updateRampGradient(){
  const steps = 40;
  let parts = [];

  for(let i=0;i<=steps;i++){
    const percent = i/steps;
    const temp = activeMinTemp + percent*(activeMaxTemp-activeMinTemp);
    const color = getTemperatureColor(temp);
    parts.push(`${color.getStyle()} ${percent*100}%`);
  }

  rampBar.style.background =
    `linear-gradient(to right, ${parts.join(",")})`;

  minLabel.innerText = activeMinTemp + "°C";
  maxLabel.innerText = activeMaxTemp + "°C";
}

function setSliderFromTemp(temp){
  const rect = ramp.getBoundingClientRect();
  const percent = (temp-activeMinTemp)/(activeMaxTemp-activeMinTemp);
  const x = percent*rect.width;

  handle.style.left = x+"px";
  bubble.style.left = x+"px";
  bubble.innerText = `${Math.round(temp)}°C`;
  bubble.classList.add("show");
}

function updateFromPosition(clientX){
  const rect = ramp.getBoundingClientRect();
  let x = clientX-rect.left;
  x = Math.max(0,Math.min(rect.width,x));

  const percent = x/rect.width;
  const temp = activeMinTemp + percent*(activeMaxTemp-activeMinTemp);

  handle.style.left = x+"px";
  bubble.style.left = x+"px";
  bubble.innerText = `${Math.round(temp)}°C`;
  bubble.classList.add("show");

  citySelected = true;
  uniforms.u_targetColor.value.copy(getTemperatureColor(temp));
}

function snapBackToLiveTemp(){
  if(liveWeatherTemp!==null){
    setSliderFromTemp(liveWeatherTemp);
    uniforms.u_targetColor.value.copy(
      getTemperatureColor(liveWeatherTemp)
    );
  }
}

updateRampGradient();

ramp.addEventListener("mousedown",e=>{
  isDragging=true;
  updateFromPosition(e.clientX);
});

window.addEventListener("mousemove",e=>{
  if(isDragging) updateFromPosition(e.clientX);
});

window.addEventListener("mouseup",()=>{
  if(isDragging){
    isDragging=false;
    snapBackToLiveTemp();
  }
});


////////////////////////////////////////////////////////
// DESKTOP EVENTS
////////////////////////////////////////////////////////

ramp.addEventListener("mousedown", e=>{
  isDragging = true;
  updateFromPosition(e.clientX);
});

window.addEventListener("mousemove", e=>{
  if(isDragging) updateFromPosition(e.clientX);
});

window.addEventListener("mouseup", ()=>{
  if(isDragging){
    isDragging = false;
    snapBackToLiveTemp();
  }
});

////////////////////////////////////////////////////////
// MOBILE TOUCH EVENTS
////////////////////////////////////////////////////////

ramp.addEventListener("touchstart", e=>{
  isDragging = true;
  updateFromPosition(e.touches[0].clientX);
});

window.addEventListener("touchmove", e=>{
  if(isDragging){
    updateFromPosition(e.touches[0].clientX);
    e.preventDefault(); // 🔥 prevents page scrolling
  }
}, { passive: false });

window.addEventListener("touchend", ()=>{
  if(isDragging){
    isDragging = false;
    snapBackToLiveTemp();
  }
});


////////////////////////////////////////////////////////
// WEATHER FETCH
////////////////////////////////////////////////////////

const API_KEY = "454dd264be6d45a8bdb40341262502";
const citySelect = document.getElementById("citySelect");
const tempDisplay = document.getElementById("tempDisplay");

async function fetchWeather(city){

  if(city===""){
    citySelected=false;
    uniforms.u_targetColor.value.set(1,1,1);
    tempDisplay.innerText="Temperature: -- °C";
    return;
  }

  if(cityTempRanges[city]){
    activeMinTemp = cityTempRanges[city].min;
    activeMaxTemp = cityTempRanges[city].max;
    updateRampGradient();
  }

  try{
    const response = await fetch(
      `https://api.weatherapi.com/v1/current.json?key=${API_KEY}&q=${city}`
    );
    const data = await response.json();
    if(data.error) return;

    const temp = data.current.temp_c;
    liveWeatherTemp = temp;

    tempDisplay.innerText=`Temperature: ${temp} °C`;

    citySelected=true;
    uniforms.u_targetColor.value.copy(
      getTemperatureColor(temp)
    );

    setSliderFromTemp(temp);

  }catch(e){
    console.log(e);
  }
}

citySelect.addEventListener("change",e=>{
  fetchWeather(e.target.value);
});

////////////////////////////////////////////////////////
// RESIZE
////////////////////////////////////////////////////////

window.addEventListener("resize",()=>{
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth/window.innerHeight;
  camera.updateProjectionMatrix();
});