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
  const video = $(".hero__video");
  if (video) {
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    const slow = !!conn && (conn.saveData || /(^|-)(2g|3g)$/.test(conn.effectiveType || ""));
    const allowVideo = () => !mqReduce.matches && !(slow && !mqDesktop.matches);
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

  /* ==========================================================
     Réalisations : survoler, cliquer ou atteindre une tuile au
     clavier l'affiche en grand dans le panneau central
     ========================================================== */
  const stageImg = $(".stage__img");
  if (stageImg) {
    const stageText = $(".stage__text");
    const tilesList = $$(".mosaic .tile");
    const showTile = (tile) => {
      if (tile.classList.contains("is-active")) return;
      tilesList.forEach((t) => {
        t.classList.toggle("is-active", t === tile);
        $(".tile__btn", t).setAttribute("aria-pressed", String(t === tile));
      });
      const img = $("img", tile).cloneNode();
      img.loading = "eager";
      const previous = $$("img", stageImg);
      stageImg.append(img);
      const clean = () => previous.forEach((p) => p.remove());
      if (mqReduce.matches || !img.animate) clean();
      else img.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: "ease-out" }).onfinish = clean;
      $("strong", stageText).textContent = $("figcaption strong", tile).textContent;
      $("p", stageText).textContent = $("figcaption p", tile).textContent;
    };
    tilesList.forEach((tile) => {
      const btn = $(".tile__btn", tile);
      btn.hidden = false;
      btn.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") showTile(tile); });
      btn.addEventListener("focus", () => showTile(tile));
      btn.addEventListener("click", () => showTile(tile));
    });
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

    /* 8. Mosaïque : les images arrivent de l'extérieur et se rangent (ordinateur uniquement) */
    if (desktop) {
      // La grille devient collante (CSS) : elle reste entière à l'écran pendant l'assemblage
      document.documentElement.classList.add("mosaic-scroll");
      const mosaic = $(".mosaic-section");
      const vh = () => window.innerHeight;
      // Même ordre et mêmes écarts que le brief (bottom, 98 %, 95 %, 90 %, 85 %, 80 %),
      // mais tout est rangé un demi-écran avant la fin, pour laisser la grille immobile un moment.
      const HOLD = 0.5;
      const endAt = (offset) => () => `bottom bottom+=${Math.round((HOLD - offset) * vh())}`;
      const tiles = {
        l1: { x: () => -0.70 * vh(), y: -100, end: endAt(0) },
        l2: { x: () => -0.75 * vh(), y: 0, end: endAt(0.05) },
        l3: { x: () => -0.75 * vh(), y: 400, end: endAt(0.15) },
        r1: { x: () => 1.00 * vh(), y: -300, end: endAt(0.02) },
        r2: { x: () => 0.75 * vh(), y: 0, end: endAt(0.10) },
        r3: { x: () => 0.60 * vh(), y: 700, end: endAt(0.20) },
      };
      Object.entries(tiles).forEach(([key, t]) => {
        const el = $(`[data-mosaic="${key}"]`);
        gsap.fromTo(el,
          { x: t.x, y: t.y, scale: 2 },
          {
            x: 0, y: 0, scale: 1, ease: "none",
            scrollTrigger: { trigger: mosaic, start: "top 50%", end: t.end, invalidateOnRefresh: true, ...scrub },
          });
      });
      const center = $('[data-mosaic="c"]');
      gsap.fromTo(center,
        { scale: () => window.innerWidth / center.offsetWidth },
        {
          scale: 1, ease: "none",
          scrollTrigger: { trigger: mosaic, start: "top 50%", end: endAt(0), invalidateOnRefresh: true, ...scrub },
        });
      return () => document.documentElement.classList.remove("mosaic-scroll");
    }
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
  /* Envoi par FormSubmit (gratuit, sans serveur : compatible GitHub Pages).
     Sans JavaScript, l'attribut action du formulaire fait le même envoi. */
  const EMAIL = "wimbel.contact@gmail.com";
  const ENDPOINT = `https://formsubmit.co/ajax/${EMAIL}`;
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
    // Champ anti-robot (invisible, jamais rempli par un humain ni par le remplissage auto) :
    // s'il est rempli, on ne transmet rien, mais on n'abandonne jamais sans message.
    if (form.elements._honey.value) {
      form.reset();
      setStatus("Merci ! Votre demande a bien été envoyée. Nous revenons vers vous rapidement.", "ok");
      return;
    }

    // FormSubmit refuse les pages ouvertes en double-cliquant sur le fichier (file://)
    if (location.protocol === "file:") {
      setStatus(`Le formulaire ne fonctionne que sur le site en ligne. En attendant, écrivez-nous à ${EMAIL}.`, "error");
      return;
    }

    const data = new FormData(form);
    const payload = {
      _subject: data.get("_subject"),
      _template: "table",
      _replyto: data.get("email"),
      Nom: data.get("name"),
      Entreprise: data.get("company") || "—",
      Email: data.get("email"),
      Besoin: data.getAll("need").join(", ") || "Non précisé",
      Message: data.get("message"),
    };

    submitBtn.disabled = true;
    setStatus("Envoi en cours…");
    // FormSubmit peut mettre 1 à 2 minutes à répondre : on rassure le visiteur au bout
    // de 2 s, l'envoi se termine en arrière-plan (une erreur éventuelle reste affichée).
    const waitTimer = setTimeout(() => {
      setStatus("Merci ! Votre demande est prise en compte, l'envoi se termine en arrière-plan. Vous pouvez continuer votre visite.", "ok");
    }, 2000);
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
        const reason = String(json.message || `HTTP ${res.status}`);
        console.warn("FormSubmit :", reason);
        // Premier envoi : FormSubmit attend que le propriétaire active le formulaire par e-mail
        if (/activ/i.test(reason)) {
          setStatus(`Le formulaire est en cours d'activation. Merci de réessayer un peu plus tard, ou écrivez-nous à ${EMAIL}.`, "error");
          return;
        }
        throw new Error(reason);
      }
      form.reset();
      setStatus("Merci ! Votre demande a bien été envoyée. Nous revenons vers vous rapidement.", "ok");
      showToast("Demande envoyée, merci !");
    } catch (err) {
      console.warn("Envoi du formulaire impossible :", err);
      setStatus(`L'envoi n'a pas fonctionné. Écrivez-nous directement à ${EMAIL}.`, "error");
    } finally {
      clearTimeout(waitTimer);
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
