(() => {
  const S = window.SITE || {};
  const reduzir = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const celular = matchMedia("(max-width: 760px)").matches;
  const limitar = (v) => Math.min(1, Math.max(0, v));

  /* ── WhatsApp ── */
  const num = String(S.whatsapp?.numero || "").replace(/\D/g, "");
  const linkWhats = `https://wa.me/${num}?text=${encodeURIComponent(S.whatsapp?.mensagem || "")}`;
  if (num) document.querySelectorAll("[data-whats], .whats").forEach((a) => (a.href = linkWhats));

  /* ── Rolagem que toca o vídeo ── */
  const cine = document.querySelector(".cine");
  const canvas = cine?.querySelector(".cine-canvas");
  if (canvas && S.frames?.total) {
    const ctx = canvas.getContext("2d");
    const total = S.frames.total;
    const padrao = celular ? S.frames.mobile : S.frames.desktop;
    const quadros = new Array(total);
    const momentos = [...cine.querySelectorAll(".momento")];
    const hud = cine.querySelector(".hud");
    const cena = cine.querySelector(".hud-cena b");
    const cortes = S.cortes || [];
    let atual = 0, desenhado = -1;

    const pronto = (i) => quadros[i]?.complete && quadros[i].naturalWidth;
    const maisProximo = (i) => {
      for (let d = 0; d < total; d++) {
        if (pronto(i - d)) return i - d;
        if (pronto(i + d)) return i + d;
      }
      return -1;
    };
    function desenhar(i, forcar) {
      const j = maisProximo(i);
      if (j < 0 || (j === desenhado && !forcar)) return;
      const img = quadros[j];
      const escala = Math.max(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight);
      const w = img.naturalWidth * escala, h = img.naturalHeight * escala;
      ctx.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
      desenhado = j;
    }
    const carregar = (i) => {
      if (quadros[i]) return;
      const img = new Image();
      img.onload = () => { if (Math.round(atual) === i || desenhado === -1) desenhar(i, true); };
      img.src = padrao.replace("{n}", String(i + 1).padStart(4, "0"));
      quadros[i] = img;
    };

    carregar(0);
    if (!reduzir) {
      // passadas 1/8, 1/4, 1/2, todas: cobre o filme inteiro cedo
      const fila = new Set();
      for (const passo of [8, 4, 2, 1]) for (let i = 0; i < total; i += passo) fila.add(i);
      const lista = [...fila];
      let k = 0;
      const lote = () => { for (let n = 0; n < 6 && k < lista.length; n++) carregar(lista[k++]); if (k < lista.length) setTimeout(lote, 40); };
      lote();
    }

    const momentoEm = (p) => {
      for (const m of momentos) {
        const de = +m.dataset.de, ate = +m.dataset.ate;
        m.classList.toggle("ativo", p >= de && (p < ate || ate >= 1));
      }
      hud.style.setProperty("--p", p);
      cena.textContent = String(1 + cortes.filter((c) => p >= c).length).padStart(2, "0");
    };
    const progresso = () => limitar(-cine.getBoundingClientRect().top / (cine.offsetHeight - innerHeight || 1));
    const ajustar = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      desenhar(Math.round(atual), true);
    };
    const quadro = () => {
      const alvo = progresso() * (total - 1);
      atual += (alvo - atual) * 0.18;
      if (Math.abs(alvo - atual) < 0.05) atual = alvo;
      desenhar(Math.round(atual));
      momentoEm(atual / (total - 1));
      requestAnimationFrame(quadro);
    };
    addEventListener("resize", ajustar);
    ajustar();
    if (reduzir) momentoEm(0);
    else requestAnimationFrame(quadro);
  }

  /* ── Barra de progresso, topo e linha do tempo ── */
  const topo = document.querySelector(".topo");
  const barra = document.querySelector(".progresso");
  const linha = document.querySelector(".linha-tempo");
  const aoRolar = () => {
    topo.classList.toggle("rolou", scrollY > 40);
    barra.style.transform = `scaleX(${limitar(scrollY / (document.documentElement.scrollHeight - innerHeight || 1))})`;
    if (linha) {
      const r = linha.getBoundingClientRect();
      const p = reduzir ? 1 : limitar((innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.15));
      linha.style.setProperty("--p", p);
      const itens = linha.children;
      [...itens].forEach((li, i) => li.classList.toggle("feito", p > 0 && p >= i / (itens.length - 1) - 0.02));
    }
  };
  addEventListener("scroll", aoRolar, { passive: true });
  aoRolar();

  /* O botão flutuante se recolhe sobre o formulário para não cobrir o "Enviar" */
  const whats = document.querySelector(".whats");
  const form = document.querySelector(".form");
  if (form) new IntersectionObserver(([e]) => whats.classList.toggle("recolhido", e.isIntersecting)).observe(form);

  /* ── Revelar ao rolar ── (as obras usam a grade como gatilho: elemento recortado não "aparece") */
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    if (e.target.classList.contains("galeria-item")) e.target.firstElementChild.classList.add("visto");
    else e.target.classList.add("visto");
    io.unobserve(e.target);
  }), { threshold: 0.12 });
  document.querySelectorAll(".revelar").forEach((el) => io.observe(el));
  document.querySelectorAll(".obra").forEach((obra) => {
    const caixa = document.createElement("div");
    caixa.className = "galeria-item" + (obra.classList.contains("obra--larga") ? " galeria-item--larga" : "");
    obra.replaceWith(caixa);
    caixa.append(obra);
    io.observe(caixa);
  });
  document.querySelectorAll("[data-ano]").forEach((el) => (el.textContent = new Date().getFullYear()));

  /* ── Cartões: luz no cursor e pré-seleção do momento no formulário ── */
  document.querySelectorAll(".cartao, .servico").forEach((c) => c.addEventListener("pointermove", (e) => {
    const r = c.getBoundingClientRect();
    c.style.setProperty("--mx", `${e.clientX - r.left}px`);
    c.style.setProperty("--my", `${e.clientY - r.top}px`);
  }));
  document.querySelectorAll("[data-momento]").forEach((c) => c.addEventListener("click", () => {
    const campo = form?.elements.momento;
    if (campo) campo.value = c.dataset.momento;
  }));

  /* ── Formulário → e-mail ── */
  if (form && S.contato) {
    const status = form.querySelector(".form-status");
    const botao = form.querySelector("button[type=submit]");
    const avisar = (txt, tipo) => { status.textContent = txt; status.className = `form-status campo--inteiro ${tipo || ""}`; };

    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      if (form.elements._honey.value) return;
      let valido = true;
      form.querySelectorAll("[required]").forEach((c) => {
        const ok = c.type === "email" ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.value) : c.value.trim().length > 1;
        c.closest(".campo").classList.toggle("erro", !ok);
        if (!ok) valido = false;
      });
      if (!valido) return avisar("Confira os campos destacados.", "falha");

      const dados = Object.fromEntries(new FormData(form));
      delete dados._honey;
      const assunto = S.contato.assunto;
      const web3 = S.contato.web3formsChave;
      const url = web3 ? "https://api.web3forms.com/submit" : `https://formsubmit.co/ajax/${encodeURIComponent(S.contato.email)}`;
      const corpo = web3
        ? { access_key: web3, subject: assunto, from_name: S.nome, ...dados }
        : { _subject: assunto, _template: "table", _captcha: "false", ...dados };

      botao.disabled = true;
      avisar("Enviando…");
      try {
        const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(corpo) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || j.success === false || j.success === "false") throw new Error(j.message || r.status);
        form.reset();
        avisar("Recebemos seu contato. Em breve falamos com você.", "ok");
      } catch (e) {
        console.warn("Falha no envio do formulário:", e);
        avisar("Não foi possível enviar agora. Chame a gente no WhatsApp.", "falha");
      } finally {
        botao.disabled = false;
      }
    });
  }
})();
