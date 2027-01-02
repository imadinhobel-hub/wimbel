(() => {
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const mqDesktop = window.matchMedia("(min-width: 960px)");
  const mqReduce = window.matchMedia("(prefers-reduced-motion: reduce)");

  const year = $("#year");
  if (year) year.textContent = new Date().getFullYear();

  /* ==========================================================
     Menu : méga-menus (survol + clic + clavier) et menu latéral
     ========================================================== */
  const menu = $("#menu");
  const burger = $("#burger");
  const backdrop = $("#menuBackdrop");
  const megaItems = $$(".menu__item.has-mega");

  const setMega = (item, open) => {
    item.classList.toggle("is-open", open);
    item.classList.remove("is-closed");
    $(".menu__link", item).setAttribute("aria-expanded", String(open));
  };
  const closeAllMegas = (except) => megaItems.forEach((it) => { if (it !== except) setMega(it, false); });

  megaItems.forEach((item) => {
    const btn = $(".menu__link", item);
    btn.addEventListener("click", () => {
      const open = !item.classList.contains("is-open");
      closeAllMegas(item);
      setMega(item, open);
      if (!open && mqDesktop.matches) item.classList.add("is-closed");
    });
    item.addEventListener("mouseenter", () => item.classList.remove("is-closed"));
    item.addEventListener("mouseleave", () => {
      if (!mqDesktop.matches) return;
      setMega(item, false);
      // Si le bouton garde le focus après un clic, on ferme quand même le panneau
      if (item.contains(document.activeElement)) item.classList.add("is-closed");
    });
    item.addEventListener("focusout", (e) => { if (!item.contains(e.relatedTarget)) setMega(item, false); });
  });

  const setDrawer = (open) => {
    menu.classList.toggle("is-open", open);
    burger.setAttribute("aria-expanded", String(open));
    burger.setAttribute("aria-label", open ? "Fermer le menu" : "Ouvrir le menu");
    backdrop.hidden = !open;
    document.body.style.overflow = open ? "hidden" : "";
    if (!open) closeAllMegas();
  };
  burger.addEventListener("click", () => setDrawer(!menu.classList.contains("is-open")));
  backdrop.addEventListener("click", () => setDrawer(false));
  $$("a", menu).forEach((a) => a.addEventListener("click", () => {
    setDrawer(false);
    megaItems.forEach((it) => { setMega(it, false); it.classList.add("is-closed"); });
    a.blur();
  }));
  mqDesktop.addEventListener("change", () => setDrawer(false));

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const openItem = megaItems.find((it) => it.contains(document.activeElement) || it.classList.contains("is-open"));
    megaItems.forEach((it) => { setMega(it, false); it.classList.add("is-closed"); });
    if (openItem && openItem.contains(document.activeElement)) $(".menu__link", openItem).focus();
    if (menu.classList.contains("is-open")) { setDrawer(false); burger.focus(); }
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".menu__item.has-mega")) closeAllMegas();
  });

  /* ==========================================================
     Vidéo du héros : pas de vidéo si animations réduites,
     ni sur mobile avec une connexion lente (l'image reste affichée)
     ========================================================== */
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  const slow = !!conn && (conn.saveData || /(^|-)(2g|3g)$/.test(conn.effectiveType || ""));
  const allowVideo = () => !mqReduce.matches && !(slow && !mqDesktop.matches);

  const video = $(".hero__video");
  if (video) {
    let loaded = false;
    let inView = true;

    const sync = () => {
      if (!allowVideo()) { video.pause(); return; }
      if (!loaded) { video.src = video.dataset.src; loaded = true; }
      if (inView) video.play().catch(() => {});
      else video.pause();
    };
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; sync(); }).observe($(".hero__media"));
    }
    mqReduce.addEventListener("change", sync);
    sync();
  }

  const playVideo = (v) => {
    if (!allowVideo()) return;
    if (!v.src) {
      v.addEventListener("playing", () => v.classList.add("is-ready"), { once: true });
      v.src = v.dataset.src;
    }
    v.play().catch(() => {});
  };

  /* Cartes expertises : la vidéo ne s'anime qu'au survol ou au focus clavier */
  $$(".svc-card").forEach((card) => {
    const v = $(".svc-card__video", card);
    if (!v) return;
    card.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") playVideo(v); });
    card.addEventListener("pointerleave", () => v.pause());
    card.addEventListener("focus", () => { if (card.matches(":focus-visible")) playVideo(v); });
    card.addEventListener("blur", () => v.pause());
  });

  /* Services en grand : seules les vidéos réellement à l'écran sont lues */
  const films = $(".films");
  const filmVideos = $$(".film__frame video");
  let filmsInView = false;
  let filmsPinned = false;
  let filmsPos = 0; // position en mode scène : 0 = premier service, 3 = dernier
  const filmSeen = new Set();
  const syncFilms = () => {
    filmVideos.forEach((v, i) => {
      // En mode scène, un service est visible s'il est à moins d'une coupe de la position
      const visible = filmsPinned ? filmsInView && Math.abs(filmsPos - i) < 0.8 : filmSeen.has(i);
      if (!visible || !allowVideo()) { if (!v.paused) v.pause(); } else if (v.paused) playVideo(v);
    });
  };
  if (filmVideos.length && "IntersectionObserver" in window) {
    if (films) new IntersectionObserver(([e]) => { filmsInView = e.isIntersecting; syncFilms(); }, { rootMargin: "200px" }).observe(films);
    filmVideos.forEach((v, i) => {
      new IntersectionObserver(([e]) => { filmSeen[e.isIntersecting ? "add" : "delete"](i); syncFilms(); }, { rootMargin: "100px" }).observe(v.parentElement);
    });
    mqReduce.addEventListener("change", syncFilms);
  }

  /* ==========================================================
     Réalisations : le projet choisi défile sur l'ordinateur et le
     téléphone. Sans choix du visiteur, les projets s'enchaînent.
     ========================================================== */
  const reals = $(".reals");
  if (reals) {
    const buttons = $$(".real__btn", reals);
    const views = $$(".device__view", reals);
    const ambient = $(".reals__ambient", reals);
    let current = 0;
    let chosen = false; // le visiteur a choisi : on reste sur son projet
    let realsInView = false;
    reals.classList.add("is-live");

    const videos = () => views.map((view) => $(".layer:last-child video", view)).filter(Boolean);
    const addVideo = (view) => {
      const layer = $(".layer:last-child", view);
      if (!allowVideo() || $("video", layer)) return;
      const v = document.createElement("video");
      v.muted = true;
      v.playsInline = true;
      v.tabIndex = -1;
      v.dataset.src = `assets/reals/${buttons[current].dataset.real}-${view.dataset.view}.mp4`;
      layer.append(v);
      if (view.dataset.view !== "pc") { v.loop = true; return; }
      const item = buttons[current].closest(".real");
      const bar = $(".real__bar", item);
      v.addEventListener("timeupdate", () => { if (v.duration && item.classList.contains("is-on")) bar.style.transform = `scaleX(${v.currentTime / v.duration})`; });
      v.addEventListener("ended", () => {
        if (chosen) v.play().catch(() => {});
        else show((current + 1) % buttons.length);
      });
    };
    const syncReals = () => {
      if (realsInView) views.forEach(addVideo);
      videos().forEach((v) => { if (realsInView && allowVideo()) playVideo(v); else v.pause(); });
    };

    function show(i) {
      if (i === current) return;
      current = i;
      const id = buttons[i].dataset.real;
      buttons.forEach((b, k) => {
        b.setAttribute("aria-pressed", String(k === i));
        b.closest(".real").classList.toggle("is-on", k === i);
        $(".real__bar", b.closest(".real")).style.transform = "scaleX(0)";
      });
      views.forEach((view) => {
        const old = $$(".layer", view);
        const layer = document.createElement("div");
        layer.className = "layer is-in";
        const img = new Image();
        img.alt = "";
        img.src = `assets/reals/${id}-${view.dataset.view}.jpg`;
        layer.append(img);
        view.append(layer);
        const clean = () => old.forEach((el) => { $$("video", el).forEach((v) => { v.pause(); v.removeAttribute("src"); v.load(); }); el.remove(); });
        layer.addEventListener("animationend", clean, { once: true });
      });
      const glow = new Image();
      glow.alt = "";
      glow.style.opacity = 0;
      glow.onload = () => {
        ambient.append(glow);
        glow.getBoundingClientRect(); // force le navigateur à prendre en compte l'opacité de départ
        glow.style.opacity = 1;
        setTimeout(() => $$("img", ambient).slice(0, -1).forEach((el) => el.remove()), 1000);
      };
      glow.src = `assets/reals/${id}-fond.jpg`;
      syncReals();
    }

    buttons.forEach((b, i) => b.addEventListener("click", () => {
      chosen = true;
      show(i);
      // Sur mobile, l'écran est au-dessus de la liste : on y remonte s'il n'est plus visible
      const rig = $(".rig", reals);
      if (rig.getBoundingClientRect().top < 0) rig.scrollIntoView({ block: "start" });
    }));
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([e]) => { realsInView = e.isIntersecting; syncReals(); }, { rootMargin: "100px" }).observe($(".rig", reals));
    }
    mqReduce.addEventListener("change", syncReals);
  }

  /* ==========================================================
     Animations pilotées par le scroll (GSAP + ScrollTrigger)
     Sans JS ou sans GSAP, tout reste visible dans son état final.
     ========================================================== */
  if (!window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);

  const scrub = { scrub: true };
  const mm = gsap.matchMedia();

  mm.add({
    desktop: "(min-width: 960px)",
    mobile: "(max-width: 959px)",
    motion: "(prefers-reduced-motion: no-preference)",
  }, (ctx) => {
    const { desktop, motion } = ctx.conditions;
    if (!motion) return; // animations réduites : on laisse tout dans l'état final

    // Sur mobile, les flous sont plafonnés à 20px
    const blur = (px) => `blur(${desktop ? px : Math.min(px, 20)}px)`;

    /* 2. Titres du héros : nets jusqu'au milieu, puis grossissent, se floutent, s'effacent */
    $$(".hero__title").forEach((title) => {
      gsap.fromTo(title,
        { scale: 1, opacity: 1, filter: "blur(0px)" },
        {
          scale: 2, opacity: 0, filter: blur(50), ease: "none",
          scrollTrigger: { trigger: title, start: "center 45%", end: "bottom top", ...scrub },
        });
    });

    /* 4. Cartes services : mise au point (arrivée sur la 1re moitié, puis immobiles) */
    const section = $(".expertises");
    const ends = ["bottom 40%", "bottom 30%", "bottom 20%", "bottom 10%"];
    $$(".svc-card").forEach((card, i) => {
      const st = desktop
        ? { trigger: section, start: "top bottom", end: ends[i] }
        // Sur mobile (une seule colonne), chaque carte se déclenche elle-même pour rester visible
        : { trigger: card, start: "top bottom", end: "bottom 30%" };
      gsap.timeline({ scrollTrigger: { ...st, ...scrub } })
        .fromTo(card,
          { scale: 2, opacity: 0, filter: blur(100) },
          { scale: 1, opacity: 1, filter: "blur(0px)", ease: "none", duration: 1 })
        .to({}, { duration: 1 }); // seconde moitié : la carte ne bouge plus
    });

    /* 5. Traits : glissent depuis la gauche en devenant nets */
    $$(".sep").forEach((sep) => {
      gsap.fromTo($(".sep__line", sep),
        { x: -460, opacity: 0.8, filter: blur(20) },
        {
          x: 0, opacity: 1, filter: "blur(0px)", ease: "none",
          scrollTrigger: { trigger: sep, start: "top bottom", end: "top 55%", ...scrub },
        });
    });

    /* 8. Réalisations : les écrans se redressent en arrivant, puis suivent la souris */
    if ($(".rig")) {
      gsap.fromTo(".rig__tilt",
        desktop ? { rotationX: 26, rotationY: -40, scale: 0.8 } : { rotationX: 20, rotationY: -20, scale: 0.9 },
        {
          ...(desktop ? { rotationX: 3, rotationY: -13 } : { rotationX: 2, rotationY: -7 }), scale: 1, ease: "none",
          scrollTrigger: { trigger: ".rig", start: "top bottom", end: "center 55%", ...scrub },
        });
      if (desktop && window.matchMedia("(pointer: fine)").matches) {
        const zone = $(".reals");
        const turnY = gsap.quickTo(".rig__move", "rotationY", { duration: 0.7, ease: "power2.out" });
        const turnX = gsap.quickTo(".rig__move", "rotationX", { duration: 0.7, ease: "power2.out" });
        const onMove = (e) => {
          const r = zone.getBoundingClientRect();
          turnY(((e.clientX - r.left) / r.width - 0.5) * 9);
          turnX(((e.clientY - r.top) / r.height - 0.5) * -6);
        };
        const onLeave = () => { turnY(0); turnX(0); };
        zone.addEventListener("pointermove", onMove);
        zone.addEventListener("pointerleave", onLeave);
        return () => { zone.removeEventListener("pointermove", onMove); zone.removeEventListener("pointerleave", onLeave); };
      }
    }
  });

  /* 6 bis. Services en grand : chaque service tranche le précédent en diagonale.
     Une unité = 110vh de défilement : 60vh de coupe, 50vh de lecture. */
  mm.add("(min-width: 960px) and (min-height: 440px) and (prefers-reduced-motion: no-preference)", () => {
    if (!films) return;
    const root = document.documentElement;
    const steps = $$(".film", films);
    root.classList.add("films-scroll");
    filmsPinned = true;

    const tl = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: {
        trigger: films, start: () => `top ${$("#header").offsetHeight}px`, end: "bottom bottom", scrub: true, invalidateOnRefresh: true,
        onUpdate: (self) => { filmsPos = self.progress * (steps.length - 1); syncFilms(); },
      },
    });
    tl.to($(".films__bar"), { scaleX: 1, duration: 3.3 }, 0);
    steps.slice(1).forEach((step, k) => {
      const at = 0.25 + k * 1.1;
      tl.fromTo(step,
        { clipPath: "polygon(0% 130%, 100% 100%, 100% 130%, 0% 160%)" },
        { clipPath: "polygon(0% 0%, 100% -30%, 100% 100%, 0% 130%)", duration: 0.6 }, at)
        .fromTo($$(".film__frame img, .film__frame video", step), { scale: 1.18 }, { scale: 1, duration: 0.6 }, at);
    });

    // Les liens du menu et des cartes visent un service précis dans la scène
    const goTo = (hash) => {
      const i = steps.findIndex((el) => "#" + el.id === hash);
      if (i < 0) return false;
      const top = films.getBoundingClientRect().top + window.scrollY - $("#header").offsetHeight;
      const span = films.offsetHeight - $(".films__pin").offsetHeight;
      window.scrollTo({ top: Math.round(top + (span * i) / (steps.length - 1)) });
      return true;
    };
    const onClick = (e) => {
      const link = e.target.closest('a[href^="#"]');
      if (!link || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (goTo(link.hash)) { e.preventDefault(); history.pushState(null, "", link.hash); }
    };
    const onHash = () => goTo(location.hash);
    document.addEventListener("click", onClick);
    window.addEventListener("popstate", onHash);
    window.addEventListener("load", onHash);

    return () => {
      root.classList.remove("films-scroll");
      filmsPinned = false;
      document.removeEventListener("click", onClick);
      window.removeEventListener("popstate", onHash);
      window.removeEventListener("load", onHash);
      syncFilms();
    };
  });

  // Recalcule les positions une fois les polices et les images chargées
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => ScrollTrigger.refresh());
})();

