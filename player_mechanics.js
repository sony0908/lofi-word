/** Framework-agnostic first-person controller extracted from reina-roja/index.html. */
const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
const lerp = (a, b, t) => a + (b - a) * t;

export const DEFAULT_PLAYER_CONFIG = Object.freeze({
  eyeHeight: 1.7, gravity: 18, jumpVelocity: 6.0, collisionRadius: .35,
  walkSpeed: 5.2, runSpeed: 10.6, reverseSpeed: 3.2, strafeSpeed: 3.35,
  keyTurnSpeed: 2.2, mouseSensitivity: .0023, minPitch: -1.35, maxPitch: 1.35,
  fovLandscape: 1.12, fovPortrait: 1.35, runFovBoost: .085, near: .15, far: 1400,
});

/**
 * getFloor(x,z) and isSolid(x,z,radius) are injected world/collision services.
 * camera is optional; it can be a Three-like camera (position.set, lookAt) or ignored.
 */
export function createPlayerMechanics({ scene = null, camera = null, domElement = null, config = {}, getFloor = () => 0, isSolid = () => false } = {}) {
  const cfg = { ...DEFAULT_PLAYER_CONFIG, ...config };
  const state = { x:0, y:0, z:0, vy:0, yaw:0, pitch:0, bob:0, bobAmp:0, runFactor:0, strafeTilt:0, landDip:0, swayX:0, swayY:0 };
  const keys = new Set();
  const stick = { x:0, y:0 };
  let attached = false;
  const onKeyDown = e => { const key = e.key.toLowerCase(); if (['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift',' '].includes(key)) { keys.add(key); if (key.startsWith('arrow') || key === ' ') e.preventDefault(); } };
  const onKeyUp = e => keys.delete(e.key.toLowerCase());
  const onMove = e => { if (!domElement || document.pointerLockElement === domElement) look(e.movementX, e.movementY); };
  function attachInput() { if (attached || !domElement) return; window.addEventListener('keydown', onKeyDown); window.addEventListener('keyup', onKeyUp); window.addEventListener('blur', clearInput); document.addEventListener('mousemove', onMove); attached = true; }
  function detachInput() { if (!attached) return; window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp); window.removeEventListener('blur', clearInput); document.removeEventListener('mousemove', onMove); attached = false; }
  function clearInput() { keys.clear(); stick.x = stick.y = 0; }
  function requestPointerLock() { return domElement?.requestPointerLock?.(); }
  function setStick(x, y) { const length = Math.hypot(x, y), k = length > 1.6 ? 1.6 / length : 1; stick.x = x * k; stick.y = y * k; }
  function look(dx, dy) { state.yaw += dx * .0023; state.pitch = clamp(state.pitch - dy * .0023, cfg.minPitch, cfg.maxPitch); state.swayX = clamp(state.swayX - dx * .00028, -.055, .055); state.swayY = clamp(state.swayY + dy * .00024, -.045, .045); }
  function jump() { if (state.vy === 0) { state.vy = cfg.jumpVelocity; state.y += .5; return true; } return false; }
  function update(dt) {
    let forward = -stick.y, strafe = stick.x;
    if (keys.has('w') || keys.has('arrowup')) forward += 1; if (keys.has('s') || keys.has('arrowdown')) forward -= 1; if (keys.has('d')) strafe += 1; if (keys.has('a')) strafe -= 1;
    if (keys.has('arrowleft')) state.yaw -= dt * cfg.keyTurnSpeed; if (keys.has('arrowright')) state.yaw += dt * cfg.keyTurnSpeed;
    const length = Math.hypot(forward, strafe), wantsRun = (keys.has('shift') || length > 1.3) && forward > .25, onGround = state.vy === 0;
    let movedSpeed = 0;
    if (length > .05) { let vf = clamp(forward,-1,1) * (forward >= 0 ? (wantsRun ? cfg.runSpeed : cfg.walkSpeed) : cfg.reverseSpeed), vs = clamp(strafe,-1,1) * cfg.strafeSpeed; const magnitude=Math.hypot(vf,vs), cap=Math.max(Math.abs(vf),Math.abs(vs)); if (magnitude > cap && magnitude > .001) { const k=cap/magnitude; vf*=k; vs*=k; } const sin=Math.sin(state.yaw), cos=Math.cos(state.yaw), dx=(sin*vf+cos*vs)*dt, dz=(-cos*vf+sin*vs)*dt, oldX=state.x, oldZ=state.z, stuck=isSolid(state.x,state.z,cfg.collisionRadius); if (stuck || !isSolid(state.x+dx,state.z,cfg.collisionRadius)) state.x+=dx; if (stuck || !isSolid(state.x,state.z+dz,cfg.collisionRadius)) state.z+=dz; movedSpeed=Math.hypot(state.x-oldX,state.z-oldZ)/Math.max(dt,.001); }
    const moving=movedSpeed>.35&&onGround, running=moving&&wantsRun&&movedSpeed>6.2;
    state.runFactor=lerp(state.runFactor,running?1:0,Math.min(1,dt*7.5)); state.bobAmp=lerp(state.bobAmp,moving?(running?1:clamp(movedSpeed/5.2,.35,.74)):0,Math.min(1,dt*10));
    if (moving) state.bob += dt*(running?7.2:4.7)*clamp(movedSpeed/(running?9.2:4.6),.65,1.35);
    state.strafeTilt=lerp(state.strafeTilt,clamp(-strafe,-1,1)*.026,Math.min(1,dt*9)); state.swayX=lerp(state.swayX,0,Math.min(1,dt*10)); state.swayY=lerp(state.swayY,0,Math.min(1,dt*10)); state.landDip=lerp(state.landDip,0,Math.min(1,dt*11));
    const previousVy=state.vy, floor=getFloor(state.x,state.z); state.vy-=cfg.gravity*dt; state.y+=state.vy*dt; if (state.y<=floor || state.vy<=0&&state.y-floor<.45) { if (previousVy<-3.5) state.landDip=Math.min(.18,-previousVy*.015); state.y=floor; state.vy=0; }
    return { movedSpeed, moving, running, state };
  }
  function getCameraPose(aspect = 16/9) { const cy=Math.cos(state.yaw), sy=Math.sin(state.yaw), cp=Math.cos(state.pitch), sp=Math.sin(state.pitch), forward=[sy*cp,sp,-cy*cp], r0=[cy,0,sy], u0=[-sy*sp,cp,cy*sp], amp=state.bobAmp, bobY=Math.sin(state.bob*2)*(.044+state.runFactor*.068)*amp-state.landDip, bobX=Math.cos(state.bob)*(.028+state.runFactor*.048)*amp, roll=state.strafeTilt+Math.cos(state.bob)*(.008+state.runFactor*.015)*amp, cr=Math.cos(roll), sr=Math.sin(roll), right=[r0[0]*cr+u0[0]*sr,r0[1]*cr+u0[1]*sr,r0[2]*cr+u0[2]*sr], up=[u0[0]*cr-r0[0]*sr,u0[1]*cr-r0[1]*sr,u0[2]*cr-r0[2]*sr], eye=[state.x+right[0]*bobX,state.y+cfg.eyeHeight+bobY,state.z+right[2]*bobX], fov=(aspect<1?cfg.fovPortrait:cfg.fovLandscape)+state.runFactor*cfg.runFovBoost; return { eye, forward, right, up, roll, fov, near:cfg.near, far:cfg.far }; }
  function applyCamera(aspect) { const pose=getCameraPose(aspect); if (camera) { if (camera.position?.set) camera.position.set(...pose.eye); else camera.position=pose.eye; camera.fov=pose.fov*180/Math.PI; camera.near=pose.near; camera.far=pose.far; if (camera.lookAt) camera.lookAt(pose.eye[0]+pose.forward[0],pose.eye[1]+pose.forward[1],pose.eye[2]+pose.forward[2]); if (camera.updateProjectionMatrix) camera.updateProjectionMatrix(); } return pose; }
  function getViewmodelSway() { const amp=state.bobAmp; return { x:Math.cos(state.bob)*(.022+state.runFactor*.036)*amp+state.swayX, y:-Math.abs(Math.sin(state.bob))*(.028+state.runFactor*.042)*amp-state.landDip*.35+state.swayY, runTilt:state.runFactor*.22 }; }
  return { scene, camera, domElement, config:cfg, state, keys, stick, attachInput, detachInput, clearInput, requestPointerLock, setStick, look, jump, update, getCameraPose, applyCamera, getViewmodelSway };
}


