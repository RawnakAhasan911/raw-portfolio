/**
 * Milky Way Portfolio — Interactive UI Behavior
 * Features:
 * - Non-blocking galaxy loading screen (auto-dismisses <= 1.5s, skipped under reduced motion)
 * - Sticky glass navbar with scrollspy active-section highlighting
 * - Keyboard-accessible mobile menu
 * - Subtle sequential highlight sweep across the Hero tagline
 * - Progressive-enhancement IntersectionObserver scroll reveals
 * - Desktop-only 3D card tilt + mouse spotlight
 * - Back-to-top cosmic rocket button
 * - Subtle desktop cursor starlight glow
 */
(function () {
    'use strict';

    const root = document.documentElement;
    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');

    /* ----------------------------------------------------------------------
       1. Loading Screen (never blocks content; max ~1.4s; skipped on reduced motion)
       ---------------------------------------------------------------------- */
    const loader = document.getElementById('galaxy-loader');

    function dismissLoader() {
        if (!loader || root.classList.contains('galaxy-loaded')) return;
        root.classList.add('galaxy-loader-fading');
        setTimeout(() => {
            root.classList.add('galaxy-loaded');
            loader.setAttribute('hidden', '');
            if (loader.parentNode) {
                loader.parentNode.removeChild(loader);
            }
        }, 450);
    }

    if (loader) {
        if (reducedMotionQuery.matches) {
            root.classList.add('galaxy-loaded');
            loader.setAttribute('hidden', '');
            loader.remove();
        } else {
            // Dismiss promptly once DOM is interactive so heavy hero assets never block paint
            const dismissDelayMs = 380;
            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', () => setTimeout(dismissLoader, dismissDelayMs), { once: true });
            } else {
                setTimeout(dismissLoader, dismissDelayMs);
            }

            // Hard failsafe cap so loader never lingers longer than ~1.2s
            setTimeout(dismissLoader, 1200);
        }
    }

    /* ----------------------------------------------------------------------
       2. Accessible Mobile Navigation Menu
       ---------------------------------------------------------------------- */
    const menuBtn = document.getElementById('mobile-menu-button');
    const mobileMenu = document.getElementById('mobile-menu');
    const iconOpen = menuBtn ? menuBtn.querySelector('[data-icon-open]') : null;
    const iconClose = menuBtn ? menuBtn.querySelector('[data-icon-close]') : null;

    function setMobileMenu(open) {
        if (!menuBtn || !mobileMenu) return;
        mobileMenu.classList.toggle('hidden', !open);
        menuBtn.setAttribute('aria-expanded', String(open));
        if (iconOpen && iconClose) {
            iconOpen.classList.toggle('hidden', open);
            iconClose.classList.toggle('hidden', !open);
        }
    }

    if (menuBtn && mobileMenu) {
        menuBtn.addEventListener('click', () => {
            const isOpen = menuBtn.getAttribute('aria-expanded') === 'true';
            setMobileMenu(!isOpen);
        });

        mobileMenu.querySelectorAll('a').forEach((link) => {
            link.addEventListener('click', () => setMobileMenu(false));
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && menuBtn.getAttribute('aria-expanded') === 'true') {
                setMobileMenu(false);
                menuBtn.focus();
            }
        });

        document.addEventListener('click', (e) => {
            if (
                menuBtn.getAttribute('aria-expanded') === 'true' &&
                !mobileMenu.contains(e.target) &&
                !menuBtn.contains(e.target)
            ) {
                setMobileMenu(false);
            }
        });
    }

    /* ----------------------------------------------------------------------
       3. Sticky Navbar Scroll Effect & Active-Section Scrollspy
       ---------------------------------------------------------------------- */
    const navbar = document.getElementById('main-nav');
    const navLinks = Array.from(document.querySelectorAll('.nav-link[href^="#"], .mobile-nav-link[href^="#"]'));
    const sectionIds = ['home', 'about', 'projects', 'skills', 'experience', 'achievements', 'writings'];
    const sections = sectionIds
        .map((id) => document.getElementById(id))
        .filter(Boolean);

    function setActiveSection(activeId) {
        navLinks.forEach((link) => {
            const isMatch = link.getAttribute('href') === `#${activeId}`;
            link.classList.toggle('active', isMatch);
            if (isMatch) {
                link.setAttribute('aria-current', 'location');
            } else {
                link.removeAttribute('aria-current');
            }
        });
    }

    function updateScrollState() {
        const y = window.scrollY || 0;
        if (navbar) {
            navbar.classList.toggle('nav-scrolled', y > 24);
        }

        // Determine current active section based on scroll position
        const offset = 180;
        let currentId = sectionIds[0];
        for (let i = 0; i < sections.length; i++) {
            const rect = sections[i].getBoundingClientRect();
            if (rect.top <= offset) {
                currentId = sections[i].id;
            }
        }
        // Highlight last nav section if scrolled to very bottom of page
        if (window.innerHeight + y >= document.documentElement.scrollHeight - 24 && sections.length) {
            currentId = sections[sections.length - 1].id;
        }
        setActiveSection(currentId);

        // Reveal any items currently in or above the viewport (protects fast jumps & anchor clicks)
        revealVisibleItems();

        // Toggle back-to-top button visibility
        if (backToTopBtn) {
            backToTopBtn.classList.toggle('is-visible', y > 320);
        }
    }

    const backToTopBtn = document.getElementById('back-to-top');
    if (backToTopBtn) {
        backToTopBtn.addEventListener('click', () => {
            window.scrollTo({
                top: 0,
                behavior: reducedMotionQuery.matches ? 'auto' : 'smooth'
            });
        });
    }

    let scrollTicking = false;
    window.addEventListener('scroll', () => {
        if (!scrollTicking) {
            scrollTicking = true;
            window.requestAnimationFrame(() => {
                updateScrollState();
                scrollTicking = false;
            });
        }
    }, { passive: true });

    /* ----------------------------------------------------------------------
       4. Hero Tagline Sequential Starlight Pulse (DOM text stays 100% intact)
       ---------------------------------------------------------------------- */
    const taglineSegments = Array.from(document.querySelectorAll('.tagline-segment'));
    if (taglineSegments.length > 0 && !reducedMotionQuery.matches) {
        let activeIdx = 0;
        const pulseSegment = () => {
            taglineSegments.forEach((el, idx) => {
                el.classList.toggle('is-lit', idx === activeIdx);
            });
            activeIdx = (activeIdx + 1) % taglineSegments.length;
        };
        pulseSegment();
        setInterval(pulseSegment, 2200);
    }

    /* ----------------------------------------------------------------------
       5. Project Details Toggle Button (Project 6 — Algae Bio-Reactor)
       ---------------------------------------------------------------------- */
    document.querySelectorAll('.project-toggle-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            const targetId = btn.getAttribute('aria-controls');
            const details = targetId ? document.getElementById(targetId) : btn.nextElementSibling;
            if (!details) return;
            const isHidden = details.classList.toggle('hidden');
            btn.setAttribute('aria-expanded', String(!isHidden));
        });
    });

    /* ----------------------------------------------------------------------
       6. Scroll Reveal Animations via IntersectionObserver + Scroll Failsafe
       ---------------------------------------------------------------------- */
    const revealItems = Array.from(document.querySelectorAll('.reveal-item'));
    let revealObserver = null;

    function revealVisibleItems() {
        if (!revealItems.length) return;
        const thresholdY = window.innerHeight + 80;
        for (let i = 0; i < revealItems.length; i++) {
            const item = revealItems[i];
            if (item.classList.contains('is-revealed')) continue;
            const rect = item.getBoundingClientRect();
            if (rect.top <= thresholdY) {
                item.classList.add('is-revealed');
                if (revealObserver) revealObserver.unobserve(item);
            }
        }
    }

    if (revealItems.length > 0 && 'IntersectionObserver' in window && !reducedMotionQuery.matches) {
        root.classList.add('reveal-armed');

        revealObserver = new IntersectionObserver(
            (entries, observer) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('is-revealed');
                        observer.unobserve(entry.target);
                    }
                });
            },
            {
                threshold: 0.01,
                rootMargin: '100px 0px 100px 0px'
            }
        );

        revealItems.forEach((item) => {
            const rect = item.getBoundingClientRect();
            if (rect.top <= window.innerHeight + 80) {
                item.classList.add('is-revealed');
            } else {
                revealObserver.observe(item);
            }
        });
    }

    updateScrollState();

    /* ----------------------------------------------------------------------
       7. Desktop-Only Subtle 3D Card Tilt & Radial Spotlight
       ---------------------------------------------------------------------- */
    if (finePointerQuery.matches && !reducedMotionQuery.matches) {
        const tiltCards = document.querySelectorAll('[data-tilt]');
        tiltCards.forEach((card) => {
            let framePending = false;
            let lastEvent = null;

            const applyTilt = () => {
                framePending = false;
                if (!lastEvent) return;
                const rect = card.getBoundingClientRect();
                const x = lastEvent.clientX - rect.left;
                const y = lastEvent.clientY - rect.top;
                const px = x / rect.width;
                const py = y / rect.height;

                const rotateY = (px - 0.5) * 6;
                const rotateX = (0.5 - py) * 6;

                card.style.setProperty('--mouse-x', `${x.toFixed(1)}px`);
                card.style.setProperty('--mouse-y', `${y.toFixed(1)}px`);
                card.style.transform = `perspective(900px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateY(-4px)`;
            };

            card.addEventListener('pointermove', (e) => {
                if (e.pointerType !== 'mouse') return;
                lastEvent = e;
                if (!framePending) {
                    framePending = true;
                    window.requestAnimationFrame(applyTilt);
                }
            });

            card.addEventListener('pointerleave', () => {
                lastEvent = null;
                card.style.transform = '';
            });
        });
    }

    /* ----------------------------------------------------------------------
       8. Subtle Glowing Cursor Trail (Desktop Fine Pointer Only)
       ---------------------------------------------------------------------- */
    const cursorGlow = document.getElementById('cursor-glow');
    if (cursorGlow && finePointerQuery.matches && !reducedMotionQuery.matches) {
        let glowFrame = false;
        let gx = -999;
        let gy = -999;

        window.addEventListener('pointermove', (e) => {
            if (e.pointerType !== 'mouse') return;
            gx = e.clientX - 140;
            gy = e.clientY - 140;
            if (!glowFrame) {
                glowFrame = true;
                window.requestAnimationFrame(() => {
                    cursorGlow.classList.add('is-active');
                    cursorGlow.style.transform = `translate3d(${gx}px, ${gy}px, 0)`;
                    glowFrame = false;
                });
            }
        }, { passive: true });

        document.addEventListener('pointerleave', () => {
            cursorGlow.classList.remove('is-active');
        });
    }
})();
