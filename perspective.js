/**
 * Rectify a flat reference and TWO endpoints on the same plane.
 * Input is six [x,y] points in original image pixels. Go around the card,
 * starting along a long edge, clockwise or counterclockwise. For rounded
 * corners use the virtual intersection of straight edges.
 *
 * Output length and sensitivity in inches, or null on a rejected fit.
 * Sensitivity measures local numerical fragility, NOT total error.
 * Six points cannot reveal a wrong object, depth differences, lens distortion,
 * a bent fish, the correct legal endpoints, or systematic marking errors.
 * Guardrails are conservative engineering choices, not field calibration.
 */
function perspectiveEstimate(points, longIn, shortIn) {
  const reject = warning => ({length:null, warning, sensitivity:null});
  if (![longIn,shortIn].every(v=>Number.isFinite(v) && v>0) || longIn<shortIn)
    return reject('Check reference dimensions. Enter the longer side first.');
  if (!Array.isArray(points) || points.length!==6 || !Array.from(points).every(
    p=>Array.isArray(p) && p.length===2 && Number.isFinite(p[0]) && Number.isFinite(p[1])))
    return reject('Mark four corners, the closed jaw and the tail endpoint.');
  const sub = (p,q)=>[p[0]-q[0],p[1]-q[1]];
  const cross = (p,q)=>p[0]*q[1]-p[1]*q[0];
  const norm = p=>Math.hypot(...p);
  const edges = points.slice(0,4).map((p,i)=>sub(points[(i+1)%4],p));
  const lengths = edges.map(norm);
  if (Math.min(...lengths)<32 || !Number.isFinite(Math.max(...lengths)))
    return reject('The reference is too small. Use a larger rectangle or move closer.');
  const turns = edges.map((p,i)=>cross(p,edges[(i+1)%4])/lengths[i]/lengths[(i+1)%4]);
  if (!turns.every(v=>v*turns[0]>0))
    return reject('Mark the corners in order around the edge. Avoid crossing diagonals.');
  if (turns.some(v=>Math.abs(v)<0.62))
    return reject('The rectangle looks too skewed. Check the corners or retake from above.');
  const [a,b,c,d] = lengths;
  const aspect = (a+c)/(b+d);
  if (longIn/shortIn>1.15 && aspect<=1)
    return reject('Start with a long edge, then tap the two remaining corners in order.');
  const stretch = aspect/(longIn/shortIn);
  if (stretch<0.65 || stretch>1/0.65 || Math.max(a/c,c/a,b/d,d/b)>1.65)
    return reject('Check the object size and corners. Shoot closer to straight down.');
  if (norm(sub(points[4],points[5]))<24)
    return reject('The fish endpoints are too close. Recheck the jaw and tail.');

  // Translate the origin to A and normalize lengths to improve conditioning.
  // In the resulting plane, the unit square projects to A,B,C,D by
  // P = ((1+g) B u + (1+h) D v) / (1+g u + h v).
  // Solve g,h using C. Invert each point in basis B,D using cross products.
  function fit(pts) {
    const scale = Math.max(...lengths);
    const [,B,C,D,J,T] = pts.map(p=>sub(p,pts[0]).map(v=>v/scale));
    const L=sub(B,C), R=sub(D,C), rhs=sub(sub(C,B),D);
    const det=cross(L,R), basis=cross(B,D);
    if (Math.min(Math.abs(det),Math.abs(basis))<1e-6) return null;
    const g=cross(rhs,R)/det, h=cross(L,rhs)/det;
    if (Math.min(1+g,1+h,1+g+h)<0.30) return null;
    function unproject(p) {
      const u=cross(p,D)/basis/(1+g), v=cross(B,p)/basis/(1+h);
      const z=1-g*u-h*v;
      // Reject near horizons and extreme depth extrapolation.
      if (!(z>0.40 && z<2.5)) return null;
      return [longIn*u/z,shortIn*v/z];
    }
    const j=unproject(J), t=unproject(T);
    if (!j || !t) return null;
    const length=norm(sub(j,t));
    return Number.isFinite(length) && length>0 ? {length,j,t} : null;
  }
  const base=fit(points);
  if(!base) return reject('The view stretches too much. Retake directly above the fish.');
  const {length,j,t}=base;
  const center=[longIn/2,shortIn/2];
  const gap = Math.max(...[j,t].map(p=>norm(sub(p,center))))/longIn;
  // Distance from card center to nearest point on the fish segment.
  const axis=sub(t,j), w=sub(center,j);
  const u=Math.min(1,Math.max(0,(axis[0]*w[0]+axis[1]*w[1])/(length*length)));
  const separation=norm(sub(w,axis.map(v=>v*u)))/longIn;
  if (gap>6.5 || separation>2)
    return reject('Place a larger reference beside the middle of the fish and retake.');
  let sensitivity=0;
  for(let i=0;i<6;i++) for(let k=0;k<2;k++) for(const delta of [-2,2]) {
    const moved=points.map(p=>p.slice());
    moved[i][k]+=delta;
    const test=fit(moved);
    if (!test) return reject('Unstable corners. Use a larger rectangle and shoot from above.');
    sensitivity=Math.max(sensitivity,Math.abs(test.length-length));
  }
  if (sensitivity>length*0.15)
    return reject('Too sensitive to small tap errors. Use a larger reference or refine the corners.');
  const caution = sensitivity>length*0.05 || gap>3.5 || separation>1 || Math.min(...lengths)<65;
  const delta=Math.ceil(sensitivity*10)/10;
  return {
    length, sensitivity,
    warning:(caution?'Rough only. Use a larger reference if possible. ':'')+
      'Moving one mark 2 px changed this by up to '+delta.toFixed(1)+'″ in testing. Actual error may be larger. Verify with a ruler.'
  };
}
if(typeof module!=='undefined' && module.exports) module.exports=perspectiveEstimate;
