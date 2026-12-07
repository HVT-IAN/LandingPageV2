(() => {
    const ES_LOCAL = ["127.0.0.1", "localhost"].includes(window.location.hostname);
    const API_BASE = ES_LOCAL
        ? "http://127.0.0.1:8000/api/v1/public"
        : "https://cms-landingandblog.onrender.com/api/v1/public";

    // --- Analítica anónima del DevBlog (sin cookies persistentes) ---
    const ANALITICA_ACTIVA = !["1", "yes"].includes(navigator.doNotTrack || "");
    const ANALITICA_CLAVE = "devblog_analitica_sesion";
    let sesionAnalitica = null;

    function idSesionAnalitica() {
        if (sesionAnalitica) return sesionAnalitica;
        try {
            let guardado = sessionStorage.getItem(ANALITICA_CLAVE);
            if (!guardado) {
                guardado = (crypto.randomUUID && crypto.randomUUID())
                    || "s-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
                sessionStorage.setItem(ANALITICA_CLAVE, guardado);
            }
            sesionAnalitica = guardado;
        } catch (_) {
            sesionAnalitica = "s-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
        }
        return sesionAnalitica;
    }

    function hostReferente() {
        try {
            if (!document.referrer) return "";
            return new URL(document.referrer).hostname;
        } catch (_) {
            return "";
        }
    }

    function enviarEvento(nombre, extra) {
        if (!ANALITICA_ACTIVA) return;
        const cuerpo = JSON.stringify({
            event: nombre,
            session_id: idSesionAnalitica(),
            page: "devblog",
            path: location.pathname || "/",
            section: "",
            project_slug: "",
            referrer_host: "",
            target: "",
            ...(extra || {})
        });
        try {
            if (navigator.sendBeacon) {
                const blob = new Blob([cuerpo], { type: "application/json" });
                if (navigator.sendBeacon(API_BASE + "/analytics", blob)) return;
            }
            fetch(API_BASE + "/analytics", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: cuerpo,
                keepalive: true
            }).catch(() => {});
        } catch (_) {
            // La analítica nunca debe romper la página.
        }
    }

    const TIMEOUT_MS = 70000;
    const CACHE_KEY = "devblog_cache_v1";
    const CACHE_TTL_MS = 1000 * 60 * 15; // 15 minutos

    const listaPostsEl = document.getElementById("listaPosts");
    const estadoBlogEl = document.getElementById("estadoBlog");
    const estadoMensajeEl = document.getElementById("estadoMensaje");
    const botonReintentarEl = document.getElementById("botonReintentar");

    const modalEl = document.getElementById("modalPost");
    const modalPanelEl = modalEl ? modalEl.querySelector(".modalPost__panel") : null;
    const modalTituloEl = document.getElementById("modalTitulo");
    const modalFechaEl = document.getElementById("modalFecha");
    const modalTagsEl = document.getElementById("modalTags");
    const modalContenidoEl = document.getElementById("modalContenido");
    const cerrarModalBtn = document.getElementById("cerrarModal");

    let todosLosPosts = [];
    let ultimoElementoFoco = null;

    function mostrarEstado(mensaje, mostrarReintentar = false) {
        if (!estadoBlogEl || !estadoMensajeEl) return;
        estadoMensajeEl.textContent = mensaje;
        estadoBlogEl.hidden = false;
        if (botonReintentarEl) {
            botonReintentarEl.hidden = !mostrarReintentar;
        }
    }

    function ocultarEstado() {
        if (estadoBlogEl) {
            estadoBlogEl.hidden = true;
        }
    }

    function leerCache() {
        try {
            const raw = localStorage.getItem(CACHE_KEY);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (!parsed || !Array.isArray(parsed.posts)) return null;
            if (Date.now() - parsed.timestamp > CACHE_TTL_MS) return null;
            return parsed.posts;
        } catch (_) {
            return null;
        }
    }

    function guardarCache(posts) {
        try {
            localStorage.setItem(
                CACHE_KEY,
                JSON.stringify({ timestamp: Date.now(), posts })
            );
        } catch (_) {
            // Ignorar errores de cuota o modo privado
        }
    }

    async function fetchConTimeout(url, timeoutMs = TIMEOUT_MS) {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), timeoutMs);
        try {
            const resp = await fetch(url, { signal: controller.signal });
            if (!resp.ok) {
                throw new Error(`HTTP ${resp.status}`);
            }
            return await resp.json();
        } finally {
            window.clearTimeout(timer);
        }
    }

    function sanitizarHtml(html) {
        const parser = new DOMParser();
        const doc = parser.parseFromString(html || "", "text/html");
        const etiquetasProhibidas = ["script", "iframe", "object", "embed", "style", "link", "meta"];

        etiquetasProhibidas.forEach((tag) => {
            doc.querySelectorAll(tag).forEach((el) => el.remove());
        });

        doc.body.querySelectorAll("*").forEach((el) => {
            [...el.attributes].forEach((attr) => {
                const nombre = attr.name.toLowerCase();
                const valor = attr.value.trim().toLowerCase();
                if (nombre.startsWith("on")) {
                    el.removeAttribute(attr.name);
                } else if ((nombre === "href" || nombre === "src") && valor.startsWith("javascript:")) {
                    el.removeAttribute(attr.name);
                }
            });
        });

        return doc.body.innerHTML;
    }

    function renderizarPosts() {
        if (!listaPostsEl) return;
        const filtrados = todosLosPosts;

        listaPostsEl.innerHTML = "";

        if (filtrados.length === 0) {
            mostrarEstado("No hay artículos publicados para esta etiqueta.", false);
            return;
        }

        ocultarEstado();

        filtrados.forEach((post) => {
            const card = document.createElement("article");
            card.className = "tarjetaPost";

            const cuerpo = document.createElement("div");

            const fecha = document.createElement("time");
            fecha.className = "tarjetaPost__fecha";
            fecha.textContent = post.dateLabel || "";
            cuerpo.appendChild(fecha);

            const titulo = document.createElement("h3");
            titulo.className = "tarjetaPost__titulo";
            titulo.textContent = post.title || "Sin título";
            cuerpo.appendChild(titulo);

            const excerpt = document.createElement("p");
            excerpt.className = "tarjetaPost__excerpt";
            excerpt.textContent = post.excerpt || "";
            cuerpo.appendChild(excerpt);

            if (Array.isArray(post.tags) && post.tags.length > 0) {
                const tagsWrap = document.createElement("div");
                tagsWrap.className = "tarjetaPost__tags";
                post.tags.forEach((t) => {
                    const span = document.createElement("span");
                    span.className = "etiquetaMini";
                    span.textContent = `#${t}`;
                    tagsWrap.appendChild(span);
                });
                cuerpo.appendChild(tagsWrap);
            }

            const pie = document.createElement("div");
            pie.className = "tarjetaPost__pie";

            const btnLeer = document.createElement("button");
            btnLeer.type = "button";
            btnLeer.className = "botonTriangular";
            btnLeer.innerHTML = `<span class="botonTriangular__texto">Leer →</span>`;
            btnLeer.addEventListener("click", () => abrirPost(post, btnLeer));

            pie.appendChild(btnLeer);
            card.appendChild(cuerpo);
            card.appendChild(pie);
            listaPostsEl.appendChild(card);
        });
    }

    function actualizarUrlPost(slug) {
        const url = new URL(window.location.href);
        if (slug) {
            url.searchParams.set("post", slug);
        } else {
            url.searchParams.delete("post");
        }
        window.history.replaceState(null, "", url.toString());
    }

    function abrirPost(post, origenEl = null) {
        if (!modalEl || !post) return;
        ultimoElementoFoco = origenEl || document.activeElement;

        if (modalTituloEl) modalTituloEl.textContent = post.title || "";
        if (modalFechaEl) modalFechaEl.textContent = post.dateLabel || "";
        if (modalTagsEl) {
            modalTagsEl.innerHTML = "";
            if (Array.isArray(post.tags)) {
                post.tags.forEach((t) => {
                    const span = document.createElement("span");
                    span.className = "etiquetaMini";
                    span.textContent = `#${t}`;
                    modalTagsEl.appendChild(span);
                });
            }
        }
        if (modalContenidoEl) {
            modalContenidoEl.innerHTML = sanitizarHtml(post.contentHtml || "");
        }

        if (post.slug) {
            enviarEvento("section_view", { section: "post:" + post.slug });
        }

        modalEl.hidden = false;
        document.body.style.overflow = "hidden";
        actualizarUrlPost(post.slug);

        if (modalPanelEl) {
            modalPanelEl.focus();
        }
    }

    function cerrarModal() {
        if (!modalEl || modalEl.hidden) return;
        modalEl.hidden = true;
        document.body.style.overflow = "";
        actualizarUrlPost(null);
        if (ultimoElementoFoco && typeof ultimoElementoFoco.focus === "function") {
            ultimoElementoFoco.focus();
        }
    }

    if (modalEl) {
        modalEl.addEventListener("click", (e) => {
            if (e.target && e.target.hasAttribute("data-cerrar-modal")) {
                cerrarModal();
            }
        });
    }

    if (cerrarModalBtn) {
        cerrarModalBtn.addEventListener("click", cerrarModal);
    }

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && modalEl && !modalEl.hidden) {
            cerrarModal();
        }
    });

    async function cargarPosts() {
        const params = new URLSearchParams(window.location.search);
        const usarFixture = params.get("fixture") === "1";

        mostrarEstado("Cargando artículos... (el servidor puede tardar unos segundos en despertar)", false);

        if (usarFixture) {
            try {
                const data = await fetchConTimeout("devblog-fixture.json", 10000);
                todosLosPosts = Array.isArray(data.posts) ? data.posts : [];
                renderizarPosts();
                abrirPostDesdeUrl();
                return;
            } catch (_) {
                mostrarEstado("No se pudo cargar el fixture local.", true);
                return;
            }
        }

        // Mostrar caché si existe mientras se consulta la API
        const cache = leerCache();
        if (cache && cache.length > 0) {
            todosLosPosts = cache;
            renderizarPosts();
        }

        try {
            const data = await fetchConTimeout(`${API_BASE}/blog`, TIMEOUT_MS);
            const posts = Array.isArray(data.posts) ? data.posts : [];
            todosLosPosts = posts;
            guardarCache(posts);
            renderizarPosts();
            abrirPostDesdeUrl();
        } catch (_) {
            // Fallback al fixture local si la API no responde y no había caché
            if (todosLosPosts.length === 0) {
                try {
                    const fallback = await fetchConTimeout("devblog-fixture.json", 5000);
                    todosLosPosts = Array.isArray(fallback.posts) ? fallback.posts : [];
                    renderizarPosts();
                    abrirPostDesdeUrl();
                    return;
                } catch (_) {
                    mostrarEstado("No se pudieron cargar los artículos. Verifica tu conexión e intenta de nuevo.", true);
                }
            }
        }
    }

    function abrirPostDesdeUrl() {
        const params = new URLSearchParams(window.location.search);
        const slug = params.get("post");
        if (!slug) return;
        const encontrado = todosLosPosts.find((p) => p.slug === slug);
        if (encontrado) {
            abrirPost(encontrado);
        }
    }

    if (botonReintentarEl) {
        botonReintentarEl.addEventListener("click", cargarPosts);
    }

    enviarEvento("page_view", { referrer_host: hostReferente() });
    cargarPosts();
})();
