/* lasidra.es — Interacciones progresivas y movimiento accesible */
(() => {
  'use strict';

  const root = document.documentElement;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

  if (!reducedMotion.matches) {
    root.classList.add('js-motion');
  }

  /* -----------------------------------------------------------------------
     1. Menú móvil accesible (Escape, retorno de foco, sin foco cuando cerrado)
     ----------------------------------------------------------------------- */
  const menuBtn = document.querySelector('.menu-toggle');
  const mobileMenu = document.getElementById('menu-movil');
  const backdrop = document.getElementById('menu-backdrop');

  if (menuBtn && mobileMenu && backdrop) {
    let closeTimer = null;

    const setMenuOpen = (open, restoreFocus = false) => {
      window.clearTimeout(closeTimer);
      menuBtn.setAttribute('aria-expanded', String(open));
      menuBtn.setAttribute('aria-label', open ? 'Cerrar menú de navegación' : 'Abrir menú de navegación');

      if (open) {
        mobileMenu.hidden = false;
        backdrop.hidden = false;
        // Forzar un fotograma para que la transición de entrada se aplique con suavidad
        window.requestAnimationFrame(() => {
          mobileMenu.classList.add('is-open');
          backdrop.classList.add('is-open');
        });
      } else {
        mobileMenu.classList.remove('is-open');
        backdrop.classList.remove('is-open');
        const delay = reducedMotion.matches ? 150 : 210;
        closeTimer = window.setTimeout(() => {
          mobileMenu.hidden = true;
          backdrop.hidden = true;
        }, delay);
        if (restoreFocus) menuBtn.focus();
      }
    };

    menuBtn.addEventListener('click', () => {
      const isOpen = menuBtn.getAttribute('aria-expanded') === 'true';
      setMenuOpen(!isOpen, isOpen);
    });

    backdrop.addEventListener('click', () => setMenuOpen(false, true));

    mobileMenu.addEventListener('click', (ev) => {
      if (ev.target.closest('a')) setMenuOpen(false, false);
    });

    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && menuBtn.getAttribute('aria-expanded') === 'true') {
        ev.preventDefault();
        setMenuOpen(false, true);
      }
    });

    window.matchMedia('(min-width: 960px)').addEventListener('change', (ev) => {
      if (ev.matches && menuBtn.getAttribute('aria-expanded') === 'true') {
        setMenuOpen(false, false);
      }
    });
  }

  /* -----------------------------------------------------------------------
     2. Titular del hero: entrada palabra a palabra + barrido único de 1,6 s
     ----------------------------------------------------------------------- */
  const heroTitle = document.querySelector('[data-hero-title]');
  if (heroTitle && !reducedMotion.matches) {
    let wordIndex = 0;
    const delays = [0, 52, 108, 168, 224, 286, 342];

    const wrapTextNodes = (node) => {
      const children = Array.from(node.childNodes);
      for (const child of children) {
        if (child.nodeType === Node.TEXT_NODE) {
          const tokens = child.textContent.split(/(\s+)/);
          const frag = document.createDocumentFragment();
          for (const token of tokens) {
            if (!token) continue;
            if (/^\s+$/.test(token)) {
              frag.appendChild(document.createTextNode(token));
            } else {
              const span = document.createElement('span');
              span.className = 'hero-word';
              span.style.setProperty('--w-delay', `${delays[wordIndex] ?? wordIndex * 52}ms`);
              span.textContent = token;
              wordIndex += 1;
              frag.appendChild(span);
            }
          }
          child.replaceWith(frag);
        } else if (child.nodeType === Node.ELEMENT_NODE) {
          child.classList.add('hero-word');
          child.style.setProperty('--w-delay', `${delays[wordIndex] ?? wordIndex * 52}ms`);
          wordIndex += 1;
        }
      }
    };

    wrapTextNodes(heroTitle);

    const lastDelay = delays[Math.max(0, wordIndex - 1)] ?? 350;
    window.setTimeout(() => {
      if (reducedMotion.matches) return;
      heroTitle.classList.add('is-sweeping');
      heroTitle.addEventListener(
        'animationend',
        () => {
          heroTitle.classList.remove('is-sweeping');
        },
        { once: true }
      );
    }, lastDelay + 480);
  }

  /* -----------------------------------------------------------------------
     3. Burbujas del hero: pausadas fuera de pantalla
     ----------------------------------------------------------------------- */
  const heroSection = document.querySelector('.hero');
  if (heroSection && 'IntersectionObserver' in window) {
    const heroObs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          heroSection.classList.toggle('is-offscreen', !entry.isIntersecting);
        }
      },
      { threshold: 0.02 }
    );
    heroObs.observe(heroSection);
  }

  /* -----------------------------------------------------------------------
     4. Barra de progreso de lectura (fallback si el navegador no soporta scroll())
     ----------------------------------------------------------------------- */
  const progressBar = document.querySelector('.progress-bar');
  if (progressBar && !reducedMotion.matches && !CSS.supports('animation-timeline: scroll()')) {
    let ticking = false;
    const updateProgress = () => {
      const doc = document.documentElement;
      const maxScroll = doc.scrollHeight - window.innerHeight;
      const ratio = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
      progressBar.style.transform = `scaleX(${ratio})`;
      ticking = false;
    };
    window.addEventListener(
      'scroll',
      () => {
        if (!ticking) {
          ticking = true;
          window.requestAnimationFrame(updateProgress);
        }
      },
      { passive: true }
    );
    updateProgress();
  }

  /* -----------------------------------------------------------------------
     5. Revelados al scroll (fallback IntersectionObserver con once y -80px)
     ----------------------------------------------------------------------- */
  if (!reducedMotion.matches && !CSS.supports('animation-timeline: view()') && 'IntersectionObserver' in window) {
    root.classList.add('js-io-reveal');
    const revealEls = document.querySelectorAll('.reveal-item, .reveal-plate:not(.hero-plate), .region-tag');
    const revObs = new IntersectionObserver(
      (entries, observer) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            observer.unobserve(entry.target);
          }
        }
      },
      { rootMargin: '0px 0px -80px 0px', threshold: 0.05 }
    );
    revealEls.forEach((el) => revObs.observe(el));
  }

  /* -----------------------------------------------------------------------
     6. Las vidas de la manzana:
        - Escritorio: línea guía SVG que se dibuja con el scroll + bifurcación tras Sidra
          + cambio de ilustración con fundido cruzado y blur suave
        - Móvil: carrusel scroll-snap + botones accesibles Paso anterior / Paso siguiente
        - Teclado y clic en todos los tamaños
     ----------------------------------------------------------------------- */
  const vidasRoot = document.querySelector('[data-vidas]');
  if (vidasRoot) {
    const steps = Array.from(vidasRoot.querySelectorAll('.vida-step'));
    const triggers = Array.from(vidasRoot.querySelectorAll('[data-step-btn]'));
    const plates = Array.from(vidasRoot.querySelectorAll('[data-plate]'));
    const plateDots = Array.from(vidasRoot.querySelectorAll('[data-pdot]'));
    const guideNodes = Array.from(vidasRoot.querySelectorAll('[data-node]'));
    const mNodes = Array.from(vidasRoot.querySelectorAll('[data-mnode]'));
    const listEl = vidasRoot.querySelector('[data-vidas-list]');
    const prevBtn = vidasRoot.querySelector('[data-vidas-prev]');
    const nextBtn = vidasRoot.querySelector('[data-vidas-next]');

    const trunkPath = vidasRoot.querySelector('.guide-trunk');
    const vinagrePath = vidasRoot.querySelector('.guide-branch-vinagre');
    const destiladoPath = vidasRoot.querySelector('.guide-branch-destilado');
    const mLineTrunk = vidasRoot.querySelector('.mguide-line:not(.mguide-vinagre):not(.mguide-destilado)');
    const mLineVin = vidasRoot.querySelector('.mguide-vinagre');
    const mLineDest = vidasRoot.querySelector('.mguide-destilado');

    const desktopMQ = window.matchMedia('(min-width: 960px)');
    let activeStep = 0;
    let manualLockUntil = 0;

    // Inicializar longitudes reales de los trazados SVG para stroke-dashoffset
    const prepPath = (path) => {
      if (!path) return 0;
      const len = path.getTotalLength();
      path.style.strokeDasharray = `${len}`;
      if (!reducedMotion.matches) {
        path.style.strokeDashoffset = `${len}`;
      }
      return len;
    };

    const trunkLen = prepPath(trunkPath);
    const vinagreLen = prepPath(vinagrePath);
    const destiladoLen = prepPath(destiladoPath);

    const drawGuideForStep = (index, scrollProgress = null) => {
      if (reducedMotion.matches) {
        if (trunkPath) trunkPath.style.strokeDashoffset = '0';
        if (vinagrePath) vinagrePath.style.strokeDashoffset = '0';
        if (destiladoPath) destiladoPath.style.strokeDashoffset = '0';
        return;
      }

      if (scrollProgress !== null) {
        // Tronco 0..0.58; bifurcaciones desde Sidra en paralelo y en cascada 0.52..1.0
        const tProg = Math.min(1, Math.max(0, scrollProgress / 0.56));
        const vProg = Math.min(1, Math.max(0, (scrollProgress - 0.52) / 0.28));
        const dProg = Math.min(1, Math.max(0, (scrollProgress - 0.56) / 0.42));
        if (trunkPath) trunkPath.style.strokeDashoffset = `${trunkLen * (1 - tProg)}`;
        if (vinagrePath) vinagrePath.style.strokeDashoffset = `${vinagreLen * (1 - vProg)}`;
        if (destiladoPath) destiladoPath.style.strokeDashoffset = `${destiladoLen * (1 - dProg)}`;
        return;
      }

      // Al pulsar o usar teclado, traza exactamente el recorrido hasta ese paso
      const trunkMap = [0.04, 0.5, 1, 1, 1];
      const vinMap = [0, 0, 0, 1, 0.35];
      const destMap = [0, 0, 0, 0.25, 1];
      if (trunkPath) trunkPath.style.strokeDashoffset = `${trunkLen * (1 - trunkMap[index])}`;
      if (vinagrePath) vinagrePath.style.strokeDashoffset = `${vinagreLen * (1 - vinMap[index])}`;
      if (destiladoPath) destiladoPath.style.strokeDashoffset = `${destiladoLen * (1 - destMap[index])}`;
    };

    const setActiveStep = (index, { scrollCarousel = false, fromScroll = false } = {}) => {
      const clamped = Math.max(0, Math.min(steps.length - 1, index));
      activeStep = clamped;

      steps.forEach((stepEl, i) => {
        stepEl.classList.toggle('is-active', i === clamped);
      });

      triggers.forEach((btn, i) => {
        btn.setAttribute('aria-pressed', String(i === clamped));
      });

      plates.forEach((img, i) => {
        img.classList.toggle('is-visible', i === clamped);
      });

      plateDots.forEach((dot, i) => {
        dot.classList.toggle('is-active', i === clamped);
      });

      // Nodos: 0->1->2 en línea; 3 (vinagre) y 4 (destilado) salen ambos de 2 (sidra)
      const isReached = (nodeIdx) => {
        if (clamped <= 2) return nodeIdx <= clamped;
        if (clamped === 3) return nodeIdx <= 3;
        return nodeIdx <= 2 || nodeIdx === 4;
      };

      guideNodes.forEach((node, i) => {
        node.classList.toggle('is-reached', isReached(i));
        node.classList.toggle('is-current', i === clamped);
      });

      mNodes.forEach((node, i) => {
        node.classList.toggle('is-reached', isReached(i));
        node.classList.toggle('is-current', i === clamped);
      });

      if (mLineTrunk) mLineTrunk.classList.toggle('is-lit', clamped >= 1);
      if (mLineVin) mLineVin.classList.toggle('is-lit', clamped === 3);
      if (mLineDest) mLineDest.classList.toggle('is-lit', clamped === 4);

      if (prevBtn) prevBtn.disabled = clamped === 0;
      if (nextBtn) nextBtn.disabled = clamped === steps.length - 1;

      if (!fromScroll) {
        drawGuideForStep(clamped);
      }

      if (scrollCarousel && !desktopMQ.matches && listEl && steps[clamped]) {
        listEl.scrollTo({
          left: steps[clamped].offsetLeft,
          behavior: reducedMotion.matches ? 'auto' : 'smooth',
        });
      }
    };

    // Clic y teclado en cada paso
    triggers.forEach((btn, index) => {
      btn.addEventListener('click', () => {
        manualLockUntil = Date.now() + 900;
        setActiveStep(index, { scrollCarousel: true });
      });

      btn.addEventListener('keydown', (ev) => {
        if (ev.key === 'ArrowDown' || ev.key === 'ArrowRight') {
          ev.preventDefault();
          manualLockUntil = Date.now() + 900;
          const next = Math.min(steps.length - 1, index + 1);
          setActiveStep(next, { scrollCarousel: true });
          triggers[next].focus();
        } else if (ev.key === 'ArrowUp' || ev.key === 'ArrowLeft') {
          ev.preventDefault();
          manualLockUntil = Date.now() + 900;
          const prev = Math.max(0, index - 1);
          setActiveStep(prev, { scrollCarousel: true });
          triggers[prev].focus();
        } else if (ev.key === 'Home') {
          ev.preventDefault();
          manualLockUntil = Date.now() + 900;
          setActiveStep(0, { scrollCarousel: true });
          triggers[0].focus();
        } else if (ev.key === 'End') {
          ev.preventDefault();
          manualLockUntil = Date.now() + 900;
          setActiveStep(steps.length - 1, { scrollCarousel: true });
          triggers[steps.length - 1].focus();
        }
      });
    });

    // Botones del carrusel móvil
    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        setActiveStep(activeStep - 1, { scrollCarousel: true });
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        setActiveStep(activeStep + 1, { scrollCarousel: true });
      });
    }

    // Sincronizar carrusel móvil cuando el usuario desliza con el dedo
    if (listEl) {
      let snapTimer = null;
      listEl.addEventListener(
        'scroll',
        () => {
          if (desktopMQ.matches) return;
          window.clearTimeout(snapTimer);
          snapTimer = window.setTimeout(() => {
            const width = listEl.clientWidth || 1;
            const idx = Math.round(listEl.scrollLeft / width);
            if (idx !== activeStep) setActiveStep(idx);
          }, 80);
        },
        { passive: true }
      );
    }

    // Seguimiento de scroll en escritorio: dibuja la línea y actualiza la lámina
    let scrollRaf = 0;
    const syncDesktopScroll = () => {
      scrollRaf = 0;
      if (!desktopMQ.matches || reducedMotion.matches) return;
      if (Date.now() < manualLockUntil) return;

      const rect = vidasRoot.getBoundingClientRect();
      const vh = window.innerHeight;
      if (rect.bottom < 0 || rect.top > vh) return;

      const start = vh * 0.58;
      const total = Math.max(1, rect.height - vh * 0.25);
      const progress = Math.min(1, Math.max(0, (start - rect.top) / total));
      drawGuideForStep(activeStep, progress);

      // Elegir el paso más cercano al tercio superior-central de la pantalla
      const anchorY = vh * 0.44;
      let bestIndex = activeStep;
      let bestDist = Infinity;
      steps.forEach((stepEl, i) => {
        const sRect = stepEl.getBoundingClientRect();
        const center = sRect.top + sRect.height / 2;
        const dist = Math.abs(center - anchorY);
        if (dist < bestDist) {
          bestDist = dist;
          bestIndex = i;
        }
      });

      if (bestIndex !== activeStep) {
        setActiveStep(bestIndex, { fromScroll: true });
      }
    };

    window.addEventListener(
      'scroll',
      () => {
        if (!scrollRaf && desktopMQ.matches) {
          scrollRaf = window.requestAnimationFrame(syncDesktopScroll);
        }
      },
      { passive: true }
    );

    setActiveStep(0);
  }

  /* -----------------------------------------------------------------------
     7. Tarjetas de #temas: inclinación máx. 4° mediante muelle en rAF
        Solo puntero fino y sin movimiento reducido. Se detiene al llegar al reposo.
     ----------------------------------------------------------------------- */
  if (finePointer.matches && !reducedMotion.matches) {
    const tiltCards = document.querySelectorAll('[data-tilt]');
    const MAX_DEG = 4;
    const STIFFNESS = 0.14;
    const DAMPING = 0.76;

    tiltCards.forEach((card) => {
      let targetX = 0;
      let targetY = 0;
      let currentX = 0;
      let currentY = 0;
      let velX = 0;
      let velY = 0;
      let rafId = 0;

      const step = () => {
        velX = (velX + (targetX - currentX) * STIFFNESS) * DAMPING;
        velY = (velY + (targetY - currentY) * STIFFNESS) * DAMPING;
        currentX += velX;
        currentY += velY;

        card.style.transform = `perspective(900px) rotateX(${currentX.toFixed(3)}deg) rotateY(${currentY.toFixed(3)}deg)`;

        const atRest =
          Math.abs(targetX - currentX) < 0.01 &&
          Math.abs(targetY - currentY) < 0.01 &&
          Math.abs(velX) < 0.01 &&
          Math.abs(velY) < 0.01;

        if (atRest) {
          rafId = 0;
          if (targetX === 0 && targetY === 0) {
            card.style.transform = '';
          }
        } else {
          rafId = window.requestAnimationFrame(step);
        }
      };

      const startLoop = () => {
        if (!rafId) rafId = window.requestAnimationFrame(step);
      };

      card.addEventListener('pointermove', (ev) => {
        if (ev.pointerType !== 'mouse' || reducedMotion.matches) return;
        const rect = card.getBoundingClientRect();
        const px = (ev.clientX - rect.left) / rect.width - 0.5; // -0.5..0.5
        const py = (ev.clientY - rect.top) / rect.height - 0.5;
        targetX = -py * MAX_DEG * 2;
        targetY = px * MAX_DEG * 2;
        startLoop();
      });

      card.addEventListener('pointerleave', () => {
        targetX = 0;
        targetY = 0;
        startLoop();
      });
    });
  }
})();
