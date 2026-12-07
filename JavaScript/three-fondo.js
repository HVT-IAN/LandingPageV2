(() => {
    const canvas = document.getElementById("fondoThreeBlog");
    if (!canvas || typeof THREE === "undefined") {
        return;
    }

    // Verificar soporte WebGL antes de instanciar el renderer
    let gl = null;
    try {
        gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
    } catch (_) {
        gl = null;
    }
    if (!gl) {
        return;
    }

    let renderer;
    try {
        renderer = new THREE.WebGLRenderer({
            canvas,
            alpha: true,
            antialias: true,
            powerPreference: "low-power"
        });
    } catch (_) {
        return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight, false);

    const escena = new THREE.Scene();
    const camara = new THREE.PerspectiveCamera(
        55,
        window.innerWidth / window.innerHeight,
        0.1,
        100
    );
    camara.position.z = 14;

    // Campo sutil de partículas en tonos turquesa y ámbar suave
    const cantidad = 140;
    const posiciones = new Float32Array(cantidad * 3);
    const colores = new Float32Array(cantidad * 3);
    const velocidades = new Float32Array(cantidad);

    const colorTurquesa = new THREE.Color(0x0f766e);
    const colorAmbar = new THREE.Color(0xb45309);
    const colorGris = new THREE.Color(0x64748b);

    for (let i = 0; i < cantidad; i++) {
        const i3 = i * 3;
        posiciones[i3] = (Math.random() - 0.5) * 26;
        posiciones[i3 + 1] = (Math.random() - 0.5) * 18;
        posiciones[i3 + 2] = (Math.random() - 0.5) * 10;
        velocidades[i] = 0.0015 + Math.random() * 0.0025;

        const selector = i % 5;
        const c = selector === 0 ? colorAmbar : selector <= 2 ? colorTurquesa : colorGris;
        colores[i3] = c.r;
        colores[i3 + 1] = c.g;
        colores[i3 + 2] = c.b;
    }

    const geometria = new THREE.BufferGeometry();
    geometria.setAttribute("position", new THREE.BufferAttribute(posiciones, 3));
    geometria.setAttribute("color", new THREE.BufferAttribute(colores, 3));

    const material = new THREE.PointsMaterial({
        size: 0.09,
        vertexColors: true,
        transparent: true,
        opacity: 0.35,
        depthWrite: false
    });

    const puntos = new THREE.Points(geometria, material);
    escena.add(puntos);

    const mediaMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)");
    let animacionId = null;
    let contextoPerdido = false;

    function renderizarUnaVez() {
        if (!contextoPerdido) {
            renderer.render(escena, camara);
        }
    }

    function animar() {
        if (contextoPerdido || document.hidden || mediaMovimiento.matches) {
            animacionId = null;
            return;
        }

        const attr = geometria.getAttribute("position");
        for (let i = 0; i < cantidad; i++) {
            const idx = i * 3 + 1;
            attr.array[idx] += velocidades[i];
            if (attr.array[idx] > 9) {
                attr.array[idx] = -9;
            }
        }
        attr.needsUpdate = true;

        puntos.rotation.y += 0.00035;
        renderer.render(escena, camara);
        animacionId = window.requestAnimationFrame(animar);
    }

    function iniciarAnimacion() {
        if (mediaMovimiento.matches || document.hidden || contextoPerdido) {
            renderizarUnaVez();
            return;
        }
        if (animacionId === null) {
            animacionId = window.requestAnimationFrame(animar);
        }
    }

    function detenerAnimacion() {
        if (animacionId !== null) {
            window.cancelAnimationFrame(animacionId);
            animacionId = null;
        }
    }

    window.addEventListener("resize", () => {
        camara.aspect = window.innerWidth / window.innerHeight;
        camara.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight, false);
        renderizarUnaVez();
    });

    document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
            detenerAnimacion();
        } else {
            iniciarAnimacion();
        }
    });

    if (typeof mediaMovimiento.addEventListener === "function") {
        mediaMovimiento.addEventListener("change", () => {
            if (mediaMovimiento.matches) {
                detenerAnimacion();
                renderizarUnaVez();
            } else {
                iniciarAnimacion();
            }
        });
    }

    canvas.addEventListener("webglcontextlost", (evento) => {
        evento.preventDefault();
        contextoPerdido = true;
        detenerAnimacion();
    });

    canvas.addEventListener("webglcontextrestored", () => {
        contextoPerdido = false;
        iniciarAnimacion();
    });

    iniciarAnimacion();
})();
