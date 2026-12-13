// The DWJD and DWJD Rider logos, drawn as SVG on a 1024 x 1024 canvas.
// One source for every logo: the app screens (components/BrandMark.jsx), the
// website's favicon and the Android icons and splash screens
// (scripts/make-app-icons.js). Change a logo here, then run that script.

// Two leaves that make a heart: food saved and given with care.
const heartLeaf = (fill, vein) => `
  <path fill="${fill}" d="M512 846 C 350 770 178 612 214 410 C 236 286 366 236 452 318 C 486 350 506 392 512 436
    C 518 392 538 350 572 318 C 658 236 788 286 810 410 C 846 612 674 770 512 846 Z"/>
  <path fill="none" stroke="${vein}" stroke-width="26" stroke-linecap="round"
    d="M512 800 C 506 640 470 512 368 404 M512 800 C 518 640 554 512 656 404"/>`;

// The DWJD mark: a white heart of two leaves.
const dwjdMark = () => heartLeaf("#ffffff", "#16a34a");

// The DWJD Rider mark: a delivery scooter carrying the DWJD heart.
const riderMark = () => `
  <g fill="none" stroke="#ffffff" stroke-linecap="round" stroke-linejoin="round">
    <path stroke-width="30" opacity=".6" d="M70 470 H 150 M40 548 H 150 M84 626 H 150"/>
    <circle cx="330" cy="752" r="88" stroke-width="42"/>
    <circle cx="784" cy="752" r="88" stroke-width="42"/>
    <path stroke-width="52" d="M724 432 L 784 752"/>
    <path stroke-width="40" d="M676 424 H 792"/>
    <path stroke-width="34" d="M672 690 C 690 640 738 616 786 616 C 840 616 880 652 892 700"/>
  </g>
  <path fill="#ffffff" d="M330 560 H 600 V 704 H 214 V 680 C 214 610 262 560 330 560 Z"/>
  <path fill="#ffffff" d="M560 642 H 706 C 722 642 732 652 730 668 L 724 704 H 560 Z"/>
  <path fill="#ffffff" d="M694 704 L 752 452 L 726 446 L 664 704 Z"/>
  <rect x="380" y="512" width="236" height="62" rx="31" fill="#ffffff"/>
  <rect x="196" y="314" width="214" height="234" rx="34" fill="#ffffff"/>
  <g transform="translate(303 434) scale(.17) translate(-512 -560)">${heartLeaf("#16a34a", "#ffffff")}</g>`;

// Green for DWJD, blue for DWJD Rider.
const GRADIENTS = {
  user: ["#4ade80", "#16a34a", "#14532d"],
  rider: ["#7dd3fc", "#0284c7", "#0c4a6e"],
};

// Each mark shifted so its drawing sits in the middle of the canvas.
const MARKS = {
  user: () => `<g transform="translate(0 -44)">${dwjdMark()}</g>`,
  rider: () => `<g transform="translate(45 -75)">${riderMark()}</g>`,
};

/**
 * Square SVG of an app's icon ("user" = DWJD, "rider" = DWJD Rider): the
 * background (optional; radius rounds its corners, in canvas units) and the
 * mark (optional) scaled about the centre. gradientId must be unique on a
 * page that shows more than one icon.
 */
function iconSvg(app, { size = 1024, background = true, mark = true, radius = 0, markScale = 1, gradientId = "bg" } = {}) {
  const [light, middle, dark] = GRADIENTS[app];
  const t = (1 - markScale) * 512;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">
  <defs><radialGradient id="${gradientId}" cx="35%" cy="25%" r="85%"><stop offset="0" stop-color="${light}"/><stop offset=".55" stop-color="${middle}"/><stop offset="1" stop-color="${dark}"/></radialGradient></defs>
  ${background ? `<rect width="1024" height="1024" rx="${radius}" fill="url(#${gradientId})"/>` : ""}
  ${mark ? `<g transform="translate(${t} ${t}) scale(${markScale})">${MARKS[app]()}</g>` : ""}
</svg>`;
}

export { iconSvg };
