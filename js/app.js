/* ============================================================
   VORTEX — Scroll-Driven Canvas Experience
   ============================================================ */

(function () {
  "use strict";

  // ── Config ────────────────────────────────────────────────
  const FRAME_COUNT = window.VORTEX_FRAME_COUNT || 1;
  const FRAME_PATH = "frames/frame_";
  const FRAME_EXT = ".webp";
  const IMAGE_SCALE = 0.87;
  const FRAME_SPEED = 2.0;
  const BG_SAMPLE_INTERVAL = 20;

  // ── State ─────────────────────────────────────────────────
  const frames = [];
  let currentFrame = 0;
  let animating = false;

  // ── DOM refs ──────────────────────────────────────────────
  const loader = document.getElementById("loader");
  const loaderBar = document.getElementById("loader-bar");
  const loaderPercent = document.getElementById("loader-percent");
  const heroSection = document.getElementById("hero");
  const canvasWrap = document.getElementById("canvas-wrap");
  const canvas = document.getElementById("canvas");
  const ctx = canvas.getContext("2d");
  const scrollContainer = document.getElementById("scroll-container");
  const darkOverlay = document.getElementById("dark-overlay");
  const marquee1 = document.getElementById("marquee-1");
  const marquee2 = document.getElementById("marquee-2");

  // ── Frame number formatter ────────────────────────────────
  function padFrame(n) {
    return String(n).padStart(4, "0");
  }

  // ── Canvas resize ─────────────────────────────────────────
  function resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    const rect = canvasWrap.getBoundingClientRect();
    const w = Math.round(rect.width);
    const h = Math.round(rect.height);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    ctx.scale(dpr, dpr);
  }

  // ── Background color sampler ──────────────────────────────
  function sampleBgColor(img) {
    const offscreen = document.createElement("canvas");
    offscreen.width = img.naturalWidth;
    offscreen.height = img.naturalHeight;
    const oc = offscreen.getContext("2d");
    oc.drawImage(img, 0, 0);
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const samples = [
      oc.getImageData(0, 0, 1, 1).data,
      oc.getImageData(w - 1, 0, 1, 1).data,
      oc.getImageData(0, h - 1, 1, 1).data,
      oc.getImageData(w - 1, h - 1, 1, 1).data,
    ];
    let r = 0, g = 0, b = 0;
    samples.forEach((s) => { r += s[0]; g += s[1]; b += s[2]; });
    r = Math.round(r / 4); g = Math.round(g / 4); b = Math.round(b / 4);
    bgColor = `rgb(${r},${g},${b})`;
  }

  // ── Draw frame ────────────────────────────────────────────
  function drawFrame(index) {
    const img = frames[index];
    if (!img || !img.complete) return;

    const cw = canvas.width / (window.devicePixelRatio || 1);
    const ch = canvas.height / (window.devicePixelRatio || 1);
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const scale = Math.max(cw / iw, ch / ih) * IMAGE_SCALE;
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = (cw - dw) / 2;
    const dy = (ch - dh) / 2;

    ctx.clearRect(0, 0, cw, ch);
    ctx.drawImage(img, dx, dy, dw, dh);
  }

  // ── 6b. Two-phase Preloader ───────────────────────────────
  function preloadFrames(onReady) {
    if (FRAME_COUNT <= 1) {
      // No real frames — hide loader immediately
      loader.classList.add("hidden");
      if (onReady) onReady();
      return;
    }

    const FIRST_BATCH = Math.min(10, FRAME_COUNT);
    let firstLoaded = 0;
    let allLoaded = 0;

    function updateProgress() {
      const pct = Math.round((allLoaded / FRAME_COUNT) * 100);
      loaderBar.style.width = pct + "%";
      loaderPercent.textContent = pct + "%";
      if (allLoaded === FRAME_COUNT) {
        loaderPercent.textContent = "100%";
        loaderBar.style.width = "100%";
        setTimeout(() => {
          loader.classList.add("hidden");
        }, 300);
      }
    }

    for (let i = 1; i <= FRAME_COUNT; i++) {
      const img = new Image();
      img.src = FRAME_PATH + padFrame(i) + FRAME_EXT;
      frames[i - 1] = img;

      img.onload = () => {
        allLoaded++;
        updateProgress();
        if (i <= FIRST_BATCH) {
          firstLoaded++;
          if (firstLoaded === FIRST_BATCH && onReady) {
            onReady();
          }
        }
      };
      img.onerror = () => {
        allLoaded++;
        updateProgress();
      };
    }
  }

  // ── 6a. Lenis smooth scroll ───────────────────────────────
  function initLenis() {
    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
    return lenis;
  }

  // ── 6i. Circle-wipe hero → canvas ─────────────────────────
  function initHeroTransition() {
    const CTA_FADE_START = 0.78;
    const CTA_FADE_END = 0.86;

    ScrollTrigger.create({
      trigger: scrollContainer,
      start: "top top",
      end: "bottom bottom",
      scrub: true,
      onUpdate: (self) => {
        const p = self.progress;

        // Hero fades out as scroll begins
        heroSection.style.opacity = Math.max(0, 1 - p * 18);

        // Canvas reveals via expanding circle
        const wipeProgress = Math.min(1, Math.max(0, (p - 0.01) / 0.07));
        const radius = wipeProgress * 80;
        canvasWrap.style.clipPath = `circle(${radius}% at 50% 50%)`;

        // Canvas fades out as we scroll into the CTA section
        let canvasOpacity = 1;
        if (p >= CTA_FADE_START && p < CTA_FADE_END) {
          canvasOpacity = 1 - (p - CTA_FADE_START) / (CTA_FADE_END - CTA_FADE_START);
        } else if (p >= CTA_FADE_END) {
          canvasOpacity = 0;
        }
        canvasWrap.style.opacity = canvasOpacity;
      },
    });
  }

  // ── 6d. Frame scroll binding ──────────────────────────────
  function initFrameScrollBinding() {
    if (FRAME_COUNT <= 1) return;
    ScrollTrigger.create({
      trigger: scrollContainer,
      start: "top top",
      end: "bottom bottom",
      scrub: true,
      onUpdate: (self) => {
        const accelerated = Math.min(self.progress * FRAME_SPEED, 1);
        const index = Math.min(
          Math.floor(accelerated * FRAME_COUNT),
          FRAME_COUNT - 1
        );
        if (index !== currentFrame) {
          currentFrame = index;
          requestAnimationFrame(() => drawFrame(currentFrame));
        }
      },
    });
  }

  // ── 6h. Dark overlay ──────────────────────────────────────
  function initDarkOverlay(enter, leave) {
    const fadeRange = 0.04;
    ScrollTrigger.create({
      trigger: scrollContainer,
      start: "top top",
      end: "bottom bottom",
      scrub: true,
      onUpdate: (self) => {
        const p = self.progress;
        let opacity = 0;
        if (p >= enter - fadeRange && p < enter) {
          opacity = (p - (enter - fadeRange)) / fadeRange;
        } else if (p >= enter && p < leave) {
          opacity = 0.9;
        } else if (p >= leave && p <= leave + fadeRange) {
          opacity = 0.9 * (1 - (p - leave) / fadeRange);
        }
        darkOverlay.style.opacity = opacity;
      },
    });
  }

  // ── 6g. Marquees ─────────────────────────────────────────
  function initMarquees() {
    const marquees = [
      { el: marquee1, speed: -25, showRange: [0.38, 0.60] },
      { el: marquee2, speed: 20, showRange: [0.58, 0.80] },
    ];

    marquees.forEach(({ el, speed, showRange }) => {
      const text = el.querySelector(".marquee-text");

      gsap.to(text, {
        xPercent: speed,
        ease: "none",
        scrollTrigger: {
          trigger: scrollContainer,
          start: "top top",
          end: "bottom bottom",
          scrub: true,
        },
      });

      ScrollTrigger.create({
        trigger: scrollContainer,
        start: "top top",
        end: "bottom bottom",
        scrub: true,
        onUpdate: (self) => {
          const p = self.progress;
          const [s, e] = showRange;
          const fade = 0.04;
          let op = 0;
          if (p >= s && p < s + fade) op = (p - s) / fade;
          else if (p >= s + fade && p < e - fade) op = 1;
          else if (p >= e - fade && p < e) op = 1 - (p - (e - fade)) / fade;
          el.style.opacity = op;
        },
      });
    });
  }

  // ── 6e. Section animation system ─────────────────────────
  function positionSection(section) {
    const enter = parseFloat(section.dataset.enter) / 100;
    const leave = parseFloat(section.dataset.leave) / 100;
    const mid = (enter + leave) / 2;
    const totalHeight = scrollContainer.offsetHeight;
    const viewH = window.innerHeight;
    // Center section in viewport at the midpoint of its scroll range
    const top = mid * (totalHeight - viewH);
    section.style.position = "absolute";
    section.style.top = top + "px";
    section.style.height = viewH + "px";
  }

  function setupSectionAnimation(section) {
    const type = section.dataset.animation;
    const persist = section.dataset.persist === "true";
    const enter = parseFloat(section.dataset.enter) / 100;
    const leave = parseFloat(section.dataset.leave) / 100;

    const children = section.querySelectorAll(
      ".section-label, .section-heading, .section-body, .cta-heading, .cta-sub, .cta-button, .stat"
    );

    const tl = gsap.timeline({ paused: true });

    switch (type) {
      case "fade-up":
        gsap.set(children, { y: 50, opacity: 0 });
        tl.to(children, { y: 0, opacity: 1, stagger: 0.12, duration: 0.9, ease: "power3.out" });
        break;
      case "slide-left":
        gsap.set(children, { x: -80, opacity: 0 });
        tl.to(children, { x: 0, opacity: 1, stagger: 0.14, duration: 0.9, ease: "power3.out" });
        break;
      case "slide-right":
        gsap.set(children, { x: 80, opacity: 0 });
        tl.to(children, { x: 0, opacity: 1, stagger: 0.14, duration: 0.9, ease: "power3.out" });
        break;
      case "scale-up":
        gsap.set(children, { scale: 0.85, opacity: 0 });
        tl.to(children, { scale: 1, opacity: 1, stagger: 0.12, duration: 1.0, ease: "power2.out" });
        break;
      case "rotate-in":
        gsap.set(children, { y: 40, rotation: 3, opacity: 0 });
        tl.to(children, { y: 0, rotation: 0, opacity: 1, stagger: 0.1, duration: 0.9, ease: "power3.out" });
        break;
      case "stagger-up":
        gsap.set(children, { y: 60, opacity: 0 });
        tl.to(children, { y: 0, opacity: 1, stagger: 0.15, duration: 0.8, ease: "power3.out" });
        break;
      default:
        gsap.set(children, { opacity: 0 });
        tl.to(children, { opacity: 1, stagger: 0.12, duration: 0.9, ease: "power3.out" });
    }

    ScrollTrigger.create({
      trigger: scrollContainer,
      start: "top top",
      end: "bottom bottom",
      scrub: false,
      onUpdate: (self) => {
        const p = self.progress;
        if (p >= enter && p < leave) {
          section.style.opacity = "1";
          section.classList.add("visible");
          if (tl.progress() === 0) tl.play();
        } else if (!persist) {
          if (p < enter || p >= leave) {
            section.style.opacity = "0";
            section.classList.remove("visible");
            tl.pause(0);
          }
        }
      },
    });
  }

  // ── 6f. Counter animations ────────────────────────────────
  function initCounters() {
    document.querySelectorAll(".stat-number").forEach((el) => {
      const target = parseFloat(el.dataset.value);
      const decimals = parseInt(el.dataset.decimals || "0");

      gsap.from(el, {
        textContent: 0,
        duration: 2.2,
        ease: "power1.out",
        snap: { textContent: decimals === 0 ? 1 : 0.1 },
        scrollTrigger: {
          trigger: el.closest(".scroll-section"),
          start: "top 80%",
          toggleActions: "play none none reverse",
        },
        onUpdate: function () {
          const v = parseFloat(this.targets()[0].textContent);
          el.textContent = decimals > 0 ? v.toFixed(decimals) : Math.round(v).toLocaleString();
        },
      });
    });
  }

  // ── Hero word entrance animation ──────────────────────────
  function animateHeroIn() {
    const words = heroSection.querySelectorAll(".hero-word");
    const label = heroSection.querySelector(".hero-label");
    const tagline = heroSection.querySelector(".hero-tagline");

    gsap.set([label, ...words, tagline], { opacity: 0, y: 60 });
    gsap.to(label, { opacity: 1, y: 0, duration: 0.8, ease: "power3.out", delay: 0.1 });
    gsap.to(words, { opacity: 1, y: 0, stagger: 0.1, duration: 0.9, ease: "power3.out", delay: 0.3 });
    gsap.to(tagline, { opacity: 1, y: 0, duration: 0.8, ease: "power3.out", delay: 0.75 });
  }

  // ── Main init ─────────────────────────────────────────────
  function init() {
    gsap.registerPlugin(ScrollTrigger);
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const lenis = initLenis();

    // Position all scroll sections
    document.querySelectorAll(".scroll-section").forEach(positionSection);

    // Set up section animations
    document.querySelectorAll(".scroll-section").forEach(setupSectionAnimation);

    // Init scroll-driven systems
    initHeroTransition();
    initFrameScrollBinding();
    initDarkOverlay(0.54, 0.68);
    initMarquees();
    initCounters();

    // Re-position on resize
    window.addEventListener("resize", () => {
      document.querySelectorAll(".scroll-section").forEach(positionSection);
      ScrollTrigger.refresh();
    });

    // Animate hero in after loader hides
    setTimeout(animateHeroIn, 400);

    // Draw first frame if available
    if (frames[0] && frames[0].complete) drawFrame(0);
  }

  // ── Boot: preload frames, then init ──────────────────────
  preloadFrames(() => {
    init();
    if (frames[0] && frames[0].complete) drawFrame(0);
  });

})();
