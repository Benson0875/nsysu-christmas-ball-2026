// Project a rotating spherical wire cage around a fixed horizontal axle.
const canvas = document.querySelector('canvas');
const pen = canvas.getContext('2d');
let angle = 0;
let frame = 0;
let parked = [];
let parkedCount = 0;
const perShelf = 8;

function placeOnShelf(index) {
  return {x:920 - (index % perShelf)*51, y:366 + Math.floor(index/perShelf)*52};
}

function paintBall(number, x, y, rotation) {
  pen.save();
  pen.translate(x,y);
  const fill = pen.createRadialGradient(-8,-10,2,0,0,24);
  fill.addColorStop(0,'#fffdf0');
  fill.addColorStop(.7,'#f4d491');
  fill.addColorStop(1,'#ad8044');
  pen.fillStyle = fill;
  pen.beginPath(); pen.arc(0,0,24,0,2*Math.PI); pen.fill();
  pen.rotate(rotation);
  pen.fillStyle = '#1b2639';
  pen.font = 'bold 18px system-ui';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillText(number,0,1,42);
  pen.restore();
}

function showParked(numbers) {
  if (parkedCount === numbers.length && (!numbers.length || parked === numbers)) return;
  parked = numbers;
  parkedCount = numbers.length;
  const height = Math.max(450, placeOnShelf(numbers.length).y + 42);
  if (canvas.height !== height) canvas.height = height;
  paintMachine();
}
function paintMachine(number, progress = 0) {
  pen.clearRect(0, 0, canvas.width, canvas.height);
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
    const y = Math.floor(i/6)*27 + 27 - Math.abs(Math.sin(phase))*57;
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
  wire([[143,192],project(-162,0,0)], "#b7a885", 9);
  const tip = project(212,50*Math.cos(angle),50*Math.sin(angle));
  wire([project(162,0,0),project(212,0,0),tip], '#bbb29c', 9);
  wire([tip,[tip[0]+45,tip[1]+5]], '#db9a60', 17);
  // Each shelf fills from the far end toward the chute.
  wire([[420,306],[445,331],[534,390]], '#493926', 12);
  wire([[420,302],[445,327],[534,386]], '#e1bc7d', 4);
  const lastShelf = Math.floor(Math.max(0, parked.length - (number == null ? 1 : 0))/perShelf);
  for (let row = 0; row <= lastShelf; row++) {
    const y = 390 + row*52;
    wire([[532,y],[943,y],[950,y-12]], '#a48554', 5);
  }
  parked.forEach((ball,index) => {
    const {x,y} = placeOnShelf(index);
    paintBall(ball,x,y,0);
  });
  if (number == null || progress < .1) return;
  const target = placeOnShelf(parked.length);
  const t = Math.min(1, (progress-.1)/.8);
  let x, y;
  if (t < .4) {
    const down = t/.4;
    x = 417 + 117*down;
    y = 278 + (target.y-278)*down;
  } else {
    const along = (t-.4)/.6;
    x = 534 + (target.x-534)*along;
    y = target.y;
  }
  paintBall(number,x,y,(t-1)*Math.PI*4);
}
function stopMachine() {
  cancelAnimationFrame(frame);
  paintMachine();
}
function rollMachine(number) {
  cancelAnimationFrame(frame);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const start = performance.now();
  const initialAngle = angle;
  function turn(now) {
    const progress = Math.min(1, (now-start)/1000);
    angle = initialAngle + progress*3;
    paintMachine(number, progress);
    if (progress < 1) frame = requestAnimationFrame(turn);
  }
  frame = requestAnimationFrame(turn);
}
paintMachine();
