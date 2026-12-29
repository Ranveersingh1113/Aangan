"use client";
import * as T from "three";
import { radioKeys } from "../lib/controlHints";
import { useEffect, useRef, useState } from "react";

type Props = {
  screen: string[];
  volume: number;
  pressed: string;
  onAction: (id: string, value?: number) => void;
};
const pi = Math.PI;
function surface(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  const texture = new T.CanvasTexture(c);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return { ctx, texture };
}

function build(
  canvas: HTMLCanvasElement,
  renderer: T.WebGLRenderer,
  initial: Props,
) {
  let props = initial,
    alive = true,
    frame = 0;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(15, 1.65, 0.1, 80);
  function paint() {
    if (!frame && alive)
      frame = requestAnimationFrame(() => {
        frame = 0;
        renderer.render(scene, camera);
      });
  }
  const loader = new T.TextureLoader();
  function image(name: string) {
    const t = loader.load("/radio/" + name, paint);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }
  const wood = image("teak.jpg");
  const enamel = (color: string, shininess = 32, specular = 0x29231a) =>
    new T.MeshPhongMaterial({ color, shininess, specular });
  const timber = new T.MeshPhongMaterial({
    map: wood,
    shininess: 19,
    specular: 0x2a221b,
  });
  const ebony = enamel("#261710"),
    ivory = enamel("#ffe5b7"),
    red = enamel("#b72e18");
  const cap = surface(512, 512);
  const grad = cap.ctx.createLinearGradient(162, 0, 338, 512);
  [
    "#57371d",
    "#e7aa5a",
    "#fff9cb",
    "#ffd681",
    "#834a17",
    "#d09e54",
    "#fff4ce",
    "#765128",
    "#ffeaba",
    "#b38942",
    "#5a381a",
  ].forEach((c, i) => grad.addColorStop(i / 10, c));
  cap.ctx.fillStyle = grad;
  cap.ctx.fillRect(0, 0, 512, 512);
  const brass = new T.MeshMatcapMaterial({ matcap: cap.texture });
  const darkGold = enamel("#a2723c");
  function mesh(
    g: T.BufferGeometry,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    parent: T.Object3D = scene,
  ) {
    const o = new T.Mesh(g, m);
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  }
  // Mill the cabinet, trim and escutcheons from rounded profiles.
  function slab(
    w: number,
    h: number,
    d: number,
    r: number,
    b: number,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    parent: T.Object3D = scene,
  ) {
    const a = w / 2 - b,
      c = h / 2 - b,
      k = r - b;
    const path = new T.Shape();
    path.moveTo(-a + k, -c);
    path.lineTo(a - k, -c);
    path.absarc(a - k, -c + k, k, -pi / 2, 0, false);
    path.absarc(a - k, c - k, k, 0, pi / 2, false);
    path.absarc(-a + k, c - k, k, pi / 2, pi, false);
    path.absarc(-a + k, -c + k, k, pi, pi * 1.5, false);
    path.closePath();
    const g = new T.ExtrudeGeometry(path, {
      depth: d - b * 2,
      bevelSegments: 6,
      bevelSize: b,
      bevelThickness: b,
      curveSegments: 10,
    });
    g.center();
    const { position: p, uv } = g.attributes;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i),
        v = p.getY(i),
        s = p.getZ(i);
      if (m === timber)
        uv.setXY(
          i,
          0.5 + (u * 0.76 + s * 0.54) / 8.1,
          0.5 + (v * 0.88 - s * 0.65) / 5,
        );
      else uv.setXY(i, 0.5 + u / w, 0.5 + v / h);
    }
    return mesh(g, m, x, y, z, parent);
  }
  function plane(
    w: number,
    h: number,
    t: T.Texture,
    x: number,
    y: number,
    z: number,
    parent: T.Object3D = scene,
  ) {
    return mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }),
      x,
      y,
      z,
      parent,
    );
  }
  function cyl(
    radius: number,
    height: number,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    parent: T.Object3D = scene,
  ) {
    return mesh(
      new T.CylinderGeometry(radius, radius, height, 72),
      m,
      x,
      y,
      z,
      parent,
    );
  }
  const shadow = surface(1024, 512);
  const sc = shadow.ctx;
  for (const [blur, alpha] of [
    [44, 0.25],
    [21, 0.37],
    [8, 0.28],
  ]) {
    sc.filter = "blur(" + blur + "px)";
    sc.fillStyle = "rgba(43,19,3," + alpha + ")";
    sc.beginPath();
    sc.roundRect(162, 144, 706, 222, 54);
    sc.fill();
  }
  plane(11, 5.5, shadow.texture, 0.1, -1.785, 0).rotation.x = -pi / 2;
  for (const x of [-3.24, 3.24])
    for (const z of [-0.79, 0.79]) {
      cyl(0.305, 0.22, ebony, x, -1.68, z);
      cyl(0.316, 0.047, brass, x, -1.66, z);
    }
  slab(8, 3.2, 2.38, 0.5, 0.15, timber, 0, 0, 0);
  slab(7.55, 2.77, 0.075, 0.338, 0.034, ebony, 0, 0, 1.184);
  slab(7.48, 2.7, 0.084, 0.31, 0.039, brass, 0, 0, 1.207);
  slab(7.38, 2.6, 0.055, 0.271, 0.024, ebony, 0, 0, 1.226);
  slab(
    7.32,
    2.54,
    0.032,
    0.244,
    0.014,
    new T.MeshBasicMaterial({ map: image("grille.jpg") }),
    0,
    0,
    1.245,
  );
  const signature = plane(
    1.92,
    0.69,
    image("signature.png"),
    2.03,
    0.782,
    1.28,
  );
  signature.rotation.z = 0.045;
  const lcd = surface(960, 415);
  slab(2.74, 1.36, 0.112, 0.171, 0.052, ebony, 2.02, -0.37, 1.275);
  slab(2.69, 1.31, 0.09, 0.153, 0.041, brass, 2.02, -0.36, 1.312);
  slab(2.595, 1.218, 0.09, 0.112, 0.042, ebony, 2.02, -0.36, 1.339);
  slab(
    2.48,
    1.105,
    0.049,
    0.078,
    0.022,
    new T.MeshBasicMaterial({ map: lcd.texture }),
    2.02,
    -0.36,
    1.374,
  );
  const deck = new T.Group();
  deck.rotation.x = -pi / 2;
  deck.position.set(0, 1.6, 0);
  scene.add(deck);
  slab(6.95, 1.24, 0.045, 0.23, 0.02, ebony, 0, 0, 0.006, deck);
  slab(6.89, 1.19, 0.058, 0.2, 0.025, brass, 0, 0, 0.018, deck);
  slab(6.77, 1.07, 0.044, 0.161, 0.021, ebony, 0, 0, 0.039, deck);
  const targets: T.Object3D[] = [],
    buttons: Record<string, T.Group> = {};
  function target(id: string, x: number, w: number) {
    const hit = mesh(
      new T.BoxGeometry(w, 0.34, 1.06),
      new T.MeshBasicMaterial({ visible: false }),
      x,
      1.82,
      0,
    );
    hit.name = id;
    targets.push(hit);
  }
  const keys = ["power", "previous", "rewind", "play", "pause", "next", "talk"];
  keys.forEach((id, i) => {
    const x = [-2.91, -2.12, -1.41, -0.7, 0.01, 0.72, 1.64][i];
    const key = (buttons[id] = new T.Group());
    scene.add(key);
    key.position.set(x, 1.667, 0);
    const round = i === 0 || i === 6;
    target(id, x, i === 6 ? 0.98 : 0.71);
    const icon = surface(192, 192),
      ctx = icon.ctx;
    ctx.fillStyle = ctx.strokeStyle = i === 6 ? "#fff4de" : "#35241a";
    ctx.lineWidth = 12;
    ctx.lineCap = "round";
    function triangle(x: number, dir: number) {
      ctx.beginPath();
      ctx.moveTo(x - 33 * dir, 45);
      ctx.lineTo(x + 44 * dir, 96);
      ctx.lineTo(x - 33 * dir, 147);
      ctx.fill();
    }
    if (i === 0) {
      ctx.beginPath();
      ctx.arc(96, 102, 52, -1, pi + 1);
      ctx.stroke();
      ctx.fillRect(89, 27, 14, 73);
    } else if (i === 6) {
      ctx.beginPath();
      ctx.roundRect(74, 25, 44, 88, 22);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(96, 88, 46, 0, pi);
      ctx.stroke();
      ctx.fillRect(90, 133, 12, 29);
      ctx.fillRect(64, 157, 64, 10);
    } else if (i === 4) {
      ctx.fillRect(53, 46, 32, 100);
      ctx.fillRect(107, 46, 32, 100);
    } else if (i === 2) {
      triangle(65, -1);
      triangle(143, -1);
    } else {
      triangle(i === 1 ? 118 : i === 5 ? 74 : 97, i === 1 ? -1 : 1);
      if (i !== 3) ctx.fillRect(i === 1 ? 44 : 132, 46, 16, 100);
    }
    if (round) {
      const r = i === 6 ? 0.413 : 0.332;
      cyl(r + 0.048, 0.074, brass, x, 1.671, 0);
      cyl(r, 0.204, i === 6 ? red : ivory, 0, 0.129, 0, key);
      cyl(r - 0.028, 0.026, i === 6 ? red : ivory, 0, 0.238, 0, key);
    } else {
      slab(
        0.665,
        0.87,
        0.202,
        0.092,
        0.063,
        ivory,
        0,
        0.106,
        0,
        key,
      ).rotation.x = -pi / 2;
    }
    plane(
      0.472,
      0.54,
      icon.texture,
      0,
      round ? 0.255 : 0.211,
      0,
      key,
    ).rotation.x = -pi / 2;
  });
  const dial = new T.Group();
  dial.position.set(2.812, 1.677, 0);
  scene.add(dial);
  target("volume", 2.812, 1.17);
  cyl(0.55, 0.095, darkGold, 0, 0.045, 0, dial);
  cyl(0.508, 0.358, brass, 0, 0.22, 0, dial);
  cyl(0.472, 0.04, brass, 0, 0.404, 0, dial);
  const flutes = new T.InstancedMesh(
    new T.BoxGeometry(0.019, 0.302, 0.024),
    darkGold,
    88,
  );
  for (let i = 0; i < 88; i++) {
    const angle = (i * pi) / 44;
    flutes.setMatrixAt(
      i,
      new T.Matrix4()
        .makeRotationY(angle)
        .setPosition(0.506 * Math.sin(angle), 0.222, 0.506 * Math.cos(angle)),
    );
  }
  dial.add(flutes);
  mesh(new T.BoxGeometry(0.045, 0.012, 0.246), ebony, 0, 0.426, -0.331, dial);
  const keyLight = new T.DirectionalLight(0xfff4e3, 2.32);
  keyLight.position.set(-4, 8, 5);
  const rim = new T.DirectionalLight(0xffe6c5, 0.83);
  rim.position.set(1, 3, -4);
  scene.add(new T.HemisphereLight(0xfff7ef, 0xffd3ad, 1.7), keyLight, rim);
  let yaw = 0.32,
    pitch = 0.345,
    zoom = 1,
    down: string | null = null,
    saved = false,
    timer = 0;
  let lastScreen = "-";
  function update(next: Props) {
    props = next;
    dial.rotation.y = (0.5 - props.volume) * 4.7;
    for (const [id, key] of Object.entries(buttons)) {
      key.position.y =
        down === id ||
        props.pressed === id ||
        (id === "talk" && props.pressed === "talkStart")
          ? 1.588
          : 1.667;
    }
    const label = props.screen.join("\n");
    if (label !== lastScreen) {
      lastScreen = label;
      const c = lcd.ctx;
      const g = c.createLinearGradient(0, -210, 200, 470);
      g.addColorStop(0, "#0e0b08");
      g.addColorStop(0.54, "#332d25");
      g.addColorStop(0.55, "#1e1914");
      g.addColorStop(1, "#120e0a");
      c.fillStyle = g;
      c.fillRect(0, 0, 960, 415);
      c.save();
      c.textBaseline = "middle";
      c.textAlign = "center";
      c.shadowBlur = 21;
      c.shadowColor = "#ff771c";
      props.screen.forEach((s, i, arr) => {
        c.fillStyle = i ? "#ffb64e" : "#ffdb8a";
        c.font = i ? "bold 64px monospace" : "bold 99px Arial";
        c.fillText(
          s,
          480,
          211 + (i - (arr.length - 1) / 2) * 91 + (i ? 8 : -7),
          882,
        );
      });
      c.restore();
      lcd.texture.needsUpdate = true;
    }
    paint();
  }
  function view() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.zoom = zoom * Math.min(1, w / h / 1.65);
    camera.position.setFromSphericalCoords(21.75, pi / 2 - pitch, yaw);
    camera.lookAt(0, -0.13, 0);
    camera.updateProjectionMatrix();
    paint();
  }
  function reset() {
    yaw = 0.32;
    pitch = 0.345;
    zoom = 1;
    view();
  }
  const resize = new ResizeObserver(view);
  resize.observe(canvas);
  const ray = new T.Raycaster();
  function hit(e: PointerEvent) {
    const rect = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        (2 * (e.clientX - rect.left)) / rect.width - 1,
        1 - (2 * (e.clientY - rect.top)) / rect.height,
      ),
      camera,
    );
    return ray.intersectObjects(targets, false)[0]?.object.name || "";
  }
  radioKeys.set(canvas, hit);
  let sx = 0,
    sy = 0,
    ax = 0,
    ay = 0,
    v = 0,
    ptr = -1;
  canvas.onpointerdown = (e) => {
    if (ptr !== -1 || e.button !== 0) return;
    ptr = e.pointerId;
    canvas.setPointerCapture(ptr);
    sx = e.clientX;
    sy = e.clientY;
    ax = yaw;
    ay = pitch;
    v = props.volume;
    down = hit(e);
    saved = false;
    if (down === "talk") props.onAction("talkStart");
    if (down === "play")
      timer = window.setTimeout(() => {
        saved = true;
        props.onAction("save");
      }, 1000);
    update(props);
  };
  canvas.onpointermove = (e) => {
    if (ptr === -1) {
      const key = hit(e);
      if (canvas.dataset.radioKey !== key) canvas.dataset.radioKey = key;
      canvas.style.cursor = key ? "pointer" : "grab";
      return;
    }
    if (e.pointerId !== ptr) return;
    const dx = e.clientX - sx,
      dy = e.clientY - sy;
    if (down === "volume")
      props.onAction("volume", T.MathUtils.clamp(v + (dx - dy) / 145, 0, 1));
    if (down === "") {
      yaw = ax - dx * 0.009;
      pitch = T.MathUtils.clamp(ay + dy * 0.008, 0.08, 1.47);
      view();
      canvas.style.cursor = "grabbing";
    }
  };
  function end(cancel: boolean) {
    if (ptr === -1) return;
    const id = down;
    ptr = -1;
    down = null;
    clearTimeout(timer);
    if (id === "talk") props.onAction(cancel ? "cancel" : "talkEnd");
    else if (id && id !== "volume" && !cancel && !saved) props.onAction(id);
    update(props);
  }
  function cancel() {
    end(true);
  }
  canvas.onpointerup = (e) => {
    if (e.pointerId === ptr) end(false);
  };
  canvas.onpointercancel = canvas.onlostpointercapture = (e) => {
    if (e.pointerId === ptr) cancel();
  };
  canvas.onwheel = (e) => {
    e.preventDefault();
    zoom = T.MathUtils.clamp(zoom * Math.exp(-e.deltaY * 0.001), 0.65, 2);
    view();
  };
  window.addEventListener("blur", cancel);
  window.addEventListener("resetRadio", reset);
  view();
  update(props);
  return {
    update,
    dispose() {
      alive = false;
      cancel();
      cancelAnimationFrame(frame);
      radioKeys.delete(canvas);
      resize.disconnect();
      window.removeEventListener("resetRadio", reset);
      window.removeEventListener("blur", cancel);
      canvas.onpointerdown =
        canvas.onpointermove =
        canvas.onpointerup =
        canvas.onpointercancel =
        canvas.onlostpointercapture =
        canvas.onwheel =
          null;
      scene.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          o.material.map?.dispose();
          o.material.dispose();
          if (o instanceof T.InstancedMesh) o.dispose();
        }
      });
      cap.texture.dispose();
      renderer.dispose();
    },
  };
}

