// Applies the brand in brand/brand.json to the pages while they are served.
// The files in site/ keep the default palette; each default color is mapped to the matching shade of the new brand.
const DEFAULT = { name: 'KounCard', domain: 'kouncard.com', primary: '#101C2C', accent: '#6FA8DC' };

// every color of the default design, grouped by the brand color it is a shade of
const PRIMARY_SHADES = ['#101C2C', '#0A121D', '#19283C', '#26384F', '#2F4663', '#5B6475', '#A9B4C7', '#B9C2D3', '#DCE5EF', '#EEF4FA'];
const ACCENT_SHADES = ['#6FA8DC', '#9CC4E8', '#3D7FB5', '#2F6691', '#2C5578', '#BCD6EE', '#E1EDF8', '#E3EEF8'];

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const hex = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
function toHsl(color) {
  const [r, g, b] = rgb(color).map(v => v / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
  if (!d) return [0, 0, l];
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
}
function fromHsl([h, s, l]) {
  const f = n => { const k = (n + h / 30) % 12; return (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255; };
  return hex([f(0), f(8), f(4)]);
}
// keeps the distance between a shade and its base color, in hue, saturation and lightness
function shade(color, from, to) {
  if (color === from) return to;
  const [h, s, l] = toHsl(color), [bh, bs, bl] = toHsl(from), [nh, ns, nl] = toHsl(to);
  const light = l >= bl ? nl + (l - bl) / (1 - bl) * (1 - nl) : l / bl * nl;
  return fromHsl([(nh + h - bh + 360) % 360, Math.min(1, s * (bs ? ns / bs : 0)), light]);
}

const isColor = v => /^#[0-9a-fA-F]{6}$/.test(v);
// only plain text reaches the pages, so a brand value can never add markup or code
function clean(input) {
  const b = {
    name: String(input.name || '').trim(),
    nameArabic: String(input.nameArabic || '').trim(),
    domain: String(input.domain || '').trim().toLowerCase(),
    primary: String(input.primary || '').toUpperCase(),
    accent: String(input.accent || '').toUpperCase(),
    font: String(input.font || '').trim(),
    logo: String(input.logo || ''),
    logoBackground: ['white', 'primary', 'none'].includes(input.logoBackground) ? input.logoBackground : 'white',
    background: Array.isArray(input.background) ? input.background.map(c => String(c).toUpperCase()) : [],
    surface: Array.isArray(input.surface) ? input.surface.map(c => String(c).toUpperCase()) : [],
    action: Array.isArray(input.action) ? input.action.map(c => String(c).toUpperCase()) : [],
    corner: String(input.corner || '').toUpperCase(),
    badge: Array.isArray(input.badge) ? input.badge.map(c => String(c).toUpperCase()) : [],
    current: Array.isArray(input.current) ? input.current.map(c => String(c).toUpperCase()) : []
  };
  if (b.surface.length && (b.surface.length !== 2 || !b.surface.every(isColor))) throw new Error('Surface: two colors like ["#F2F9FF", "#F1F1F1"], or leave it out');
  if (b.background.length && (b.background.length !== 2 || !b.background.every(isColor))) throw new Error('Background: two colors like ["#F2F9FF", "#F1F1F1"], or leave it out');
  if (!/^[\p{L}\p{N} .&-]{1,40}$/u.test(b.name)) throw new Error('Name: 1 to 40 letters, numbers, spaces, dots, & or -');
  if (b.nameArabic && !/^[\p{L}\p{N} .&-]{1,40}$/u.test(b.nameArabic)) throw new Error('Arabic name: 1 to 40 letters, numbers, spaces, dots, & or -');
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(b.domain)) throw new Error('Domain: something like example.com');
  if (!isColor(b.primary) || !isColor(b.accent)) throw new Error('Colors: use the form #112233');
  if (!/^[A-Za-z0-9 ]{0,40}$/.test(b.font)) throw new Error('Font: a Google Fonts name, or empty');
  if (b.logo && !/^logo\.(png|jpg|svg|webp)$/.test(b.logo)) throw new Error('Logo file must be logo.png, logo.jpg, logo.svg or logo.webp');
  if (b.action.length && (b.action.length !== 2 || !b.action.every(isColor))) throw new Error('Action: two colors like ["#2789EE", "#002BC5"], or leave it out');
  if (b.corner && !isColor(b.corner)) throw new Error('Corner: a color like "#BFDCFB", or leave it out');
  if (b.badge.length && (b.badge.length !== 2 || !b.badge.every(isColor))) throw new Error('Badge: background and text colors like ["#D6E9FC", "#002BC5"], or leave it out');
  if (b.current.length && (b.current.length !== 2 || !b.current.every(isColor))) throw new Error('Current page: two colors like ["#6CB4EE", "#3F8FD2"], or leave it out');
  return b;
}

function apply(text, brand) {
  const colors = new Map([
    ...PRIMARY_SHADES.map(c => [c, shade(c, DEFAULT.primary, brand.primary)]),
    ...ACCENT_SHADES.map(c => [c, shade(c, DEFAULT.accent, brand.accent)])
  ]);

  // the drawn default mark becomes the uploaded logo
  if (brand.logo) {
    const tile = { white: '#FFFFFF', primary: brand.primary, none: 'transparent' }[brand.logoBackground];
    text = text.replace(/<svg role="img" aria-label="KounCard(?: logo)?" width="(\d+)" height="(\d+)" viewBox="0 0 64 64">.*?<\/svg>/g,
      (_, w, h) => `<img src="brand-logo" alt="${brand.name}" width="${w}" height="${h}" style="flex: 0 0 auto; object-fit: contain; box-sizing: border-box; padding: ${tile === 'transparent' ? 0 : Math.round(w / 12)}px; border-radius: ${Math.round(w / 5)}px; background: ${tile}">`);
  }

  // light-mode page background: a fixed diagonal gradient; the smaller panels that shared that color take its first stop
  if (brand.background.length) {
    const [from, to] = brand.background, gradient = `linear-gradient(135deg, ${from} 0%, ${to} 100%) fixed`;
    text = text.replace(/bg: '#EEF4FA'/g, `bg: '${gradient}'`).replace(/--bg:#EEF4FA/g, `--bg:${gradient}`).replace(/#EEF4FA\b/gi, from);
  }

  // the "new messages" badge: its own background and text color
  if (brand.badge.length) text = text.replace(/(margin-left: auto; padding: 4px 8px; border-radius: 999px; )background: #6FA8DC; color: #101C2C/g, (all, start) => `${start}background: ${brand.badge[0]}; color: ${brand.badge[1]}`);

  // the folded corners of the cards
  if (brand.corner) text = text.replace(/background: ?#6FA8DC(?=; ?border-bottom-left-radius)/g, () => `background: ${brand.corner}`);

  // buttons and clicked / selected states. Text is written as #FFF (short form) so the light-panel rules below leave it white.
  if (brand.action.length) {
    const [from, to] = brand.action, A = `linear-gradient(135deg, ${from}, ${to})`;
    // the current page in the dock can have its own colors
    const C = brand.current.length ? `linear-gradient(135deg, ${brand.current.join(', ')})` : A;
    text = text.replace(/\b(btn|dayOn|segOn|evHot): '#[0-9A-Fa-f]{6}'/g, `$1: '${A}'`)
      .replace(/\b(btnText|dayOnText|segOnText|evHotText): '#[0-9A-Fa-f]{6}'/g, "$1: '#FFF'")
      .replace(/\b(dayOnSub): '#[0-9A-Fa-f]{6}'/g, "$1: '#E8F1FF'")
      // the folder tabs stay in the button color; the selected message keeps the light selection
      .replace(/name === folder \? t\.selBg/g, 'name === folder ? t.btn').replace(/name === folder \? t\.selText/g, 'name === folder ? t.btnText')
      .replace(/link: '#2F6691'/g, `link: '${to}'`).replace(/focus: '#3D7FB5'/g, `focus: '${from}'`)
      .replace(/--btn:#[0-9A-Fa-f]{6}/g, `--btn:${A}`).replace(/--btnText:#[0-9A-Fa-f]{6}/g, '--btnText:#FFF')
      // the ticked calendar circles
      .replace(/\$\{on \? '#6FA8DC' : t\.soft\}; color: #101C2C/g, `\${on ? '${A}' : t.soft}; color: \${on ? '#FFF' : t.text}`)
      // accent buttons, and the current page in the dock
      .replace(/background: ?#6FA8DC; ?color: ?#101C2C/gi, `background: ${A}; color: #FFF`)
      .replace(/(height: 36px; padding: 0 16px; border-radius: 999px; )background: #FFFFFF; color: #101C2C/g, (all, start) => brand.current.join() === '#FFFFFF,#FFFFFF' ? all : `${start}background: ${C}; color: #FFF`)
      .replace(/(.act.send{[^}]*?color: #FFF)/, '$1!important')
      .replace(/(accent-color: ?|border-bottom-color: ?|outline: ?2px solid )#6FA8DC/gi, `$1${from}`);
  }

  // light surfaces (a gradient) in place of the dark primary panels: dock, cards, selection, buttons, headers.
  // Runs on the original default colors, so everything below is recolored to the brand afterwards.
  if (brand.surface.length) {
    const [from, to] = brand.surface, G = `linear-gradient(135deg, ${from}, ${to})`, S = `[style*="${from}, ${to})"]`;
    const light = ':root:not([data-theme="dark"])';
    // light-mode theme values of the pages
    text = text.replace(/^.*bg: '(?:#EEF4FA|linear-gradient[^']*fixed)'.*$/gm, line => line
      .replace(/\b(btn|card|dock|selBg|dayOn|segOn): '#101C2C'/g, `$1: '${G}'`)
      .replace(/\b(btnText|selText|dayOnText|segOnText): '#(?:9CC4E8|FFFFFF)'/g, "$1: '#101C2C'")
      .replace(/\b(selMuted|dayOnSub): '#(?:BCD6EE|9CC4E8)'/g, "$1: '#5B6475'")
      .replace(/\b(dockLine|panelLine): '#101C2C'/g, "$1: '#DCE5EF'"));
    // fixed dark panels (login panel, popup headers, toast); the dark editor option of the composer stays dark
    text = text.replace(/(?<!\.sheet\.dim\{)background: ?#101C2C; ?color: ?#(?:fff|FFFFFF)\b/gi, `background:${G};color:#101C2C`)
      .replace(/(?<!\.sheet\.dim\{)background: ?#101C2C\b/gi, `background: ${G}`);
    // the composer's stylesheet
    if (text.includes('.composer{')) {
      text = text.replace(/:root\{[^}]*\}/, root => root.replace(/--(btn|head|dock):#101C2C/g, `--$1:${G}`).replace('--btnText:#9CC4E8', '--btnText:#101C2C').replace('--headLine:#26384F', '--headLine:#DCE5EF'))
        + `\n${light} :is(.composer,.act,.line input,.from,.page .composer .toggle){color:#101C2C}`
        + `\n${light} :is(.label,.icon:not([aria-pressed="true"]),.importance:not(.set),.toggle .summary,.dock a:not(.new):not(.me),.dock button:not(.new):not(.me)){color:#5B6475}`
        + `\n${light} .composer{box-shadow:inset 0 0 0 1px #DCE5EF}`
        + `\n${light} .importance.set{color:#2F6691}\n${light} .divider{background:#DCE5EF}\n${light} .dock .me{box-shadow:inset 0 0 0 1px #DCE5EF}\n`;
    }
    // content written for a dark panel, inside a panel that is now light
    if (text.includes('</head>')) text = text.replace('</head>', `<style>
${S}{box-shadow:inset 0 0 0 1px #DCE5EF}
${S}[style*="color: #FFFFFF"],${S} [style*="color: #FFFFFF"]{color:#101C2C!important}
${S} [style*="color: #B9C2D3"],${S} [style*="color: #A9B4C7"]{color:#5B6475!important}
${S} [style*="color: #9CC4E8"],${S} [style*="color: #BCD6EE"]{color:#2F6691!important}
${S} [style*="background: #26384F"]{background:#DCE5EF!important}
${S} [style*="background: #FFFFFF"]{box-shadow:inset 0 0 0 1px #DCE5EF}
${S} [stroke="#26384F"],${S} [stroke="#2F4663"],${S} [stroke="#FFFFFF"]{stroke:#DCE5EF}
</style>
</head>`);
  }

  // colors first (on the original files), then names, so a name can never be recolored
  text = text.replace(/#[0-9a-fA-F]{6}\b/g, c => colors.get(c.toUpperCase()) || c);
  text = text.replace(/rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,/g, (all, r, g, b) => {
    const found = colors.get(hex([+r, +g, +b]));
    return found ? `rgba(${rgb(found).join(',')},` : all;
  });

  if (brand.font) text = text.replace(/(Fira|Noto|Readex)([+ ])(Sans|Pro)/g, (_, a, gap) => gap === '+' ? brand.font.replace(/ /g, '+') : brand.font);

  const names = { KOUNCARD: brand.name.toUpperCase(), KounCard: brand.name, 'kouncard.com': brand.domain, KOON: brand.name.toUpperCase(), 'كون كارد': brand.nameArabic || brand.name };
  // the two-color wordmark in the signature
  text = text.replace(/Koun<span style="color:#[0-9A-Fa-f]{6}">Card<\/span>/g, () => brand.name);
  return text.replace(/KOUNCARD|KounCard|kouncard\.com|KOON|كون كارد/g, m => names[m]);
}

module.exports = { DEFAULT, clean, apply };
