/*
 * Homepage hero: makes the polariton rings in the hero image travel outward
 * from the tip. The image itself is resampled in a small WebGL shader, so with
 * no WebGL, no JS or reduced motion the CSS background image simply stays still.
 */
(function (global) {
  const IMAGE_URL = "assets/img/home-hero.webp";
  const STORAGE_KEY = "hero-motion";
  const FRAME_MS = 1000 / 30;

  const VERTEX = `
    attribute vec2 pos;
    varying vec2 uv;
    void main() {
      uv = vec2(pos.x * 0.5 + 0.5, 0.5 - pos.y * 0.5);
      gl_Position = vec4(pos, 0.0, 1.0);
    }`;

  // Coordinates below are pixels of the 1536 x 1024 hero image.
  const FRAGMENT = `
    precision highp float;
    varying vec2 uv;
    uniform sampler2D image;
    uniform float time;
    const vec2 SIZE = vec2(1536.0, 1024.0);
    const vec2 SOURCE = vec2(933.0, 572.0);
    const vec2 TIP = vec2(918.0, 412.0);
    const float TILT = 3.0;
    const float TAU = 6.2831853;

    vec3 look(vec2 p) { return texture2D(image, p / SIZE).rgb; }

    void main() {
      vec2 p = uv * SIZE;

      // Far surface: the mesh on the right swells gently.
      float mesh = smoothstep(1180.0, 1400.0, p.x) * smoothstep(400.0, 470.0, p.y)
        * (1.0 - smoothstep(700.0, 900.0, p.y));
      p.y += 5.0 * mesh * sin((p.x - SOURCE.x) * 0.018 - time * 1.1);
      vec3 color = look(p);

      // Distance from the source on the tilted surface.
      vec2 d = p - SOURCE;
      float r = length(vec2(d.x, d.y * TILT));
      vec2 dir = d / max(r, 1.0);

      // Ring spacing as painted: wider towards the viewer.
      float spacing = 39.0 + 25.0 * max(0.0, dir.y * TILT);

      // Slide the painted rings outward. The two copies are always exactly one
      // spacing apart, so their rings coincide and the loop has no visible seam.
      float cycle = fract(time * 0.2);
      float cycle2 = fract(cycle + 0.5);
      float shift = (cycle - 0.5) * 2.0 * spacing;
      float shift2 = (cycle2 - 0.5) * 2.0 * spacing;
      vec3 flow = mix(
        look(SOURCE + dir * max(r - shift, 0.0)),
        look(SOURCE + dir * max(r - shift2, 0.0)),
        abs(2.0 * cycle - 1.0)
      );

      // Decaying crests launched by the tip, at the same speed as the rings.
      float crest = 0.5 + 0.5 * cos(TAU * (r / spacing - time * 0.4));
      flow *= 0.86 + 0.42 * crest * exp(-r / 260.0);

      float rings = smoothstep(28.0, 70.0, r) * (1.0 - smoothstep(330.0, 440.0, r))
        * smoothstep(528.0, 556.0, p.y);
      color = mix(color, flow, rings);

      // The tip glow breathes at the launch rate.
      float glow = exp(-length(p - TIP) / 38.0) + 0.7 * exp(-r / 45.0);
      color *= 1.0 + 0.16 * glow * sin(TAU * time * 0.4);

      gl_FragColor = vec4(color, 1.0);
    }`;

  function createProgram(gl) {
    const program = gl.createProgram();
    [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]].forEach(([type, source]) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    });
    gl.linkProgram(program);
    return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
  }

  function setupScene(gl, image) {
    const program = createProgram(gl);
    if (!program) return null;
    gl.useProgram(program);

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const pos = gl.getAttribLocation(program, "pos");
    gl.enableVertexAttribArray(pos);
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);

    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((key) =>
      gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE),
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);

    const timeLocation = gl.getUniformLocation(program, "time");
    return (seconds) => {
      gl.uniform1f(timeLocation, seconds);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }

  function start(hero, image, reducedMotion) {
    const canvas = document.createElement("canvas");
    canvas.className = "hero__waves";
    canvas.setAttribute("aria-hidden", "true");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const gl = canvas.getContext("webgl", { alpha: false, antialias: false });
    const draw = gl && setupScene(gl, image);
    if (!draw) return;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "hero__motion";

    let paused = global.StorageUtil?.get(STORAGE_KEY, "on") === "off";
    let visible = true;
    let frame = 0;
    let last = 0;
    // At 2.5 s the shifted rings sit exactly where they were painted.
    let seconds = 2.5;

    const tick = (now) => {
      frame = global.requestAnimationFrame(tick);
      const elapsed = now - last;
      if (elapsed < FRAME_MS - 2) return;
      last = now;
      seconds += Math.min(elapsed, 100) / 1000;
      draw(seconds % 1000);
    };

    const update = () => {
      const run = !paused && visible && !document.hidden && !reducedMotion.matches;
      if (run && !frame) {
        last = performance.now();
        frame = global.requestAnimationFrame(tick);
      } else if (!run && frame) {
        global.cancelAnimationFrame(frame);
        frame = 0;
      }
      canvas.hidden = reducedMotion.matches;
      button.hidden = reducedMotion.matches;
      button.textContent = paused ? "Play motion" : "Pause motion";
    };

    button.addEventListener("click", () => {
      paused = !paused;
      global.StorageUtil?.set(STORAGE_KEY, paused ? "off" : "on");
      update();
    });
    canvas.addEventListener("webglcontextlost", () => {
      paused = true;
      update();
      canvas.remove();
      button.remove();
    });
    document.addEventListener("visibilitychange", update);
    reducedMotion.addEventListener?.("change", update);
    if ("IntersectionObserver" in global) {
      new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        update();
      }).observe(hero);
    }

    draw(seconds);
    hero.prepend(canvas);
    hero.append(button);
    update();
  }

  function init() {
    const hero = document.querySelector("#home-page .hero");
    if (!hero || !global.WebGLRenderingContext) return;
    const reducedMotion = global.matchMedia("(prefers-reduced-motion: reduce)");
    const image = new Image();
    image.addEventListener("load", () => start(hero, image, reducedMotion));
    image.src = IMAGE_URL;
  }

  global.HeroWaves = { init };
})(window);