/* FAQ et formulaire */

(() => {
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const faqItems = $$(".faq__item");
  faqItems.forEach((item) => item.addEventListener("toggle", () => {
    if (item.open) faqItems.forEach((other) => { if (other !== item) other.open = false; });
  }));

  const form = document.getElementById("contactForm");
  if (!form) return;
  /* Envoi par Web3Forms (sans serveur : compatible GitHub Pages).
     Sans JavaScript, l'attribut action du formulaire fait le même envoi. */
  const EMAIL = "wimbel.contact@gmail.com";
  const ENDPOINT = form.action;
  const status = document.getElementById("formStatus");
  const submitBtn = form.querySelector('button[type="submit"]');
  const setStatus = (msg, type) => { status.textContent = msg; status.className = "form__status" + (type ? " is-" + type : ""); };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    let valid = true;
    $$("[required]", form).forEach((input) => {
      const ok = input.value.trim() !== "" && input.checkValidity();
      input.closest(".field").classList.toggle("invalid", !ok);
      if (!ok) valid = false;
    });
    if (!valid) { setStatus("Merci de compléter les champs obligatoires.", "error"); return; }
    // Case anti-robot (invisible, jamais cochée par un humain) :
    // si elle est cochée, on ne transmet rien, mais on n'abandonne jamais sans message.
    if (form.elements.botcheck.checked) {
      form.reset();
      setStatus("Merci ! Votre demande a bien été envoyée. Nous revenons vers vous rapidement.", "ok");
      return;
    }

    const data = new FormData(form);
    const payload = {
      access_key: data.get("access_key"),
      subject: data.get("subject"),
      replyto: data.get("email"),
      Nom: data.get("name"),
      Entreprise: data.get("company") || "—",
      Email: data.get("email"),
      Besoin: data.getAll("need").join(", ") || "Non précisé",
      Message: data.get("message"),
    };

    submitBtn.disabled = true;
    setStatus("Envoi en cours…");
    const body = JSON.stringify(payload);
    try {
      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body,
        // L'envoi continue même si le visiteur quitte la page (limité à 64 Ko par les navigateurs)
        keepalive: body.length < 20000,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || String(json.success) !== "true") {
        throw new Error(String(json.body?.message || json.message || `HTTP ${res.status}`));
      }
      form.reset();
      setStatus("Merci ! Votre demande a bien été envoyée. Nous revenons vers vous rapidement.", "ok");
      showToast("Demande envoyée, merci !");
    } catch (err) {
      console.warn("Envoi du formulaire impossible :", err);
      setStatus(`L'envoi n'a pas fonctionné. Écrivez-nous directement à ${EMAIL}.`, "error");
    } finally {
      submitBtn.disabled = false;
    }
  });
  $$("input, textarea", form).forEach((el) =>
    el.addEventListener("input", () => el.closest(".field")?.classList.remove("invalid")));

  function showToast(message) {
    document.querySelector(".toast")?.remove();
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.setAttribute("role", "status");
    toast.textContent = message;
    document.body.append(toast);
    requestAnimationFrame(() => toast.classList.add("show"));
    setTimeout(() => toast.remove(), 5000);
  }
})();

