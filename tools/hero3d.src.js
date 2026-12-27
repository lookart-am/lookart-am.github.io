// Look Art — the hero eye. Source of js/hero3d.js. Build: npm i three@0.188.0 esbuild && npx esbuild tools/hero3d.src.js --bundle --format=iife --minify --outfile=js/hero3d.js
import * as T from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const NAVY = 0x081A25, TEAL = 0x78CCD0;
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const seg = (t, a, b) => cl((t - a) / (b - a));
const out = (x) => 1 - Math.pow(1 - x, 4), back = (x) => 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2;
const FOV = 24, K = 1 / (2 * Math.tan(FOV * Math.PI / 360));

// the L half of the mark, centred on the mark's own centre (46.3 units tall); the A is the same shape turned half a turn
function half() {
    const s = new T.Shape(), c = 23.15;
    s.moveTo(14.71 - c, 20.27 - c); s.lineTo(14.71 - c, 38.94 - c);
    s.bezierCurveTo(14.71 - c, 43 - c, 11.42 - c, 23.15, 7.36 - c, 23.15);
    s.lineTo(-c, c); s.lineTo(-c, -c); s.lineTo(14.71 - c, -c);
    s.bezierCurveTo(22.84 - c, -c, 29.42 - c, 6.59 - c, 29.42 - c, 14.71 - c);
    s.lineTo(20.26 - c, 14.71 - c); s.bezierCurveTo(17.2 - c, 14.71 - c, 14.71 - c, 17.2 - c, 14.71 - c, 20.27 - c);
    return s;
}
function solid(depth, color, o) {
    const g = new T.ExtrudeGeometry(half(), { depth: depth, bevelEnabled: true, bevelThickness: .35, bevelSize: .3, bevelOffset: -.3, bevelSegments: 4, curveSegments: 40 });
    g.translate(0, 0, -depth);
    const m = new T.Mesh(g, new T.MeshPhysicalMaterial(Object.assign({ color, roughness: .5, specularIntensity: .4, clearcoat: .2, clearcoatRoughness: .35, envMapIntensity: .6 }, o)));
    m.castShadow = m.receiveShadow = true; return m;
}
function glowMap() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    [[0, .9], [.25, .4], [.55, .1], [1, 0]].forEach(([p, a]) => g.addColorStop(p, 'rgba(255,255,255,' + a + ')'));
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c);
}

/* ------------------------------------------------------------------ 1. the eye */
function eye(S, env) {
    S.background = new T.Color(NAVY); S.environment = env; S.environmentIntensity = .08;
    S.add(new T.HemisphereLight(0xd8fbff, 0x2a5a68, .6));
    const key = new T.DirectionalLight(0xffffff, 2.25); key.position.set(-45, 60, 70); S.add(key);
    const rim = new T.DirectionalLight(0x9ff6fa, 1.1); rim.position.set(70, 40, 20); S.add(rim);
    const G = new T.Group(); S.add(G);
    const L = solid(14, TEAL), A = solid(14, TEAL); A.rotation.z = Math.PI; G.add(L, A);
    const P = new T.Group(); P.position.z = -3; G.add(P);
    const ball = new T.Mesh(new T.CircleGeometry(4.5, 72), new T.MeshBasicMaterial({ color: 0xffffff })); P.add(ball);
    const map = glowMap();
    const halo = new T.Sprite(new T.SpriteMaterial({ map, color: 0x8fe6ea, transparent: true, opacity: .5, blending: T.AdditiveBlending, depthWrite: false })); halo.scale.set(30, 30, 1); halo.position.z = -.5; P.add(halo);
    const lamp = new T.PointLight(0xeafbf6, 340, 60, 1.55); lamp.position.z = 5; P.add(lamp);

    let bx = 0, by = 0, look = [0, 0], auto = 1.6, blinks = [], next = 3.4, wide = 0, big = 1;
    return {
        blink(t) { if (!blinks.length) blinks.push(t); },
        frame(t, dt, m) {
            // open: the two halves arrive, then the eye wakes up
            const inn = out(seg(t, .05, 1.15)), wake = back(seg(t, 1.0, 1.4)), off = 20 * (1 - inn);
            L.position.set(-off, -off * .4, 0); A.position.set(off, off * .4, 0);
            key.intensity = 2.25 * mix(.25, 1, seg(t, .9, 1.4)); rim.intensity = 1.1 * inn;

            // where to look
            if (m.active) { look = [m.x, m.y]; auto = t + 2.5; }
            else if (t > auto) { const a = Math.random() * 6.283, r = Math.random() < .3 ? 0 : 1; look = [Math.cos(a) * r, Math.sin(a) * r * .8]; auto = t + 1.1 + Math.random() * 1.9; }
            const d = Math.hypot(look[0], look[1]) || 1, r = Math.min(1, d);
            const tx = look[0] / d * r * 2.9, ty = look[1] / d * r * 2.7, e = 1 - Math.exp(-dt * (m.active ? 9 : 14));
            bx += (tx - bx) * e; by += (ty - by) * e;
            P.position.x = bx; P.position.y = by;

            // blink
            if (t > next) { blinks.push(t); if (Math.random() < .28) blinks.push(t + .3); next = t + 2.6 + Math.random() * 3.6; }
            blinks = blinks.filter(b => t < b + .26);
            let lid = 1; blinks.forEach(b => { if (t > b) lid = Math.min(lid, Math.abs(Math.cos((t - b) / .26 * Math.PI))); });
            wide += ((m.hot ? 1 : 0) - wide) * (1 - Math.exp(-dt * 8));
            const s = Math.max(.001, wake) * (1 + wide * .16);
            ball.scale.set(s * (1 + (1 - lid) * .08), Math.max(.001, s * Math.max(.05, lid)), 1);
            const on = cl(wake) * (.35 + .65 * lid);
            lamp.intensity = 340 * on; halo.material.opacity = .5 * on;

            G.rotation.y = mix(-.75, -.1, inn) + bx * .045; G.rotation.x = mix(.3, .07, inn) - by * .04 + m.scroll * .5;
            G.position.y = Math.sin(t * .8) * .35;
        }
    };
}

