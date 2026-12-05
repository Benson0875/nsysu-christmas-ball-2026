// Project a rotating spherical wire cage around a fixed horizontal axle.
const canvas = document.querySelector('canvas');
const pen = canvas.getContext('2d');
let angle = 0;
let frame = 0;
function paintMachine() {
  pen.clearRect(0, 0, 720, 480);
  const project = (x, y, z) => [326 + x + z * .27, 210 + y - z * .12 + x * .09];
  function wire(points, color, width) {
    pen.beginPath();
    points.forEach(([x,y], i) => i ? pen.lineTo(x,y) : pen.moveTo(x,y));
    pen.strokeStyle = color;
    pen.lineWidth = width;
    pen.lineJoin = pen.lineCap = 'round';
    pen.stroke();
  }
  wire([[143,192],[86,378],[370,419],[451,216],[514,382],[370,419]], '#c8b898', 10);
  wire([[86,378],[216,349],[514,382]], '#897f69', 7);
  function hoop(point) {
    const points = Array.from({length:91}, (_,i) => project(...point(i*Math.PI/45)));
    wire(points, '#121710', 6);
    wire(points, '#9f9d85', 2);
  }
  for (let i=0;i<17;i++) {
    const x = (i%6-2.5)*36;
    const phase = i*2.4 + angle;
    const y = Math.floor(i/6)*32 + 31 - Math.abs(Math.sin(phase))*25;
    const [cx,cy] = project(x + Math.sin(phase)*10, y, Math.cos(phase)*36);
    pen.beginPath(); pen.arc(cx,cy,16,0,Math.PI*2);
    pen.fillStyle = ['#ebc868','#c6655f','#f2e9ca'][i%3]; pen.fill();
  }
  for (let i=1;i<10;i++) {
    const t = i*Math.PI/10;
    hoop(a => [162*Math.cos(t),140*Math.sin(t)*Math.cos(a),140*Math.sin(t)*Math.sin(a)]);
  }
  for (let i=0;i<9;i++) {
    const t = angle+i*Math.PI/9;
    hoop(a => [162*Math.cos(a),140*Math.sin(a)*Math.cos(t),140*Math.sin(a)*Math.sin(t)]);
  }
  const tip = project(212,50*Math.cos(angle),50*Math.sin(angle));
  wire([project(162,0,0),project(212,0,0),tip], '#bbb29c', 9);
  wire([tip,[tip[0]+45,tip[1]+5]], '#db9a60', 17);
}
function spinMachine(on) {
  cancelAnimationFrame(frame);
  if (!on || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let previous = performance.now();
  function turn(now) {
    angle += (now-previous)*.003;
    previous = now;
    paintMachine();
    frame = requestAnimationFrame(turn);
  }
  frame = requestAnimationFrame(turn);
}
paintMachine();