/* Page automatisation : estimation du temps passé sur une tâche */

(() => {
  const form = document.getElementById("estimForm");
  if (!form) return;
  const $ = (id) => document.getElementById(id);
  const nf = new Intl.NumberFormat("fr-FR");
  const duration = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? " " + String(m % 60).padStart(2, "0") : ""}`);
  const update = () => {
    const min = +$("estimMin").value, freq = +$("estimFreq").value, pers = +$("estimPers").value;
    const hours = (min * freq * pers * 45) / 60;
    const days = Math.max(1, Math.round(hours / 7));
    $("estimMinOut").textContent = duration(min);
    $("estimFreqOut").textContent = `${freq} fois par semaine`;
    $("estimPersOut").textContent = `${pers} personne${pers > 1 ? "s" : ""}`;
    $("estimHours").textContent = `${nf.format(Math.round(hours))} h`;
    $("estimDays").textContent = `${nf.format(days)} journée${days > 1 ? "s" : ""}`;
  };
  form.addEventListener("input", update);
  form.addEventListener("submit", (e) => e.preventDefault());
  update();
})();

/* Page IA privée : démonstration avec des réponses préparées */

(() => {
  const list = document.getElementById("demoList");
  if (!list) return;
  const buttons = [...list.querySelectorAll("button")];
  buttons.forEach((b) => b.addEventListener("click", () => {
    buttons.forEach((o) => o.setAttribute("aria-pressed", String(o === b)));
    document.getElementById("demoQ").textContent = b.textContent;
    document.getElementById("demoA").textContent = b.dataset.answer;
    document.getElementById("demoSrc").textContent = b.dataset.source;
  }));
})();

/* Page maintenance : autodiagnostic (rien n'est enregistré) */

(() => {
  const form = document.getElementById("checkForm");
  if (!form) return;
  const boxes = [...form.querySelectorAll("input")];
  const update = () => {
    const n = boxes.filter((b) => b.checked).length;
    document.getElementById("checkScore").textContent = `${n} / ${boxes.length}`;
    document.getElementById("checkText").textContent =
      n === 0 ? "Cochez les phrases qui correspondent à votre situation."
        : n <= 2 ? "Plusieurs points essentiels restent à vérifier."
          : n < boxes.length ? "De bonnes bases, avec quelques points à compléter."
            : "Votre site semble bien suivi.";
  };
  form.addEventListener("change", update);
  form.addEventListener("submit", (e) => e.preventDefault());
  update(); // le navigateur peut avoir gardé des cases cochées
})();