function heroScene(host) {
    const R = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    const cv = R.domElement; cv.className = 'hero3d'; cv.setAttribute('aria-hidden', 'true');
    const pm = new T.PMREMGenerator(R), env = pm.fromScene(new RoomEnvironment(), .04).texture;
    const S = new T.Scene(), cam = new T.PerspectiveCamera(FOV, 1, 1, 2000), act = eye(S, env);
    host.prepend(cv);

    const slot = host.querySelector('.hero-visual'); let low = false, cx = 0, cy = 0, w = 0, h = 0;
    function size() {
        const a = host.getBoundingClientRect(), b = slot.getBoundingClientRect(); w = a.width; h = a.height;
        R.setPixelRatio(Math.min(devicePixelRatio || 1, low ? 1 : w < 900 ? 1.6 : 1.75)); R.setSize(w, h, false);
        cx = b.left - a.left + b.width / 2; cy = b.top - a.top + b.height / 2;
        const px = Math.min(b.width * .7, b.height * .66);        // the mark's height on screen
        cam.aspect = w / h; cam.position.z = h / (px / 46.3) * K; cam.setViewOffset(w, h, w / 2 - cx, h / 2 - cy, w, h); cam.updateProjectionMatrix();
    }
    const ro = new ResizeObserver(size); ro.observe(host); size();

    const m = { x: 0, y: 0, active: false, hot: false, scroll: 0 }; let idle = 0, now = 0;
    const move = (e) => {
        const r = cv.getBoundingClientRect(), k = Math.min(innerWidth, innerHeight) * .32;
        m.x = cl((e.clientX - r.left - cx) / k, -2, 2); m.y = cl(-(e.clientY - r.top - cy) / k, -2, 2); m.active = true; idle = now + (e.pointerType === 'touch' ? 1.4 : 4);
        m.hot = !!(e.target.closest && e.target.closest('.cta-btn'));
    };
    const tap = (e) => { move(e); act.blink(now); };
    addEventListener('pointermove', move, { passive: true }); addEventListener('pointerdown', tap, { passive: true });
    let seen = true, last = 0, raf = 0, cnt = 0, sum = 0;
    const iob = new IntersectionObserver((e) => { seen = e[e.length - 1].isIntersecting; }); iob.observe(host);
    const step = (dt) => {
        now += dt; if (now > idle) { m.active = false; m.hot = false; }
        const r = host.getBoundingClientRect(); m.scroll = cl(-r.top / r.height); act.frame(now, dt, m); R.render(S, cam);
    };
    const loop = (n) => { raf = requestAnimationFrame(loop); const real = n - last, dt = Math.min(.05, real / 1000 || .016); last = n; if (!seen) return; step(dt);
        // slow device: first lower the resolution, then fall back to the still picture
        if (real < 400 && ++cnt > 20) { sum += real; if (cnt === 80) { const avg = sum / 60; cnt = 0; sum = 0; if (avg > 42) { if (low) { stop(); return; } low = true; size(); } } } };
    raf = requestAnimationFrame(loop);
    const stop = () => { cancelAnimationFrame(raf); removeEventListener('pointermove', move); removeEventListener('pointerdown', tap); ro.disconnect(); iob.disconnect(); env.dispose(); pm.dispose(); R.dispose(); R.forceContextLoss(); cv.remove(); document.documentElement.classList.remove('eye-on'); };
    cv.addEventListener('webglcontextlost', () => { if (cv.isConnected) stop(); });
    stop.step = step; stop.pause = () => cancelAnimationFrame(raf); return stop;
}

const root = document.documentElement, host = document.querySelector('.hero');
if (host && root.classList.contains('eye-on')) {
    try { window.__eye = heroScene(host); root.classList.add('eye-live'); } catch (e) { root.classList.remove('eye-on'); }
}
