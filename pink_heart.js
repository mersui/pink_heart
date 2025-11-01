// ----- SETTINGS -----
var settings = {
  particles: {
    length: 500,
    duration: 2,
    velocity: 120,
    effect: -0.85,
    size: 16,
  },
};

// ----- rAF POLYFILL -----
(function () {
  var last = 0, v = ["ms","moz","webkit","o"];
  for (var i=0;i<v.length && !window.requestAnimationFrame;++i){
    window.requestAnimationFrame = window[v[i]+"RequestAnimationFrame"];
    window.cancelAnimationFrame = window[v[i]+"CancelAnimationFrame"] || window[v[i]+"CancelRequestAnimationFrame"];
  }
  if (!window.requestAnimationFrame) {
    window.requestAnimationFrame = function(cb){
      var now = Date.now(), t = Math.max(0, 16 - (now - last));
      var id = setTimeout(function(){ cb(now + t); }, t);
      last = now + t; return id;
    };
  }
  if (!window.cancelAnimationFrame) window.cancelAnimationFrame = function(id){ clearTimeout(id); };
})();

// ----- GEOMETRY -----
var Point = (function () {
  function Point(x, y){ this.x = x||0; this.y = y||0; }
  Point.prototype.clone = function(){ return new Point(this.x,this.y); };
  Point.prototype.length = function(L){
    if (L === undefined) return Math.hypot(this.x,this.y);
    this.normalize(); this.x *= L; this.y *= L; return this;
  };
  Point.prototype.normalize = function(){
    var L = this.length(); this.x /= L; this.y /= L; return this;
  };
  return Point;
})();

// ----- PARTICLE -----
var Particle = (function(){
  function Particle(){ this.position=new Point(); this.velocity=new Point(); this.acceleration=new Point(); this.age=0; }
  Particle.prototype.initialize = function(x,y,dx,dy){
    this.position.x=x; this.position.y=y;
    this.velocity.x=dx; this.velocity.y=dy;
    this.acceleration.x=dx*settings.particles.effect;
    this.acceleration.y=dy*settings.particles.effect;
    this.age=0;
  };
  Particle.prototype.update = function(dt){
    this.position.x += this.velocity.x*dt;
    this.position.y += this.velocity.y*dt;
    this.velocity.x += this.acceleration.x*dt;
    this.velocity.y += this.acceleration.y*dt;
    this.age += dt;
  };
  Particle.prototype.draw = function(ctx, img){
    function ease(t){ return (--t)*t*t + 1; }
    var s = img.width * ease(this.age/settings.particles.duration);
    ctx.globalAlpha = 1 - this.age/settings.particles.duration;
    ctx.drawImage(img, this.position.x - s/2, this.position.y - s/2, s, s);
  };
  return Particle;
})();

// ----- PARTICLE POOL -----
var ParticlePool = (function(){
  var arr, firstActive=0, firstFree=0, duration=settings.particles.duration;
  function ParticlePool(n){ arr = new Array(n); for (var i=0;i<n;i++) arr[i]=new Particle(); }
  ParticlePool.prototype.add = function(x,y,dx,dy){
    arr[firstFree].initialize(x,y,dx,dy);
    firstFree = (firstFree+1) % arr.length;
    if (firstFree === firstActive) firstActive = (firstActive+1) % arr.length;
  };
  ParticlePool.prototype.update = function(dt){
    var i;
    if (firstActive < firstFree){ for(i=firstActive;i<firstFree;i++) arr[i].update(dt); }
    else { for(i=firstActive;i<arr.length;i++) arr[i].update(dt); for(i=0;i<firstFree;i++) arr[i].update(dt); }
    while (firstActive !== firstFree && arr[firstActive].age >= duration){
      firstActive = (firstActive+1) % arr.length;
    }
  };
  ParticlePool.prototype.draw = function(ctx,img){
    var i;
    if (firstActive < firstFree){ for(i=firstActive;i<firstFree;i++) arr[i].draw(ctx,img); }
    else { for(i=firstActive;i<arr.length;i++) arr[i].draw(ctx,img); for(i=0;i<firstFree;i++) arr[i].draw(ctx,img); }
  };
  return ParticlePool;
})();

// ----- MAIN -----
(function (canvas) {
  var ctx = canvas.getContext("2d");
  var pool = new ParticlePool(settings.particles.length);
  var rate = settings.particles.length / settings.particles.duration;
  var time, dpr = 1, cssW = 0, cssH = 0;

  function pointOnHeart(t){
    return new Point(
      160*Math.pow(Math.sin(t),3),
      130*Math.cos(t) - 50*Math.cos(2*t) - 20*Math.cos(3*t) - 10*Math.cos(4*t) + 25
    );
  }

  // particle image (sharper gradient)
  var image = (function(){
    var c = document.createElement("canvas"), g = c.getContext("2d");
    c.width = settings.particles.size; c.height = settings.particles.size;
    var r = c.width/2, grad = g.createRadialGradient(r,r,0, r,r,r);
    grad.addColorStop(0.0,"rgba(255,192,203,1)");
    grad.addColorStop(0.35,"rgba(255,192,203,0.85)");
    grad.addColorStop(0.65,"rgba(255,192,203,0.25)");
    grad.addColorStop(1.0,"rgba(255,192,203,0)");
    g.fillStyle = grad; g.beginPath(); g.arc(r,r,r,0,Math.PI*2); g.fill();
    var img = new Image(); img.src = c.toDataURL(); return img;
  })();

  function render(){
    requestAnimationFrame(render);
    var t = Date.now()/1000, dt = t - (time || t); time = t;

    // Temizleme ve çizim CSS pikseli üzerinden (çünkü ctx.scale(dpr,dpr))
    ctx.clearRect(0,0, cssW, cssH);

    var n = rate * dt;
    for (var i=0;i<n;i++){
      var p = pointOnHeart(Math.PI - 2*Math.PI*Math.random());
      var dir = p.clone().length(settings.particles.velocity);
      pool.add(cssW/2 + p.x, cssH/2 - p.y, dir.x, -dir.y); // merkez CSS piksel
    }

    pool.update(dt);
    pool.draw(ctx, image);
  }

  // HiDPI aware resize
  function onResize(){
    dpr = window.devicePixelRatio || 1;
    cssW = window.innerWidth;
    cssH = window.innerHeight;

    canvas.width  = Math.floor(cssW * dpr);
    canvas.height = Math.floor(cssH * dpr);
    canvas.style.width  = cssW + "px";
    canvas.style.height = cssH + "px";

    ctx.setTransform(1,0,0,1,0,0);
    ctx.scale(dpr, dpr);
    if ("imageSmoothingEnabled" in ctx) ctx.imageSmoothingEnabled = false;
  }

  window.onresize = onResize;
  setTimeout(function(){ onResize(); render(); }, 10);
})(document.getElementById("pinkboard"));