/* lasidra.es — Interacciones progresivas y movimiento accesible (Versión 2) */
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

    window.matchMedia('(min-width: 980px)').addEventListener('change', (ev) => {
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
     4. Barra de progreso de lectura (fallback si no hay scroll())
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
    const revealEls = document.querySelectorAll('.reveal-item, .reveal-plate:not(.hero-plate)');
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
     6. Mapa del mundo: aparición escalonada de puntos al entrar en pantalla,
        Gijón primero con un pulso único. Nada en bucle.
     ----------------------------------------------------------------------- */
  const mapaDiptych = document.querySelector('[data-mapa]');
  if (mapaDiptych) {
    if (reducedMotion.matches || !('IntersectionObserver' in window)) {
      mapaDiptych.classList.add('is-map-visible');
    } else {
      const mapObs = new IntersectionObserver(
        (entries, observer) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              mapaDiptych.classList.add('is-map-visible');
              observer.unobserve(mapaDiptych);
            }
          }
        },
        { rootMargin: '0px 0px -70px 0px', threshold: 0.12 }
      );
      mapObs.observe(mapaDiptych);
    }
  }

  /* -----------------------------------------------------------------------
     7. Las vidas de la manzana: esquema real en SVG con bifurcación en Y
        conectando las tarjetas reales + dibujo con scroll + carrusel móvil
     ----------------------------------------------------------------------- */
  const vidasRoot = document.querySelector('[data-vidas]');
  if (vidasRoot) {
    const trackWrap = vidasRoot.querySelector('[data-vidas-track]');
    const guideSvg = vidasRoot.querySelector('.vidas-guide');
    const steps = Array.from(vidasRoot.querySelectorAll('.vida-step'));
    const triggers = Array.from(vidasRoot.querySelectorAll('[data-step-btn]'));
    const plates = Array.from(vidasRoot.querySelectorAll('[data-plate]'));
    const plateDots = Array.from(vidasRoot.querySelectorAll('[data-pdot]'));
    const guideNodes = Array.from(vidasRoot.querySelectorAll('[data-node]'));
    const mNodes = Array.from(vidasRoot.querySelectorAll('[data-mnode]'));
    const listEl = vidasRoot.querySelector('[data-vidas-list]');
    const prevBtn = vidasRoot.querySelector('[data-vidas-prev]');
    const nextBtn = vidasRoot.querySelector('[data-vidas-next]');

    const baseTrunk = vidasRoot.querySelector('[data-base-trunk]');
    const baseVinagre = vidasRoot.querySelector('[data-base-vinagre]');
    const baseDestilado = vidasRoot.querySelector('[data-base-destilado]');
    const trunkPath = vidasRoot.querySelector('.guide-trunk');
    const vinagrePath = vidasRoot.querySelector('.guide-branch-vinagre');
    const destiladoPath = vidasRoot.querySelector('.guide-branch-destilado');

    const mLineTrunk = vidasRoot.querySelector('.mguide-line:not(.mguide-vinagre):not(.mguide-destilado)');
    const mLineVin = vidasRoot.querySelector('.mguide-vinagre');
    const mLineDest = vidasRoot.querySelector('.mguide-destilado');

    const desktopMQ = window.matchMedia('(min-width: 960px)');
    let activeStep = 0;
    let manualLockUntil = 0;
    let trunkLen = 0;
    let vinagreLen = 0;
    let destiladoLen = 0;

    // Obtener posición de un elemento respecto a trackWrap sin verse afectado por transforms
    const relBox = (el) => {
      let x = 0;
      let y = 0;
      let cur = el;
      while (cur && cur !== trackWrap) {
        x += cur.offsetLeft;
        y += cur.offsetTop;
        cur = cur.offsetParent;
      }
      return { x, y, w: el.offsetWidth, h: el.offsetHeight };
    };

    const prepPath = (path) => {
      if (!path) return 0;
      const len = path.getTotalLength();
      path.style.strokeDasharray = `${len}`;
      if (reducedMotion.matches) {
        path.style.strokeDashoffset = '0';
      }
      return len;
    };

    const layoutDesktopSchematic = () => {
      if (!desktopMQ.matches || !trackWrap || !guideSvg || triggers.length < 5) return;
      const w = trackWrap.offsetWidth;
      const h = trackWrap.offsetHeight;
      if (!w || !h) return;

      guideSvg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      guideSvg.setAttribute('width', String(w));
      guideSvg.setAttribute('height', String(h));

      const b0 = relBox(triggers[0]);
      const b1 = relBox(triggers[1]);
      const b2 = relBox(triggers[2]);
      const b3 = relBox(triggers[3]);
      const b4 = relBox(triggers[4]);

      const cxTrunk = Math.round(b0.x + b0.w / 2);
      const y0Top = Math.round(b0.y);
      const y2Bot = Math.round(b2.y + b2.h);
      const yFork = Math.round(y2Bot + (b3.y - y2Bot) * 0.45);

      const cx3 = Math.round(b3.x + b3.w / 2);
      const y3Top = Math.round(b3.y);
      const cx4 = Math.round(b4.x + b4.w / 2);
      const y4Top = Math.round(b4.y);

      const dTrunk = `M${cxTrunk},${y0Top} L${cxTrunk},${y2Bot}`;
      const dVin = `M${cxTrunk},${y2Bot} C${cxTrunk},${yFork} ${cx3},${yFork} ${cx3},${y3Top}`;
      const dDest = `M${cxTrunk},${y2Bot} C${cxTrunk},${yFork} ${cx4},${yFork} ${cx4},${y4Top}`;

      for (const p of [baseTrunk, trunkPath]) if (p) p.setAttribute('d', dTrunk);
      for (const p of [baseVinagre, vinagrePath]) if (p) p.setAttribute('d', dVin);
      for (const p of [baseDestilado, destiladoPath]) if (p) p.setAttribute('d', dDest);

      const nodeCoords = [
        [cxTrunk, y0Top],
        [cxTrunk, Math.round(b1.y)],
        [cxTrunk, y2Bot],
        [cx3, y3Top],
        [cx4, y4Top],
      ];
      guideNodes.forEach((n, idx) => {
        if (nodeCoords[idx]) {
          n.setAttribute('cx', String(nodeCoords[idx][0]));
          n.setAttribute('cy', String(nodeCoords[idx][1]));
        }
      });

      trunkLen = prepPath(trunkPath);
      vinagreLen = prepPath(vinagrePath);
      destiladoLen = prepPath(destiladoPath);
    };

    const drawGuideForStep = (index, scrollProgress = null) => {
      if (reducedMotion.matches) {
        if (trunkPath) trunkPath.style.strokeDashoffset = '0';
        if (vinagrePath) vinagrePath.style.strokeDashoffset = '0';
        if (destiladoPath) destiladoPath.style.strokeDashoffset = '0';
        return;
      }

      if (scrollProgress !== null) {
        const tProg = Math.min(1, Math.max(0, scrollProgress / 0.58));
        const vProg = Math.min(1, Math.max(0, (scrollProgress - 0.54) / 0.34));
        const dProg = Math.min(1, Math.max(0, (scrollProgress - 0.58) / 0.36));
        if (trunkPath) trunkPath.style.strokeDashoffset = `${trunkLen * (1 - tProg)}`;
        if (vinagrePath) vinagrePath.style.strokeDashoffset = `${vinagreLen * (1 - vProg)}`;
        if (destiladoPath) destiladoPath.style.strokeDashoffset = `${destiladoLen * (1 - dProg)}`;
        return;
      }

      const trunkMap = [0.08, 0.52, 1, 1, 1];
      const vinMap = [0, 0, 0, 1, 0.3];
      const destMap = [0, 0, 0, 0.3, 1];
      if (trunkPath) trunkPath.style.strokeDashoffset = `${trunkLen * (1 - trunkMap[index])}`;
      if (vinagrePath) vinagrePath.style.strokeDashoffset = `${vinagreLen * (1 - vinMap[index])}`;
      if (destiladoPath) destiladoPath.style.strokeDashoffset = `${destiladoLen * (1 - destMap[index])}`;
    };

    const setActiveStep = (index, { scrollCarousel = false, fromScroll = false } = {}) => {
      const clamped = Math.max(0, Math.min(steps.length - 1, index));
      activeStep = clamped;

      const isReached = (nodeIdx) => {
        if (clamped <= 2) return nodeIdx <= clamped;
        if (clamped === 3) return nodeIdx <= 3;
        return nodeIdx <= 2 || nodeIdx === 4;
      };

      steps.forEach((stepEl, i) => {
        stepEl.classList.toggle('is-active', i === clamped);
        stepEl.classList.toggle('is-reached', isReached(i));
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

    let scrollRaf = 0;
    const syncDesktopScroll = () => {
      scrollRaf = 0;
      if (!desktopMQ.matches || reducedMotion.matches) return;
      if (Date.now() < manualLockUntil) return;

      const rect = vidasRoot.getBoundingClientRect();
      const vh = window.innerHeight;
      if (rect.bottom < 0 || rect.top > vh) return;

      const start = vh * 0.62;
      const total = Math.max(1, rect.height - vh * 0.22);
      const progress = Math.min(1, Math.max(0, (start - rect.top) / total));
      drawGuideForStep(activeStep, progress);

      const anchorY = vh * 0.46;
      let bestIndex = activeStep;
      let bestDist = Infinity;
      steps.forEach((stepEl, i) => {
        const sRect = stepEl.getBoundingClientRect();
        // Cuando las dos ramas están a la misma altura vertical, alterna según el tramo final de scroll
        let center = sRect.top + sRect.height / 2;
        if (i === 4) center += 70;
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

    const refreshVidasLayout = () => {
      layoutDesktopSchematic();
      drawGuideForStep(activeStep);
    };

    window.addEventListener('resize', refreshVidasLayout);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(refreshVidasLayout);
    }
    layoutDesktopSchematic();
    setActiveStep(0);
  }

  /* -----------------------------------------------------------------------
     8. Así será cada ficha:
        - Botón «Profundiza» abre/cierra la segunda capa (altura sin animar,
          entrada con fundido y desplazamiento leve)
        - Líneas finas con punto que señalan cada parte de la ficha en escritorio
     ----------------------------------------------------------------------- */
  const fichaDiagram = document.querySelector('[data-ficha-diagram]');
  if (fichaDiagram) {
    const toggleBtn = fichaDiagram.querySelector('[data-ficha-toggle]');
    const deepLayer = document.getElementById('capa-profundiza');
    const leaderSvg = fichaDiagram.querySelector('[data-ficha-svg]');
    const fichaSheet = fichaDiagram.querySelector('.ficha-sheet');
    const desktopFichaMQ = window.matchMedia('(min-width: 960px)');

    // Coordenadas relativas al contenedor fichaDiagram usando offsetTop/offsetLeft (inmunes a tilt 3D)
    const offsetInDiagram = (el) => {
      let x = 0;
      let y = 0;
      let cur = el;
      while (cur && cur !== fichaDiagram) {
        x += cur.offsetLeft;
        y += cur.offsetTop;
        cur = cur.offsetParent;
      }
      return { x, y, w: el.offsetWidth, h: el.offsetHeight };
    };

    const drawFichaLeaders = () => {
      if (!leaderSvg) return;
      if (!desktopFichaMQ.matches) {
        leaderSvg.innerHTML = '';
        return;
      }

      const dw = fichaDiagram.offsetWidth;
      const dh = fichaDiagram.offsetHeight;
      if (!dw || !dh || !fichaSheet) return;

      leaderSvg.setAttribute('viewBox', `0 0 ${dw} ${dh}`);
      leaderSvg.setAttribute('width', String(dw));
      leaderSvg.setAttribute('height', String(dh));

      const sheetBox = offsetInDiagram(fichaSheet);
      const sheetRight = sheetBox.x + sheetBox.w - 14;
      const ns = 'http://www.w3.org/2000/svg';
      const frag = document.createDocumentFragment();

      const keys = ['explicacion', 'profundiza', 'fuente-fecha', 'fiabilidad', 'tipo'];
      keys.forEach((key) => {
        const partEl = fichaDiagram.querySelector(`[data-ficha-part="${key}"]`);
        const noteEl = fichaDiagram.querySelector(`[data-ficha-note="${key}"]`);
        if (!partEl || !noteEl) return;

        const pBox = offsetInDiagram(partEl);
        const nBox = offsetInDiagram(noteEl);

        const tx = Math.round(sheetRight);
        const ty = Math.round(pBox.y + Math.min(22, pBox.h / 2));
        const nx = Math.round(nBox.x + 15);
        const ny = Math.round(nBox.y + 20);
        const c1x = Math.round(nx - (nx - tx) * 0.48);
        const c2x = Math.round(tx + (nx - tx) * 0.48);

        const path = document.createElementNS(ns, 'path');
        path.setAttribute('d', `M${nx},${ny} C${c1x},${ny} ${c2x},${ty} ${tx},${ty}`);
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke', '#1F2A22');
        path.setAttribute('stroke-width', '1.05');
        path.setAttribute('stroke-opacity', '0.46');
        frag.appendChild(path);

        const dot = document.createElementNS(ns, 'circle');
        dot.setAttribute('cx', String(tx));
        dot.setAttribute('cy', String(ty));
        dot.setAttribute('r', '3.3');
        dot.setAttribute('fill', '#8A4A1C');
        frag.appendChild(dot);
      });

      leaderSvg.replaceChildren(frag);
    };

    if (toggleBtn && deepLayer) {
      toggleBtn.addEventListener('click', () => {
        const isOpen = toggleBtn.getAttribute('aria-expanded') === 'true';
        const nextOpen = !isOpen;
        toggleBtn.setAttribute('aria-expanded', String(nextOpen));
        deepLayer.hidden = !nextOpen;
        drawFichaLeaders();
      });
    }

    window.addEventListener('resize', drawFichaLeaders);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(drawFichaLeaders);
    }
    drawFichaLeaders();
  }

  /* -----------------------------------------------------------------------
     9. Inclinación con muelle en rAF: SOLO en la ficha de ejemplo ([data-tilt]),
        como mucho 3°, con puntero fino y sin movimiento reducido.
        El bucle se detiene al llegar al reposo.
     ----------------------------------------------------------------------- */
  if (finePointer.matches && !reducedMotion.matches) {
    const tiltCards = document.querySelectorAll('[data-tilt]');
    const MAX_DEG = 3;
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

        card.style.transform = `perspective(1000px) rotateX(${currentX.toFixed(3)}deg) rotateY(${currentY.toFixed(3)}deg)`;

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
        const px = (ev.clientX - rect.left) / rect.width - 0.5;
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
