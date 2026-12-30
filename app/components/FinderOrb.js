'use client';

import { useEffect, useRef, useState } from 'react';
import { FiPause, FiPlay } from 'react-icons/fi';
import styles from './FinderOrb.module.css';

const tau = Math.PI * 2;
const { sin, cos } = Math;

// Project rippled latitude loops into a tilted, slowly turning shell.
function draw(ctx, time, x, y, energy, phase) {
    ctx.clearRect(0, 0, 600, 520);
    ctx.save();
    ctx.translate(300 + x * 12, 260 + y * 10);
    const tilt = -.38 + .18 * sin(time * .45) + x * .32;
    const pitch = .42 + .22 * cos(time * .4) + y * .32;
    const cp = cos(pitch), sp = sin(pitch);
    const radius = 167 + 5 * sin(time * 1.25) + energy * 9;
    const success = phase === 'found';
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 254);
    glow.addColorStop(0, '#12194b');
    glow.addColorStop(.56, '#152f834f');
    glow.addColorStop(.72, '#224cff25');
    glow.addColorStop(1, '#224cff00');
    ctx.fillStyle = glow;
    ctx.fillRect(-260,-260,520,520);
    ctx.rotate(tilt);
    ctx.globalCompositeOperation = 'lighter';
    const ink = ctx.createLinearGradient(-165, -85, 140, 120);
    ink.addColorStop(0, success ? '#42ffbe' : '#56eaff');
    ink.addColorStop(.34, '#287bff');
    ink.addColorStop(.59, '#383cff');
    ink.addColorStop(.86, '#9651ff');
    ink.addColorStop(1, '#ff92ed');
    ctx.strokeStyle = ink;

    // A diffuse halo, fine threads and individual bright points share the same geometry.
    for (let i = 0; i <= 82; i++) {
        const latitude = (i / 82 - .5) * 3.08;
        const cl = cos(latitude), sl = sin(latitude);
        const path = new Path2D();
        for (let k = 0; k <= 124; k++) {
            const a = k * tau / 124;
            const pulse = sin(3*a + latitude*4 + time) * .092 + cos(a*2 - latitude*5 - time*.74)*.064;
            const r = radius * (1 + pulse * cl);
            const height = r * (sl + cl * (.17 * sin(2*a + time*.7 + latitude*3) + .08 * cos(a*3-time)));
            const px = r * cl * cos(a);
            const py = height * cp - r * cl * sin(a) * sp;
            if (!k) path.moveTo(px,py);
            else path.lineTo(px,py);
            if ((k*13 + i*7) % 23 === 0) {
                ctx.globalAlpha = .45 + .3 * sin(time*2 + i + k);
                ctx.fillStyle = '#91cfff';
                ctx.fillRect(px,py,1.4,1.4);
            }
        }
        ctx.globalAlpha = .036;
        ctx.lineWidth = 6;
        ctx.stroke(path);
        ctx.globalAlpha = .33 + .16 * sin(i*.13-time) + energy*.08;
        ctx.lineWidth = i%6 === 0 ? 1.55 : .88;
        ctx.stroke(path);
    }
    for (let i = 0; i < 370; i++) {
        const a = i * 2.39996 + time * (.045 + i%7*.006);
        const r = 170 + 82 * (.5 + .5 * sin(i*32.8)) + 8 * cos(time + i);
        const size = i%17 ? 1.25 : 2.4;
        ctx.globalAlpha = .35 + .29 * sin(time*1.7 + i*12);
        ctx.fillStyle = i%3 ? '#659eff' : '#ccadff';
        ctx.fillRect(cos(a)*r*1.07,sin(a)*r*.9,size,size);
    }
    // Satellites trace the perspective of the outer orbit.
    ctx.rotate(-.14 + y*.16);
    for (let i=0;i<3;i++) {
        const a = time * .52 + i * tau/3;
        const major = 265 - i*6, minor = 82 + i*6;
        ctx.globalAlpha = .18;
        ctx.lineWidth = .8;
        ctx.beginPath();
        ctx.ellipse(0,0,major,minor,0,0,tau);
        ctx.stroke();
        const sx = major*cos(a), sy = minor*sin(a);
        const flare = ctx.createRadialGradient(sx,sy,0,sx,sy,16);
        flare.addColorStop(0,'#fff');
        flare.addColorStop(.14,'#a4deff');
        flare.addColorStop(.32,'#507fff88');
        flare.addColorStop(1,'#456cff00');
        ctx.globalAlpha = .86;
        ctx.fillStyle = flare;
        ctx.fillRect(sx-16,sy-16,32,32);
    }
    ctx.restore();
}

export default function FinderOrb({ phase }) {
    const canvas = useRef(null);
    const current = useRef(phase);
    const playback = useRef(null);
    const [paused, setPaused] = useState(false);
    useEffect(() => { current.current = phase; }, [phase]);

    useEffect(() => {
        const node = canvas.current;
        const ctx = node.getContext('2d');
        if (!ctx) return;
        const media = window.matchMedia('(prefers-reduced-motion: reduce)');
        const scale = Math.min(window.devicePixelRatio || 1, 1.6);
        node.width = 600 * scale;
        node.height = 520 * scale;
        ctx.setTransform(scale,0,0,scale,0,0);
        let frame, last = 0, time = .85, visible = false, stopped = false;
        let x = 0, y = 0, tx = 0, ty = 0, energy = 0, burst = 0;

        function animate(now) {
            frame = requestAnimationFrame(animate);
            if (now - last < 32) return;
            const delta = Math.min((now-last)/1000, .05);
            last = now;
            x += (tx-x)*.08;
            y += (ty-y)*.08;
            burst *= .92;
            const activity = current.current === 'thinking' ? 1 : current.current === 'active' ? .32 : 0;
            energy += (Math.max(activity, burst)-energy)*.12;
            time += delta * (.68 + energy*2.5);
            draw(ctx,time,x,y,energy,current.current);
        }
        function schedule() {
            cancelAnimationFrame(frame);
            if (visible && !document.hidden && !stopped && !media.matches) frame = requestAnimationFrame(animate);
        }
        playback.current = pause => {
            stopped = pause;
            schedule();
        };
        function move(event) {
            const rect = node.getBoundingClientRect();
            tx = (event.clientX-rect.left)/rect.width*2-1;
            ty = (event.clientY-rect.top)/rect.height*2-1;
        }
        function leave() { tx = ty = 0; }
        function pulse() { burst = 1; }
        const hero = node.closest('section');
        const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); });
        observer.observe(node);
        node.addEventListener('pointermove', move);
        node.addEventListener('pointerleave', leave);
        hero.addEventListener('input', pulse);
        hero.addEventListener('pointerdown', pulse);
        media.addEventListener('change', schedule);
        document.addEventListener('visibilitychange', schedule);
        draw(ctx,time,0,0,0,current.current);
        return () => {
            cancelAnimationFrame(frame);
            playback.current = null;
            observer.disconnect();
            node.removeEventListener('pointermove', move);
            node.removeEventListener('pointerleave', leave);
            hero.removeEventListener('input', pulse);
            hero.removeEventListener('pointerdown', pulse);
            media.removeEventListener('change', schedule);
            document.removeEventListener('visibilitychange', schedule);
        };
    }, []);

    useEffect(() => { playback.current?.(paused); }, [paused]);

    return <div className={styles.visual}>
        <canvas width="600" height="520" ref={canvas} aria-hidden="true" />
        <button aria-label={paused ? 'Play animation' : 'Pause animation'} onClick={() => setPaused(!paused)}>
            {paused ? <FiPlay /> : <FiPause />}
        </button>
    </div>;
}