export default function Cabinet(props: Props) {
  const el = useRef<HTMLCanvasElement>(null);
  const radio = useRef<ReturnType<typeof build> | null>(null);
  const [missing, setMissing] = useState(false);
  const first = useRef(props);
  useEffect(() => {
    const canvas = el.current!;
    let renderer: T.WebGLRenderer;
    try {
      renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
    } catch {
      setMissing(true);
      return;
    }
    renderer.setPixelRatio(
      Math.min(2.5, Math.max(window.devicePixelRatio, 1.65)),
    );
    radio.current = build(canvas, renderer, first.current);
    return () => {
      radio.current?.dispose();
      radio.current = null;
    };
  }, []);
  useEffect(() => {
    radio.current?.update(props);
  }, [props]);
  if (missing)
    return (
      <div
        style={{
          position: "absolute",
          inset: 0,
          containerType: "inline-size",
          background: "url(/radio/still.png) center/contain no-repeat",
        }}
        role="img"
        aria-label={["Aangan radio", ...props.screen].join(" ")}
      >
        <div
          style={{
            position: "absolute",
            left: "54%",
            top: "58%",
            width: "26%",
            height: "18%",
            transform: "rotate(6deg)",
            color: "#ffc86b",
            textShadow: "0 0 5px #ff771c",
            font: "bold 1.8cqw/1.3 monospace",
            textAlign: "center",
            display: "grid",
            alignContent: "center",
          }}
        >
          {props.screen.map((line, i) => (
            <div
              key={i}
              style={{
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {line}
            </div>
          ))}
        </div>
      </div>
    );
  return (
    <canvas
      ref={el}
      style={{
        display: "block",
        width: "100%",
        height: "100%",
        touchAction: "none",
        cursor: "grab",
      }}
      aria-label="Aangan radio. Drag to rotate and scroll to zoom."
    />
  );
}
