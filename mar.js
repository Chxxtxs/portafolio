/* El mar: línea, anzuelo, sonda, peces y algas en un solo lienzo. Sin librerías. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const lim = (v, a, b) => Math.min(b, Math.max(a, v));
  const mezcla = (a, b, t) => a + (b - a) * t;

  /* ---------- Idioma ---------- */
  const espanol = { titulo: document.title };
  $$("[data-i]").forEach(e => (espanol[e.dataset.i] = e.innerHTML));
  $$("[data-i-alt]").forEach(e => (espanol[e.dataset.iAlt] = e.alt));
  $$("[data-i-label]").forEach(e => (espanol[e.dataset.iLabel] = e.getAttribute("aria-label")));
  const boton = $(".idioma");
  let idioma = "es";
  const bPausa = $(".pausa");
  espanol.reanudar = "Mover el mar";
  const rotularPausa = () => (bPausa.textContent = (idioma === "en" ? INGLES : espanol)[pausa ? "reanudar" : "pausar"]);

  function ponerIdioma(l) {
    idioma = l;
    const t = l === "en" ? INGLES : espanol;
    document.documentElement.lang = l === "en" ? "en" : "es-CL";
    document.title = t.titulo;
    $$("[data-i]").forEach(e => (e.innerHTML = t[e.dataset.i]));
    $$("[data-i-alt]").forEach(e => (e.alt = t[e.dataset.iAlt]));
    $$("[data-i-label]").forEach(e => e.setAttribute("aria-label", t[e.dataset.iLabel]));
    rotularPausa();
    boton.textContent = l === "en" ? "Español" : "English";
    boton.lang = l === "en" ? "es" : "en";
    try { localStorage.setItem("idioma", l); } catch {}
    try { // así se puede compartir el enlace en inglés
      const url = new URL(location);
      l === "en" ? url.searchParams.set("lang", "en") : url.searchParams.delete("lang");
      history.replaceState(null, "", url);
    } catch {}
    medir();
  }
  boton.addEventListener("click", () => ponerIdioma(idioma === "es" ? "en" : "es"));

  /* ---------- Medidas de la página ---------- */
  const lienzo = $("#mar"), c = lienzo.getContext("2d");
  const sonda = $("#sonda"), sMetros = $("b", sonda), sFecha = $("span", sonda), punta = $("#punta");
  const quieto = matchMedia("(prefers-reduced-motion: reduce)");
  let pausa = false, antes = 0;
  const parado = () => pausa || quieto.matches;
  let W, H, alto, escala, hitos = [], reinales = [], zonas = {}, chico;

  const hoy = new Date();
  const mesesAtras = f => {
    if (!f.includes("-")) return +f;
    const [a, m] = f.split("-").map(Number);
    return Math.max(0, (hoy.getFullYear() - a) * 12 + hoy.getMonth() + 1 - m);
  };
  const arribaDe = e => e.getBoundingClientRect().top + scrollY;

  function medir() {
    const antesW = W, antesAlto = alto;
    W = document.documentElement.clientWidth; H = innerHeight;
    alto = document.documentElement.scrollHeight;
    chico = W <= 640;
    escala = Math.min(devicePixelRatio || 1, 1.75);
    lienzo.width = W * escala; lienzo.height = H * escala;
    // cada hito une una altura de la página con una profundidad (1 metro = 1 mes)
    hitos = [[0, 0]];
    $$("[data-fecha]").forEach(e => {
      const y = arribaDe(e);
      hitos.push([y + 20, mesesAtras(e.dataset.fecha)]);
      if (e.dataset.hasta) hitos.push([y + e.offsetHeight - 40, mesesAtras(e.dataset.hasta)]);
    });
    hitos.push([alto, hitos.at(-1)[1]]);
    for (let i = 1; i < hitos.length; i++) hitos[i][1] = Math.max(hitos[i][1], hitos[i - 1][1]);
    reinales = $$("[data-reinal]").map(e => {
      const r = document.createRange(); r.selectNodeContents(e);
      const b = [...r.getClientRects()][0];
      return { x: b.right + 14, y: b.top + scrollY + b.height * .55 };
    });
    const z = s => { const e = $(s); return [arribaDe(e), arribaDe(e) + e.offsetHeight]; };
    zonas = { portada: z(".presentacion"), abaqus: z(".z-abaqus"), usm: z(".z-usm"), epsa: z(".z-epsa"), habilidades: z(".z-habilidades"), formacion: z(".z-formacion"), contacto: z(".z-contacto") };
    if (W !== antesW || alto !== antesAlto) poblar(); // la barra del celular no reinicia los peces
    if (parado()) pintar(antes);
  }
  function profundidad(y) {
    for (let i = 1; i < hitos.length; i++) if (y <= hitos[i][0]) {
      const [y0, m0] = hitos[i - 1], [y1, m1] = hitos[i];
      return mezcla(m0, m1, (y - y0) / (y1 - y0 || 1));
    }
    return hitos.at(-1)[1];
  }

  /* ---------- Peces ---------- */
  // perfil: medio alto del cuerpo de la nariz (0) a la cola (1), en largos de pez
  const ESPECIES = {
    sardina: { perfil: [.012, .062, .092, .098, .086, .06, .032, .018], cola: .13, horq: .09, dorsal: [.42, .56, .05], onda: .05 },
    jurel:   { perfil: [.014, .075, .112, .118, .1, .066, .028, .014], cola: .17, horq: .13, dorsal: [.34, .8, .055], onda: .045 },
    corvina: { perfil: [.018, .088, .13, .138, .118, .084, .05, .036], cola: .14, horq: .02, dorsal: [.27, .84, .06], onda: .03 },
    merluza: { perfil: [.014, .066, .09, .09, .08, .062, .036, .022], cola: .11, horq: .01, dorsal: [.3, .86, .04], onda: .05 },
    congrio: { perfil: [.012, .03, .034, .032, .029, .023, .014, .002], cola: 0, horq: 0, dorsal: [.2, .98, .014], onda: .05 }
  };
  const interp = (p, s) => { // Catmull-Rom, para que el lomo salga curvo
    const i = s * (p.length - 1), k = Math.min(p.length - 2, i | 0), u = i - k;
    const a = p[Math.max(0, k - 1)], b = p[k], d = p[k + 1], e = p[Math.min(p.length - 1, k + 2)];
    return .5 * (2 * b + (d - a) * u + (2 * a - 5 * b + 4 * d - e) * u * u + (3 * b - a - 3 * d + e) * u * u * u);
  };

  function pez(x, y, largo, lado, ang, fase, esp, color, vientre, ojo, aleta) {
    const E = ESPECIES[esp], N = largo > 180 ? 32 : 16, aba = [];
    c.save(); c.translate(x, y); c.scale(lado * largo, largo); c.rotate(ang);
    // eje del cuerpo: la onda crece hacia la cola
    const eje = s => esp === "congrio" ? Math.sin(fase - s * 8) * E.onda * (.25 + s * .75) : Math.sin(fase - s * 4.6) * E.onda * s * s;
    const lomo = s => { const [a, b, h] = E.dorsal; return s > a && s < b ? h * Math.sin(Math.PI * Math.pow((s - a) / (b - a), .6)) : 0; };
    if (aleta) { // pez grande: la dorsal va aparte, con sus radios
      const [a, b] = E.dorsal; c.fillStyle = aleta; c.beginPath();
      for (let i = 0; i <= 24; i++) { const s = mezcla(a, b, i / 24); c.lineTo(.5 - s - .012, eje(s) - interp(E.perfil, s) - lomo(s) * (i % 2 ? .82 : 1.15)); }
      for (let i = 24; i >= 0; i--) { const s = mezcla(a, b, i / 24); c.lineTo(.5 - s, eje(s) - interp(E.perfil, s) + .02); }
      c.fill();
    }
    c.beginPath(); c.moveTo(.5, eje(0));
    for (let i = 0; i <= N; i++) {
      const s = i / N, m = interp(E.perfil, s), o = eje(s);
      c.lineTo(.5 - s, o - m - (aleta ? 0 : lomo(s)));
      aba.push([.5 - s, o + m * (s < .55 ? 1.06 : .95)]);
    }
    const oc = eje(1.12);
    if (E.cola) {
      c.quadraticCurveTo(-.56, oc - E.cola * .5, -.66, oc - E.cola);
      c.quadraticCurveTo(-.62 + E.horq * .2, oc - .02, -.62 + E.horq, oc);
      c.quadraticCurveTo(-.62 + E.horq * .2, oc + .02, -.66, oc + E.cola);
      c.quadraticCurveTo(-.56, oc + E.cola * .5, aba[N][0], aba[N][1]);
    }
    for (let i = N; i >= 0; i--) c.lineTo(...aba[i]);
    c.closePath();
    if (vientre) { const g = c.createLinearGradient(0, -.14, 0, .15); g.addColorStop(.2, color); g.addColorStop(1, vientre); c.fillStyle = g; } else c.fillStyle = color;
    c.fill();
    // aletas pélvica y anal
    if (esp !== "sardina" && esp !== "congrio") {
      c.fillStyle = aleta || color; c.beginPath();
      const p = eje(.36), q = eje(.68), mp = interp(E.perfil, .36), mq = interp(E.perfil, .68);
      c.moveTo(.18, p + mp * .9); c.lineTo(.03, p + mp + .07); c.lineTo(.08, p + mp * .9);
      c.moveTo(-.12, q + mq * .8); c.lineTo(-.26, q + mq + .05); c.lineTo(-.25, q + mq * .7); c.fill();
    }
    if (ojo) {
      c.fillStyle = ojo; c.beginPath(); c.arc(.4, eje(.1) - .018, .013, 0, 7); c.fill();
      c.strokeStyle = aleta || ojo; c.lineWidth = .005; c.beginPath(); c.arc(.33, eje(.24), .095, Math.PI - .85, Math.PI + .85); c.stroke();
      c.beginPath(); for (let i = 0; i <= 20; i++) { const s = mezcla(.28, .97, i / 20); c.lineTo(.5 - s, eje(s) - interp(E.perfil, s) * .32); } c.lineWidth = .0035; c.stroke();
      c.beginPath(); c.moveTo(.2, eje(.31) + .02); c.quadraticCurveTo(.1, eje(.4) + .015, .07, eje(.43) + .065); c.quadraticCurveTo(.13, eje(.37) + .07, .2, eje(.31) + .045); c.fillStyle = aleta || color; c.fill();
    }
    c.restore();
  }

  let peces = [], polvo = [], algas = [];
  let semilla = 7; const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647);
  function poblar() {
    semilla = 7; peces = [];
    const f = chico ? .55 : 1;
    const grupo = (esp, n, zona, largo, color, extra = {}) => {
      const [a, b] = zona, cy = mezcla(a, b, extra.en ?? .5), cx = W * (extra.x ?? .5), dir = azar() < .5 ? -1 : 1;
      const g = { x: cx, y: cy, a: a + 40, b: b - 40, dir, t: azar() * 9 };
      for (let i = 0; i < n; i++) {
        const p = { g, esp, color, vientre: extra.vientre, ojo: extra.ojo, dx: (azar() - .5) * (extra.ancho ?? 300) * (chico ? .6 : 1), dy: (azar() - .5) * (extra.alto ?? 120), vx: dir, vy: 0, largo: largo * mezcla(.8, 1.15, azar()) * (chico ? .75 : 1), fase: azar() * 6, vel: extra.vel ?? 38 };
        p.x = cx + p.dx; p.y = lim(cy + p.dy, g.a, g.b); // parten ya repartidos
        peces.push(p);
      }
    };
    const claro = "rgba(5,92,98,.3)", medio = "rgba(4,74,82,.26)", hondo = "rgba(140,232,216,.17)";
    const total = n => Math.max(1, Math.round(n * f));
    grupo("sardina", total(26), [zonas.portada[0] + 60, zonas.portada[1] + 120], 34, claro, { en: .7, x: .62, ancho: 330, alto: 130, vel: 46 });
    grupo("jurel", total(11), zonas.abaqus, 92, medio, { en: .3, x: .4, ancho: 620, alto: 220, vel: 44 });
    grupo("jurel", total(7), [zonas.abaqus[1] - 100, zonas.usm[0] + 60], 104, "rgba(3,60,70,.4)", { x: .5, ancho: 560, alto: 170, vel: 46 });
    grupo("corvina", total(3), zonas.usm, 210, hondo, { en: .8, x: .6, ancho: 520, alto: 130, vel: 20 });
    grupo("merluza", total(5), zonas.epsa, 150, hondo, { en: .85, x: .4, ancho: 620, alto: 160, vel: 26 });
    grupo("corvina", 1, zonas.contacto, chico ? 190 : 300, "rgba(127,229,209,.2)", { en: .74, x: .3, vel: 18 });
    grupo("congrio", 1, zonas.formacion, 330, hondo, { en: .93, x: .5, vel: 15 });

    polvo = Array.from({ length: chico ? 26 : 60 }, () => ({ x: azar() * W, y: azar() * H, r: .7 + azar() * 1.6, v: 3 + azar() * 7 }));
    // cochayuyo en el fondo
    algas = [];
    const mata = (x, n, h) => { for (let i = 0; i < n; i++) algas.push({ x: x + (azar() - .5) * 70, h: h * mezcla(.55, 1.1, azar()), g: 7 + azar() * 9, f: azar() * 6, i: (azar() - .5) * 50, t: azar() }); };
    if (chico) { mata(W * .08, 5, 190); mata(W * .4, 4, 120); }
    else { mata(W * .05, 7, 290); mata(W * .2, 5, 170); mata(W * .47, 5, 140); mata(W * .95, 8, 340); }
  }

  /* ---------- Línea y anzuelo ---------- */
  const anzuelo = { x: 0, y: 0, vx: 0, listo: false };
  const raton = { x: -999, y: -999 };
  addEventListener("pointermove", e => { if (e.pointerType === "mouse") { raton.x = e.clientX; raton.y = e.clientY; } }, { passive: true });

  function dibujarAnzuelo(x, y, giro, tinta) {
    c.save(); c.translate(x, y); c.rotate(giro);
    const k = chico ? .85 : 1.1; c.scale(k, k);
    c.fillStyle = tinta; c.beginPath(); c.ellipse(0, -14, 3, 7, 0, 0, 7); c.fill(); // plomada
    c.strokeStyle = tinta; c.lineWidth = 2.4; c.lineCap = c.lineJoin = "round";
    c.beginPath(); c.arc(0, 0, 3.2, 0, 7); c.stroke();
    c.beginPath(); c.moveTo(0, 3); c.lineTo(0, 24); c.arc(-9, 24, 9, 0, Math.PI * .98); c.lineTo(-18, 15); c.lineTo(-13, 20); c.stroke();
    c.restore();
  }

  let sPrevio = scrollY, empuje = 0;

  function pintar(ahora) {
    const dt = Math.min(.05, (ahora - antes) / 1000 || .016); antes = ahora;
    const t = ahora / 1000, s = scrollY, anima = !parado();
    c.setTransform(escala, 0, 0, escala, 0, 0); c.clearRect(0, 0, W, H);

    // el anzuelo baja con el scroll y descansa cerca del fondo
    const tope = alto - H, avance = lim(s / (tope || 1), 0, 1), fin = lim((s - (tope - H * .9)) / (H * .9), 0, 1);
    const carril = chico ? W - 22 : W - Math.max(90, W * .105);
    const xFin = chico ? W - 26 : W * .85;
    const pt = punta.getBoundingClientRect(), px = pt.left + pt.width / 2, py = pt.top + pt.height / 2;
    const inicio = lim(s / (H * .6), 0, 1);
    const metaX = mezcla(mezcla(px, carril, inicio), xFin, fin * fin * (3 - 2 * fin));
    const metaY = mezcla(H * (chico ? .84 : .74), H - (chico ? 175 : 210), fin);
    if (!anzuelo.listo) { anzuelo.x = metaX; anzuelo.listo = true; }
    empuje = mezcla(empuje, lim((s - sPrevio) / dt, -2600, 2600), .12); sPrevio = s;
    if (anima) {
      anzuelo.vx += ((metaX - anzuelo.x) * 26 - anzuelo.vx * 7) * dt; anzuelo.x += anzuelo.vx * dt;
    } else anzuelo.x = metaX;
    const vaiven = anima ? Math.sin(t * .9) * (chico ? 3 : 7) : 0;
    const ax = anzuelo.x + vaiven, ay = metaY - lim(empuje * .012, -26, 26);
    const ayDoc = ay + s, hondo = ayDoc > zonas.abaqus[1] + 120;
    const cuerda = hondo ? "rgba(239,255,250,.85)" : "rgba(3,43,51,.8)";

    // polvo marino: aparece al bajar
    const pv = lim((ayDoc - zonas.abaqus[1]) / 700, 0, 1);
    if (pv > 0) {
      c.fillStyle = `rgba(200,255,242,${.32 * pv})`;
      for (const p of polvo) {
        const y = (((p.y + (anima ? t * p.v : 0) - s * .35) % H) + H) % H;
        if (y + s < zonas.abaqus[1] + 200) continue;
        c.beginPath(); c.arc(p.x + Math.sin(t * .3 + p.y) * 8, y, p.r, 0, 7); c.fill();
      }
    }

    // haces de luz bajo la superficie
    const yLuz = zonas.portada[0] - s, fLuz = zonas.abaqus[0] + 420 - s;
    if (fLuz > 0) for (let i = 0; i < 5; i++) {
      const x0 = W * (.1 + i * .21) + Math.sin(t * .16 + i * 2) * 26, ancho = W * (.05 + (i % 3) * .02), cae = W * .13;
      const l = c.createLinearGradient(0, yLuz, 0, fLuz), f = .026 + .008 * Math.sin(t * .4 + i * 1.7);
      l.addColorStop(0, "rgba(239,255,250,0)"); l.addColorStop(.22, `rgba(239,255,250,${f})`); l.addColorStop(1, "rgba(239,255,250,0)");
      c.fillStyle = l;
      for (let k = 1; k <= 9; k++) { // capas anidadas: el borde del haz queda difuso
        const m = ancho * k / 9; c.beginPath();
        c.moveTo(x0 - m, yLuz); c.lineTo(x0 + m, yLuz); c.lineTo(x0 + m * 2.2 - cae, fLuz); c.lineTo(x0 - m * 2.2 - cae, fLuz); c.fill();
      }
    }

    // peces
    for (const p of peces) {
      const g = p.g;
      if (g.y - s < -500 || g.y - s > H + 500) continue;
      if (anima) {
        const mx = g.x + p.dx, my = lim(g.y + p.dy, g.a, g.b);
        let fx = (mx - p.x) * .5 + g.dir * p.vel, fy = (my - p.y) * .5 + Math.sin(t * .7 + p.fase) * 9;
        for (const o of peces) if (o !== p && o.g === g) { // que no se encimen
          const ddx = p.x - o.x, ddy = (p.y - o.y) * 2.2, d = Math.hypot(ddx, ddy), r = p.largo * .85;
          if (d < r) { const f = (1 - d / r) * 60; fx += (ddx / (d || 1)) * f; fy += (ddy / (d || 1) || .3) * f; }
        }
        for (const [hx, hy, r] of [[ax, ay + s, 130], [raton.x, raton.y + s, 120]]) {
          const ddx = p.x - hx, ddy = p.y - hy, d = Math.hypot(ddx, ddy);
          if (d < r && d > 0) { const f = (1 - d / r) * 330; fx += ddx / d * f; fy += ddy / d * f * .7; }
        }
        p.vx = mezcla(p.vx, fx, 1 - Math.pow(.12, dt)); p.vy = mezcla(p.vy, fy, 1 - Math.pow(.12, dt));
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.fase += dt * lim(Math.hypot(p.vx, p.vy) / p.largo * 7, 2, 16);
      } else if (!pausa) { p.x = g.x + p.dx; p.y = lim(g.y + p.dy, g.a, g.b); p.vx = g.dir * 10; p.vy = 0; }
      if (Math.abs(p.vx) > 9) p.lado = Math.sign(p.vx);
      const ang = lim(Math.atan2(p.vy * .5, Math.max(24, Math.abs(p.vx))), -.42, .42);
      pez(p.x, p.y - s, p.largo, p.lado || g.dir, ang, p.fase, p.esp, p.color, p.vientre, p.ojo);
    }
    if (anima) for (const g of new Set(peces.map(p => p.g))) {
      g.x += g.dir * 30 * dt;
      if (g.x > W + 420) g.dir = -1; else if (g.x < -420) g.dir = 1;
    }

    // fondo marino y cochayuyo
    if (s > tope - H) {
      const base = alto - s;
      const loma = (h, k, d, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, base + 2); for (let x = 0; x <= W + 24; x += 24) c.lineTo(x, base - h - Math.sin(x / k + d) * h * .3 - Math.sin(x / (k * .37) + d * 2) * h * .11); c.lineTo(W + 24, base + 2); c.fill(); };
      loma(chico ? 76 : 100, 260, 1, "#0a4a56");
      for (const a of algas) {
        const cl = a.t; c.strokeStyle = cl < .5 ? "#0c5f66" : "#107a7c"; c.lineCap = "round"; c.lineJoin = "round";
        const y0 = base - 22; let xa = a.x, ya = y0;
        for (let i = 1; i <= 9; i++) {
          const u = i / 9, o = anima ? Math.sin(t * .8 + a.f - u * 2.6) * 26 * u * u : 8 * u;
          const xn = a.x + a.i * u + o, yn = y0 - a.h * u;
          c.lineWidth = a.g * (1 - u * .72); c.beginPath(); c.moveTo(xa, ya); c.lineTo(xn, yn); c.stroke(); xa = xn; ya = yn;
        }
      }
      loma(chico ? 34 : 44, 190, 4, "#0d5a63");
    }

    // línea principal, desde la punta de la caña
    const arrX = mezcla(px, ax - vaiven * .4, inicio), arrY = py > -60 ? py : -60;
    const panza = lim(-anzuelo.vx * .12, -60, 60) + vaiven * .6;
    const cx = mezcla(arrX, ax, .55) + panza, cy = mezcla(arrY, ay, .5);
    const puntoEn = y => { // punto de la curva a una altura dada
      let a = 0, b = 1; for (let i = 0; i < 14; i++) { const m = (a + b) / 2, yy = (1 - m) ** 2 * arrY + 2 * (1 - m) * m * cy + m * m * (ay - 26); yy < y ? (a = m) : (b = m); }
      return (1 - a) ** 2 * arrX + 2 * (1 - a) * a * cx + a * a * ax;
    };
    c.strokeStyle = cuerda; c.lineWidth = 1.8; c.lineCap = "round";
    c.beginPath(); c.moveTo(arrX, arrY); c.quadraticCurveTo(cx, cy, ax, ay - 26); c.stroke();

    // reinales: cada título queda enganchado cuando el anzuelo pasa por su altura
    for (const r of reinales) {
      const y = r.y - s; if (y < -80 || y > H + 80) continue;
      const nace = y - (chico ? 22 : 46), q = lim((ay - 30 - nace) / 130, 0, 1);
      if (q <= 0) continue;
      const lx = puntoEn(nace), k = 1 - (1 - q) ** 3, fx = mezcla(lx, r.x + 9, k), fy = mezcla(nace, y, k);
      if (lx - r.x < 26) continue;
      const col = r.y > zonas.abaqus[1] + 60 ? "rgba(239,255,250,.85)" : "rgba(3,43,51,.8)";
      c.strokeStyle = col; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(lx, nace); c.quadraticCurveTo(mezcla(lx, fx, .5), nace + (y - nace) * .5 * k + 26 * k + (anima ? Math.sin(t + r.y) * 4 : 0), fx, fy); c.stroke();
      c.fillStyle = col; c.beginPath(); c.arc(lx, nace, 3, 0, 7); c.fill();
      if (k > .9) { c.lineWidth = 2.4; c.beginPath(); c.arc(r.x + 3, y + 1, 6, -.2, Math.PI * 1.05); c.stroke(); }
    }

    dibujarAnzuelo(ax, ay, lim(anzuelo.vx * .0012, -.35, .35), hondo ? "rgba(239,255,250,.95)" : "#032b33");

    // sonda
    const m = Math.round(profundidad(ayDoc));
    const d = new Date(hoy.getFullYear(), hoy.getMonth() - m, 1);
    const tm = m + " m";
    const tf = m === 0 ? (idioma === "en" ? "today" : "hoy") : m > 40 ? String(d.getFullYear()) : new Intl.DateTimeFormat(idioma === "en" ? "en" : "es-CL", { month: "short" }).format(d).replace(".", "") + (chico ? "\n" : " ") + d.getFullYear();
    if (sMetros.textContent !== tm) sMetros.textContent = tm;
    if (sFecha.textContent !== tf) sFecha.textContent = tf;
    sonda.classList.toggle("honda", hondo);
    const an = sonda.offsetWidth;
    const sx = chico ? W - an - 8 : ax + 20, sy = chico ? ay + 34 : ay - 8;
    sonda.style.transform = `translate(${Math.min(sx, W - an - 8).toFixed(1)}px,${sy.toFixed(1)}px)`;
  }

  /* ---------- Ciclo ---------- */
  let vivo = 0;
  const ciclo = a => { pintar(a); vivo = requestAnimationFrame(ciclo); };
  function arrancar() {
    cancelAnimationFrame(vivo);
    if (parado()) pintar(antes); else if (!document.hidden) { antes = performance.now(); vivo = requestAnimationFrame(ciclo); }
  }
  addEventListener("scroll", () => { if (parado()) pintar(antes); }, { passive: true });
  document.addEventListener("visibilitychange", arrancar);
  quieto.addEventListener("change", arrancar);
  bPausa.hidden = quieto.matches;
  bPausa.addEventListener("click", () => {
    pausa = !pausa;
    document.documentElement.classList.toggle("quieto", pausa);
    rotularPausa(); arrancar();
  });
  new ResizeObserver(medir).observe(document.body);
  addEventListener("resize", medir);
  document.fonts?.ready.then(medir);

  let guardado; try { guardado = localStorage.getItem("idioma"); } catch {}
  const pedido = new URLSearchParams(location.search).get("lang") || guardado;
  medir();
  if (pedido === "en") ponerIdioma("en");
  arrancar();
})();
