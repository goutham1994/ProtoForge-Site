// Page effects that need no 3D: scroll reveal, cursor glow, card tilt, results showcase.
(() => {
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
// ---------- page effects (no WebGL needed) ----------
const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.15 });
document.querySelectorAll('.reveal').forEach((el, i) => { el.style.transitionDelay = `${(i % 4) * 90}ms`; io.observe(el); });

const glow = document.querySelector('.cursor-glow');
addEventListener('pointermove', (e) => { glow.style.left = `${e.clientX}px`; glow.style.top = `${e.clientY}px`; }, { passive: true });

if (!reduced) {
  document.querySelectorAll('.tilt').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      el.style.transform = `perspective(900px) rotateY(${x * 8}deg) rotateX(${-y * 8}deg) translateZ(0)`;
    });
    el.addEventListener('pointerleave', () => { el.style.transform = ''; });
  });
}

// results showcase: click a thumbnail to show it large
document.querySelectorAll('[data-show]').forEach((box) => {
  const img = box.querySelector('.stage img'), cap = box.querySelector('.stage figcaption');
  box.querySelectorAll('.thumbs button').forEach((b) => b.addEventListener('click', () => {
    box.querySelectorAll('.thumbs button').forEach((x) => x.classList.toggle('on', x === b));
    img.style.opacity = 0;
    const next = new Image(); next.src = b.dataset.src;
    next.onload = () => { img.src = b.dataset.src; img.alt = b.dataset.cap; cap.textContent = b.dataset.cap; img.style.opacity = 1; };
  }));
});
})();
