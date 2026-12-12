/**
 * Milky Way Galaxy Animated Canvas Background
 * Features:
 * - Pre-baked procedural spiral Milky Way galaxy (spiral arms, golden core,
 *   nebula knots, dark dust lanes) that slowly rotates and fades on scroll
 * - 3-depth-layer parallax starfield with gentle twinkling
 * - Occasional random shooting stars / meteors
 * - Subtle mouse-move parallax (desktop) and scroll parallax (all devices)
 * - Automatic pause on hidden tab (visibilitychange)
 * - Static single-frame fallback when prefers-reduced-motion is enabled
 */
(function () {
    'use strict';

    const canvas = document.getElementById('galaxy-canvas');
    if (!canvas) return;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');

    let prefersReducedMotion = reducedMotionQuery.matches;
    let isDesktopPointer = finePointerQuery.matches;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let isMobile = false;
    let isLowPower = false;

    // Pre-baked offscreen Milky Way sprite for high FPS
    let galaxySprite = null;
    let galaxySpriteSize = 0;
    let galaxyAngle = -0.32;

    // Multi-layer starfield & shooting stars
    let stars = [];
    let meteors = [];
    let nextMeteorAt = 0;

    // Smooth parallax state
    let scrollY = window.scrollY || 0;
    let targetMouseX = 0;
    let targetMouseY = 0;
    let currentMouseX = 0;
    let currentMouseY = 0;

    // Animation lifecycle
    let rafId = null;
    let isHidden = document.hidden;
    let lastTimestamp = 0;

    // Star palette reflecting authentic Milky Way stellar classes
    const STAR_COLORS = [
        { r: 248, g: 250, b: 252 }, // Star white
        { r: 191, g: 219, b: 254 }, // Blue-white O/B star
        { r: 196, g: 181, b: 253 }, // Soft nebula violet
        { r: 254, g: 240, b: 138 }, // Warm gold G/K star
        { r: 165, g: 243, b: 252 }, // Pale cyan
        { r: 245, g: 208, b: 254 }  // Soft cosmic rose
    ];

    /**
     * Build a pre-rendered spiral Milky Way galaxy on an offscreen canvas.
     * Baking once on init/resize keeps per-frame rendering extremely fast.
     */
    function buildGalaxySprite(size) {
        const off = document.createElement('canvas');
        off.width = size;
        off.height = size;
        const g = off.getContext('2d');
        const cx = size / 2;
        const cy = size / 2;
        const maxR = size * 0.46;

        // 1. Outer violet-indigo galactic halo
        const outerHalo = g.createRadialGradient(cx, cy, maxR * 0.04, cx, cy, maxR);
        outerHalo.addColorStop(0, 'rgba(254, 243, 199, 0.42)');
        outerHalo.addColorStop(0.18, 'rgba(251, 191, 36, 0.24)');
        outerHalo.addColorStop(0.38, 'rgba(139, 92, 246, 0.16)');
        outerHalo.addColorStop(0.68, 'rgba(56, 189, 248, 0.07)');
        outerHalo.addColorStop(1, 'rgba(4, 3, 15, 0)');
        g.fillStyle = outerHalo;
        g.beginPath();
        g.arc(cx, cy, maxR, 0, Math.PI * 2);
        g.fill();

        // 2. Logarithmic spiral arms with ionized nebula clouds
        const armCount = 4;
        const armSteps = isLowPower ? 55 : 85;
        for (let arm = 0; arm < armCount; arm++) {
            const armOffset = (arm / armCount) * Math.PI * 2;
            const isMajorArm = arm % 2 === 0;

            for (let i = 3; i < armSteps; i++) {
                const t = i / armSteps;
                const radius = t * maxR * (isMajorArm ? 0.98 : 0.84);
                const spiralTheta = armOffset + t * 4.4;
                const px = cx + Math.cos(spiralTheta) * radius;
                const py = cy + Math.sin(spiralTheta) * radius;

                const cloudR = (1 - t * 0.52) * (size * (isMajorArm ? 0.072 : 0.052));
                const grad = g.createRadialGradient(px, py, 0, px, py, cloudR);

                if (t < 0.28) {
                    grad.addColorStop(0, 'rgba(253, 224, 71, 0.13)');
                    grad.addColorStop(0.55, 'rgba(192, 132, 252, 0.06)');
                } else if (arm % 2 === 0) {
                    grad.addColorStop(0, 'rgba(139, 92, 246, 0.11)');
                    grad.addColorStop(0.55, 'rgba(56, 189, 248, 0.045)');
                } else {
                    grad.addColorStop(0, 'rgba(217, 70, 239, 0.085)');
                    grad.addColorStop(0.55, 'rgba(45, 212, 191, 0.035)');
                }
                grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

                g.fillStyle = grad;
                g.beginPath();
                g.arc(px, py, cloudR, 0, Math.PI * 2);
                g.fill();
            }
        }

        // 3. Subtle dark cosmic dust lanes hugging the inner edge of major arms
        g.save();
        g.globalCompositeOperation = 'source-atop';
        for (let arm = 0; arm < 2; arm++) {
            const armOffset = (arm / 2) * Math.PI * 2 - 0.18;
            for (let i = 6; i < 42; i++) {
                const t = i / 42;
                const radius = t * maxR * 0.85;
                const theta = armOffset + t * 4.3;
                const px = cx + Math.cos(theta) * radius;
                const py = cy + Math.sin(theta) * radius;
                const dustR = (1 - t * 0.4) * (size * 0.034);
                const dustGrad = g.createRadialGradient(px, py, 0, px, py, dustR);
                dustGrad.addColorStop(0, 'rgba(4, 3, 15, 0.32)');
                dustGrad.addColorStop(1, 'rgba(4, 3, 15, 0)');
                g.fillStyle = dustGrad;
                g.beginPath();
                g.arc(px, py, dustR, 0, Math.PI * 2);
                g.fill();
            }
        }
        g.restore();

        // 4. Thousands of tightly clustered spiral-arm stars & H-II knots
        const clusterCount = isLowPower ? 1200 : 2200;
        for (let i = 0; i < clusterCount; i++) {
            const arm = i % armCount;
            const armOffset = (arm / armCount) * Math.PI * 2;
            const t = Math.pow(Math.random(), 0.72);
            const radius = t * maxR * 0.96;
            const spread = (0.14 + t * 0.62) * (Math.random() - 0.5) * 1.45;
            const theta = armOffset + t * 4.4 + spread;

            const sx = cx + Math.cos(theta) * radius + (Math.random() - 0.5) * (size * 0.025);
            const sy = cy + Math.sin(theta) * radius + (Math.random() - 0.5) * (size * 0.025);

            const starSize = Math.random() < 0.08 ? 1.7 + Math.random() * 1.1 : 0.55 + Math.random() * 0.95;
            const alpha = (1 - t * 0.62) * (0.28 + Math.random() * 0.62);

            let color;
            if (t < 0.22) {
                color = '254, 240, 138'; // Warm golden core stars
            } else if (Math.random() < 0.12) {
                color = '232, 121, 249'; // Magenta H-II star-forming knot
            } else if (Math.random() < 0.35) {
                color = '125, 211, 252'; // Hot blue-cyan spiral arm star
            } else {
                color = '241, 245, 249'; // Star white
            }

            g.fillStyle = `rgba(${color}, ${alpha.toFixed(3)})`;
            g.beginPath();
            g.arc(sx, sy, starSize, 0, Math.PI * 2);
            g.fill();
        }

        // 5. Luminous warm amber-gold galactic core bulge
        const coreGrad = g.createRadialGradient(cx, cy, 0, cx, cy, maxR * 0.26);
        coreGrad.addColorStop(0, 'rgba(255, 251, 235, 0.95)');
        coreGrad.addColorStop(0.22, 'rgba(253, 230, 138, 0.72)');
        coreGrad.addColorStop(0.5, 'rgba(245, 158, 11, 0.28)');
        coreGrad.addColorStop(0.78, 'rgba(168, 85, 247, 0.1)');
        coreGrad.addColorStop(1, 'rgba(4, 3, 15, 0)');
        g.fillStyle = coreGrad;
        g.beginPath();
        g.arc(cx, cy, maxR * 0.26, 0, Math.PI * 2);
        g.fill();

        return off;
    }

    /**
     * Populate 3 depth layers of stars across the viewport.
     */
    function buildStars() {
        const total = isMobile || isLowPower ? 120 : 260;
        stars = [];

        for (let i = 0; i < total; i++) {
            // Distribute across 3 depth layers: 0 (far 55%), 1 (mid 32%), 2 (near 13%)
            const roll = Math.random();
            const layer = roll < 0.55 ? 0 : roll < 0.87 ? 1 : 2;
            const color = STAR_COLORS[Math.floor(Math.random() * STAR_COLORS.length)];

            const radius =
                layer === 0 ? 0.5 + Math.random() * 0.65 :
                layer === 1 ? 0.9 + Math.random() * 0.9 :
                1.35 + Math.random() * 1.15;

            stars.push({
                x: Math.random() * width,
                y: Math.random() * height,
                layer: layer,
                radius: radius,
                baseAlpha: layer === 0 ? 0.3 + Math.random() * 0.4 : 0.5 + Math.random() * 0.48,
                twinkleSpeed: 0.6 + Math.random() * 1.9,
                twinklePhase: Math.random() * Math.PI * 2,
                color: color,
                hasFlare: layer === 2 && Math.random() < 0.35
            });
        }
    }

    /**
     * Spawn an occasional shooting star / meteor across the upper sky.
     */
    function spawnMeteor(now) {
        const startX = width * (0.15 + Math.random() * 0.85);
        const startY = height * (0.04 + Math.random() * 0.42);
        const angle = Math.PI * (0.68 + Math.random() * 0.18); // Diagonal down-left
        const speed = (isMobile ? 480 : 680) + Math.random() * 340;

        meteors.push({
            x: startX,
            y: startY,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            length: 85 + Math.random() * 95,
            life: 0,
            maxLife: 0.65 + Math.random() * 0.55,
            hue: Math.random() < 0.35 ? '251, 191, 36' : '125, 211, 252'
        });

        nextMeteorAt = now + 4200 + Math.random() * 5200;
    }

    /**
     * Resize canvas with capped DPR and rebuild viewport-dependent layers.
     */
    function resize() {
        width = window.innerWidth;
        height = window.innerHeight;
        isMobile = width < 768;
        isLowPower = isMobile || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
        dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);

        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const targetSprite = isMobile ? 540 : Math.min(980, Math.max(720, Math.round(Math.max(width, height) * 0.72)));
        if (!galaxySprite || Math.abs(targetSprite - galaxySpriteSize) > 120) {
            galaxySpriteSize = targetSprite;
            galaxySprite = buildGalaxySprite(galaxySpriteSize);
        }

        buildStars();
        renderFrame(performance.now(), 0);
    }

    /**
     * Draw one complete frame: spiral galaxy, parallax stars, and meteors.
     */
    function renderFrame(now, dtSeconds) {
        ctx.clearRect(0, 0, width, height);

        // Ease mouse parallax smoothly on desktop
        if (isDesktopPointer && !prefersReducedMotion) {
            currentMouseX += (targetMouseX - currentMouseX) * 0.05;
            currentMouseY += (targetMouseY - currentMouseY) * 0.05;
        }

        // 1. Slowly rotating Milky Way spiral behind the hero, fading gently on scroll
        if (galaxySprite) {
            const heroHeight = Math.max(height, 640);
            const scrollProgress = Math.min(1.3, scrollY / (heroHeight * 1.15));
            const galaxyAlpha = Math.max(0.14, 0.88 - scrollProgress * 0.64);

            if (!prefersReducedMotion) {
                galaxyAngle += dtSeconds * 0.022;
            }

            const gx = width * (isMobile ? 0.5 : 0.58) + currentMouseX * 22;
            const gy = height * (isMobile ? 0.36 : 0.46) - scrollY * 0.12 + currentMouseY * 14;

            ctx.save();
            ctx.globalAlpha = galaxyAlpha;
            ctx.translate(gx, gy);
            ctx.rotate(-0.26);         // Galactic plane inclination
            ctx.scale(1.18, 0.54);     // Elliptical disk perspective
            ctx.rotate(galaxyAngle);   // Slow spiral rotation
            ctx.drawImage(
                galaxySprite,
                -galaxySpriteSize / 2,
                -galaxySpriteSize / 2,
                galaxySpriteSize,
                galaxySpriteSize
            );
            ctx.restore();
        }

        // 2. Three-layer twinkling parallax starfield
        const timeSec = now * 0.001;
        const scrollFactors = [0.03, 0.075, 0.14];
        const mouseFactors = [6, 15, 28];

        for (let i = 0; i < stars.length; i++) {
            const s = stars[i];
            const sf = scrollFactors[s.layer];
            const mf = mouseFactors[s.layer];

            let sx = (s.x + currentMouseX * mf) % width;
            let sy = (s.y - scrollY * sf + currentMouseY * mf) % height;
            if (sx < 0) sx += width;
            if (sy < 0) sy += height;

            const twinkle = prefersReducedMotion
                ? 1
                : 0.65 + 0.35 * Math.sin(timeSec * s.twinkleSpeed + s.twinklePhase);
            const alpha = Math.min(1, s.baseAlpha * twinkle);
            const { r, g, b } = s.color;

            ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(sx, sy, s.radius, 0, Math.PI * 2);
            ctx.fill();

            // Subtle cross-flare on select foreground stars
            if (s.hasFlare && alpha > 0.65) {
                const flareLen = s.radius * 4.2;
                ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${(alpha * 0.35).toFixed(3)})`;
                ctx.lineWidth = 0.7;
                ctx.beginPath();
                ctx.moveTo(sx - flareLen, sy);
                ctx.lineTo(sx + flareLen, sy);
                ctx.moveTo(sx, sy - flareLen);
                ctx.lineTo(sx, sy + flareLen);
                ctx.stroke();
            }
        }

        // 3. Occasional shooting stars / meteors (disabled under reduced motion)
        if (!prefersReducedMotion) {
            if (now >= nextMeteorAt && meteors.length < 2) {
                spawnMeteor(now);
            }

            for (let i = meteors.length - 1; i >= 0; i--) {
                const m = meteors[i];
                m.life += dtSeconds;
                if (m.life >= m.maxLife) {
                    meteors.splice(i, 1);
                    continue;
                }

                m.x += m.vx * dtSeconds;
                m.y += m.vy * dtSeconds;

                const progress = m.life / m.maxLife;
                const fade = progress < 0.2 ? progress / 0.2 : 1 - (progress - 0.2) / 0.8;
                const speedMag = Math.hypot(m.vx, m.vy) || 1;
                const tailX = m.x - (m.vx / speedMag) * m.length;
                const tailY = m.y - (m.vy / speedMag) * m.length;

                const grad = ctx.createLinearGradient(m.x, m.y, tailX, tailY);
                grad.addColorStop(0, `rgba(255, 255, 255, ${(fade * 0.95).toFixed(3)})`);
                grad.addColorStop(0.28, `rgba(${m.hue}, ${(fade * 0.65).toFixed(3)})`);
                grad.addColorStop(1, `rgba(${m.hue}, 0)`);

                ctx.strokeStyle = grad;
                ctx.lineWidth = 1.8;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(m.x, m.y);
                ctx.lineTo(tailX, tailY);
                ctx.stroke();

                // Bright meteor head
                ctx.fillStyle = `rgba(255, 255, 255, ${(fade * 0.95).toFixed(3)})`;
                ctx.beginPath();
                ctx.arc(m.x, m.y, 1.9, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    }

    function loop(now) {
        if (isHidden || prefersReducedMotion) {
            rafId = null;
            return;
        }
        const dt = lastTimestamp ? Math.min(0.05, (now - lastTimestamp) / 1000) : 0.016;
        lastTimestamp = now;
        renderFrame(now, dt);
        rafId = window.requestAnimationFrame(loop);
    }

    function startAnimation() {
        if (prefersReducedMotion || isHidden || rafId !== null) return;
        lastTimestamp = performance.now();
        nextMeteorAt = lastTimestamp + 2800 + Math.random() * 3500;
        rafId = window.requestAnimationFrame(loop);
    }

    function stopAnimation() {
        if (rafId !== null) {
            window.cancelAnimationFrame(rafId);
            rafId = null;
        }
    }

    // Event listeners
    let resizeTimer = null;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(resize, 160);
    }, { passive: true });

    window.addEventListener('scroll', () => {
        scrollY = window.scrollY || 0;
        if (prefersReducedMotion) {
            renderFrame(performance.now(), 0);
        }
    }, { passive: true });

    window.addEventListener('pointermove', (e) => {
        if (!isDesktopPointer || prefersReducedMotion) return;
        targetMouseX = (e.clientX / Math.max(1, width) - 0.5) * 2;
        targetMouseY = (e.clientY / Math.max(1, height) - 0.5) * 2;
    }, { passive: true });

    document.addEventListener('visibilitychange', () => {
        isHidden = document.hidden;
        if (isHidden) {
            stopAnimation();
        } else {
            startAnimation();
        }
    });

    const handleMotionChange = (e) => {
        prefersReducedMotion = e.matches;
        if (prefersReducedMotion) {
            stopAnimation();
            meteors = [];
            renderFrame(performance.now(), 0);
        } else {
            startAnimation();
        }
    };

    if (reducedMotionQuery.addEventListener) {
        reducedMotionQuery.addEventListener('change', handleMotionChange);
    }

    if (finePointerQuery.addEventListener) {
        finePointerQuery.addEventListener('change', (e) => {
            isDesktopPointer = e.matches;
        });
    }

    // Initialize
    resize();
    if (!prefersReducedMotion) {
        startAnimation();
    }
})();
