import {
  SIZES,
  formatKsh,
  resolveProductImage,
  type SneakerProduct,
  type SvgPalette,
} from '../data/products';

export type FlyerFormat = 'square' | 'story';
export type FlyerTheme = 'blush' | 'midnight' | 'studio';

export interface FlyerOptions {
  format: FlyerFormat;
  theme: FlyerTheme;
  headlineTag: string;
  contactPhone: string;
  shopLocation: string;
}

export interface GeneratedFlyer {
  dataUrl: string;
  width: number;
  height: number;
}

interface ThemePalette {
  bgTop: string;
  bgBottom: string;
  cardBg: string;
  cardBorder: string;
  accent: string;
  accentText: string;
  accentSoftBg: string;
  accentSoftText: string;
  titleText: string;
  bodyText: string;
  mutedText: string;
  priceBoxBg: string;
  priceBoxText: string;
  priceSubText: string;
  footerBg: string;
  footerText: string;
  footerSubText: string;
  glowColor: string;
}

const THEME_PALETTES: Record<FlyerTheme, ThemePalette> = {
  blush: {
    bgTop: '#FFF4F8',
    bgBottom: '#FCE7F1',
    cardBg: '#FFFFFF',
    cardBorder: '#F0D5DF',
    accent: '#BE185D',
    accentText: '#FFFFFF',
    accentSoftBg: '#FCEEF3',
    accentSoftText: '#9D174D',
    titleText: '#1E1318',
    bodyText: '#4E3943',
    mutedText: '#7B606B',
    priceBoxBg: '#1E1318',
    priceBoxText: '#FFFFFF',
    priceSubText: '#F9A8D4',
    footerBg: '#FFFFFF',
    footerText: '#1E1318',
    footerSubText: '#6E5660',
    glowColor: 'rgba(190, 24, 93, 0.11)',
  },
  midnight: {
    bgTop: '#1E1318',
    bgBottom: '#120A0E',
    cardBg: '#2A1B22',
    cardBorder: '#472E3A',
    accent: '#F472B6',
    accentText: '#1E1318',
    accentSoftBg: '#3D2430',
    accentSoftText: '#F9A8D4',
    titleText: '#FFFFFF',
    bodyText: '#E9D7DF',
    mutedText: '#C5A9B6',
    priceBoxBg: '#BE185D',
    priceBoxText: '#FFFFFF',
    priceSubText: '#FCE7F3',
    footerBg: '#2A1B22',
    footerText: '#FFFFFF',
    footerSubText: '#D8C2CB',
    glowColor: 'rgba(244, 114, 182, 0.16)',
  },
  studio: {
    bgTop: '#FFFFFF',
    bgBottom: '#FAF5F7',
    cardBg: '#FFF9FB',
    cardBorder: '#E7CDD7',
    accent: '#BE185D',
    accentText: '#FFFFFF',
    accentSoftBg: '#FCEEF3',
    accentSoftText: '#9D174D',
    titleText: '#1E1318',
    bodyText: '#4E3943',
    mutedText: '#6E5660',
    priceBoxBg: '#BE185D',
    priceBoxText: '#FFFFFF',
    priceSubText: '#FCE7F3',
    footerBg: '#1E1318',
    footerText: '#FFFFFF',
    footerSubText: '#F9A8D4',
    glowColor: 'rgba(190, 24, 93, 0.08)',
  },
};

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function fillRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string
) {
  drawRoundedRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
}

function strokeRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  stroke: string,
  lineWidth = 2
) {
  drawRoundedRectPath(ctx, x, y, w, h, r);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const lines: string[] = [];
  let currentLine = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${currentLine} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      currentLine = candidate;
    } else {
      lines.push(currentLine);
      currentLine = words[i];
      if (lines.length === maxLines - 1) {
        // Put remaining text on final line and truncate cleanly if needed
        const rest = words.slice(i).join(' ');
        let finalLine = rest;
        if (ctx.measureText(finalLine).width > maxWidth) {
          while (finalLine.length > 3 && ctx.measureText(`${finalLine}...`).width > maxWidth) {
            finalLine = finalLine.slice(0, -1).trimEnd();
          }
          finalLine = `${finalLine}...`;
        }
        lines.push(finalLine);
        return lines;
      }
    }
  }

  lines.push(currentLine);
  return lines.slice(0, maxLines);
}

function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (src.startsWith('http://') || src.startsWith('https://')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const boxRatio = w / Math.max(1, h);

  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (imgRatio > boxRatio) {
    sw = img.naturalHeight * boxRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / boxRatio;
    sy = (img.naturalHeight - sh) / 2;
  }

  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function drawVectorSneaker(
  ctx: CanvasRenderingContext2D,
  palette: SvgPalette,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, '#F7E4EC');
  grad.addColorStop(0.5, '#F2DDE6');
  grad.addColorStop(1, '#EBD0DC');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  const scale = Math.min(w / 360, h / 220);
  const offsetX = x + (w - 320 * scale) / 2;
  const offsetY = y + (h - 180 * scale) / 2;

  ctx.save();
  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);

  // Drop shadow
  ctx.fillStyle = 'rgba(30, 19, 24, 0.14)';
  ctx.beginPath();
  ctx.ellipse(164, 154, 126, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Midsole
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = palette.sole;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(28, 118);
  ctx.lineTo(286, 118);
  ctx.quadraticCurveTo(298, 118, 295, 133);
  ctx.quadraticCurveTo(291, 148, 270, 148);
  ctx.lineTo(52, 148);
  ctx.quadraticCurveTo(26, 148, 28, 131);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Outsole
  ctx.fillStyle = palette.sole;
  ctx.beginPath();
  ctx.moveTo(32, 138);
  ctx.quadraticCurveTo(50, 146, 80, 146);
  ctx.lineTo(266, 146);
  ctx.quadraticCurveTo(285, 146, 291, 136);
  ctx.lineTo(293, 139);
  ctx.quadraticCurveTo(286, 150, 266, 150);
  ctx.lineTo(54, 150);
  ctx.quadraticCurveTo(31, 150, 32, 138);
  ctx.closePath();
  ctx.fill();

  // Upper body
  ctx.fillStyle = palette.upper;
  ctx.strokeStyle = 'rgba(30, 19, 24, 0.2)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(36, 118);
  ctx.lineTo(38, 72);
  ctx.quadraticCurveTo(38, 60, 52, 58);
  ctx.lineTo(98, 52);
  ctx.quadraticCurveTo(122, 46, 138, 26);
  ctx.quadraticCurveTo(149, 16, 164, 21);
  ctx.lineTo(182, 32);
  ctx.quadraticCurveTo(204, 58, 238, 68);
  ctx.quadraticCurveTo(274, 78, 286, 100);
  ctx.quadraticCurveTo(292, 112, 286, 118);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Toe & Side accents
  ctx.fillStyle = palette.accent;
  ctx.beginPath();
  ctx.moveTo(232, 67);
  ctx.quadraticCurveTo(272, 78, 286, 100);
  ctx.quadraticCurveTo(292, 112, 286, 118);
  ctx.lineTo(242, 118);
  ctx.quadraticCurveTo(246, 92, 232, 67);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(78, 112);
  ctx.quadraticCurveTo(122, 98, 162, 64);
  ctx.lineTo(182, 78);
  ctx.quadraticCurveTo(142, 112, 94, 118);
  ctx.closePath();
  ctx.fill();

  // Laces
  ctx.strokeStyle = palette.lace;
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(146, 44);
  ctx.lineTo(166, 54);
  ctx.moveTo(160, 36);
  ctx.lineTo(180, 48);
  ctx.moveTo(174, 30);
  ctx.lineTo(194, 44);
  ctx.stroke();

  ctx.restore();
}

export function buildFlyerPromoCaption(
  product: SneakerProduct,
  options: Pick<FlyerOptions, 'headlineTag' | 'contactPhone' | 'shopLocation'>
): string {
  const sizesText = SIZES.map((s) => `US ${s.us}`).join(' / ');
  const headline = options.headlineTag.trim() || (product.isNew ? 'NEW ARRIVAL' : 'FRESH DROP');
  return [
    `${headline} AT HAVENFITS254`,
    ``,
    `${product.name} — ${product.colorway}`,
    `Price: ${formatKsh(product.price)}`,
    `Available Sizes: ${sizesText}`,
    ``,
    `${product.description}`,
    ``,
    `Location: ${options.shopLocation}`,
    `Order via WhatsApp / Call: ${options.contactPhone}`,
    `Same-day Nairobi rider delivery & M-Pesa accepted.`,
  ].join('\n');
}

export async function generateProductFlyer(
  product: SneakerProduct,
  options: FlyerOptions
): Promise<GeneratedFlyer> {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with fallback system fonts if font loading settles slowly
    }
  }

  const width = 1080;
  const height = options.format === 'story' ? 1920 : 1080;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize flyer canvas.');
  }

  const theme = THEME_PALETTES[options.theme];
  const isStory = options.format === 'story';
  const pad = 64;
  const innerWidth = width - pad * 2;

  // Background gradient
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, theme.bgTop);
  bgGrad.addColorStop(1, theme.bgBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative glow circles
  ctx.fillStyle = theme.glowColor;
  ctx.beginPath();
  ctx.arc(width - 140, 180, 260, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(140, height - 200, 240, 0, Math.PI * 2);
  ctx.fill();

  // Top Header: Brand Name + Location Eyebrow + Tag
  const headerY = isStory ? 84 : 58;
  ctx.textBaseline = 'top';
  ctx.font = '700 40px "Outfit", system-ui, sans-serif';
  ctx.fillStyle = theme.titleText;
  const brandPrefix = 'HavenFits';
  ctx.fillText(brandPrefix, pad, headerY);
  const prefixW = ctx.measureText(brandPrefix).width;
  ctx.fillStyle = theme.accent;
  ctx.fillText('254', pad + prefixW, headerY);

  ctx.fillStyle = theme.accent;
  ctx.font = 'italic 600 24px "Playfair Display", Georgia, serif';
  ctx.fillText('Ronald Ngala Street, Nairobi', pad, headerY + 48);

  const tagLabel = (options.headlineTag || (product.isNew ? 'NEW ARRIVAL' : 'IN STOCK'))
    .trim()
    .toUpperCase()
    .slice(0, 24);
  ctx.font = '700 20px "Outfit", system-ui, sans-serif';
  const tagTextW = ctx.measureText(tagLabel).width;
  const tagBoxW = Math.max(168, tagTextW + 44);
  const tagBoxH = 48;
  const tagX = width - pad - tagBoxW;
  const tagY = headerY + 6;
  fillRoundedRect(ctx, tagX, tagY, tagBoxW, tagBoxH, 24, theme.accent);
  ctx.fillStyle = theme.accentText;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText(tagLabel, tagX + tagBoxW / 2, tagY + tagBoxH / 2 + 1);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  // Product Image Showcase Card
  const imgX = pad;
  const imgY = isStory ? 208 : 162;
  const imgW = innerWidth;
  const imgH = isStory ? 820 : 472;

  ctx.save();
  ctx.shadowColor = 'rgba(30, 19, 24, 0.12)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 14;
  fillRoundedRect(ctx, imgX, imgY, imgW, imgH, 32, theme.cardBg);
  ctx.restore();

  ctx.save();
  drawRoundedRectPath(ctx, imgX, imgY, imgW, imgH, 32);
  ctx.clip();

  const resolvedSrc = resolveProductImage(product);
  const loadedImg = resolvedSrc ? await loadImageElement(resolvedSrc) : null;

  if (loadedImg) {
    drawCoverImage(ctx, loadedImg, imgX, imgY, imgW, imgH);
  } else {
    drawVectorSneaker(
      ctx,
      product.svgPalette ?? {
        upper: '#FDF2F6',
        accent: '#BE185D',
        sole: '#1E1318',
        lace: '#831843',
      },
      imgX,
      imgY,
      imgW,
      imgH
    );
  }

  // Subtle corner pill inside image with Category
  const catLabel = product.category.toUpperCase();
  ctx.font = '700 20px "DM Sans", system-ui, sans-serif';
  const catW = ctx.measureText(catLabel).width + 36;
  fillRoundedRect(ctx, imgX + 24, imgY + 24, catW, 42, 21, 'rgba(30, 19, 24, 0.78)');
  ctx.fillStyle = '#FFFFFF';
  ctx.textBaseline = 'middle';
  ctx.fillText(catLabel, imgX + 42, imgY + 46);
  ctx.textBaseline = 'top';

  ctx.restore();
  strokeRoundedRect(ctx, imgX, imgY, imgW, imgH, 32, theme.cardBorder, 2);

  // Content + Pricing Section
  const infoY = imgY + imgH + (isStory ? 44 : 30);

  if (isStory) {
    // Vertical stacked layout for 1080x1920 Stories / WhatsApp Status
    ctx.fillStyle = theme.accent;
    ctx.font = '700 24px "DM Sans", system-ui, sans-serif';
    ctx.fillText(product.colorway.toUpperCase(), pad, infoY);

    ctx.fillStyle = theme.titleText;
    ctx.font = '700 62px "Outfit", system-ui, sans-serif';
    const titleLines = wrapTextLines(ctx, product.name, innerWidth, 2);
    let cursorY = infoY + 38;
    for (const line of titleLines) {
      ctx.fillText(line, pad, cursorY);
      cursorY += 70;
    }

    cursorY += 12;
    ctx.fillStyle = theme.bodyText;
    ctx.font = '400 29px "DM Sans", system-ui, sans-serif';
    const descLines = wrapTextLines(ctx, product.description, innerWidth, 3);
    for (const line of descLines) {
      ctx.fillText(line, pad, cursorY);
      cursorY += 40;
    }

    // Available US Sizes row
    cursorY += 26;
    ctx.fillStyle = theme.mutedText;
    ctx.font = '700 20px "DM Sans", system-ui, sans-serif';
    ctx.fillText('AVAILABLE SIZES IN STOCK', pad, cursorY);
    cursorY += 34;

    const pillW = 148;
    const pillH = 54;
    const pillGap = 18;
    SIZES.forEach((s, idx) => {
      const px = pad + idx * (pillW + pillGap);
      fillRoundedRect(ctx, px, cursorY, pillW, pillH, 14, theme.accentSoftBg);
      strokeRoundedRect(ctx, px, cursorY, pillW, pillH, 14, theme.cardBorder, 1.5);
      ctx.fillStyle = theme.accentSoftText;
      ctx.font = '700 24px "Outfit", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`US ${s.us}`, px + pillW / 2, cursorY + pillH / 2 + 1);
    });
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    // Prominent Price Box
    const priceY = height - 390;
    const priceH = 166;
    fillRoundedRect(ctx, pad, priceY, innerWidth, priceH, 28, theme.priceBoxBg);
    ctx.fillStyle = theme.priceSubText;
    ctx.font = '700 22px "DM Sans", system-ui, sans-serif';
    ctx.fillText('OFFICIAL BOUTIQUE PRICE', pad + 36, priceY + 28);

    ctx.fillStyle = theme.priceBoxText;
    ctx.font = '700 68px "Outfit", system-ui, sans-serif';
    ctx.fillText(formatKsh(product.price), pad + 36, priceY + 62);

    ctx.fillStyle = theme.priceSubText;
    ctx.font = '500 23px "DM Sans", system-ui, sans-serif';
    ctx.fillText('M-Pesa Accepted · Same-Day Nairobi Delivery', pad + 420, priceY + 92);

    // Footer Contact Strip
    const footerY = height - 196;
    const footerH = 128;
    fillRoundedRect(ctx, pad, footerY, innerWidth, footerH, 24, theme.footerBg);
    strokeRoundedRect(ctx, pad, footerY, innerWidth, footerH, 24, theme.cardBorder, 2);

    ctx.fillStyle = theme.footerSubText;
    ctx.font = '600 22px "DM Sans", system-ui, sans-serif';
    ctx.fillText('ORDER ON WHATSAPP OR VISIT OUR SHOP', pad + 32, footerY + 24);

    ctx.fillStyle = theme.footerText;
    ctx.font = '700 34px "Outfit", system-ui, sans-serif';
    ctx.fillText(
      `${options.contactPhone}  ·  ${options.shopLocation}`,
      pad + 32,
      footerY + 62
    );
  } else {
    // Split 2-column info + prominent price card layout for 1080x1080 Square Post
    const leftW = 576;
    const rightX = pad + leftW + 28;
    const rightW = innerWidth - leftW - 28;

    ctx.fillStyle = theme.accent;
    ctx.font = '700 20px "DM Sans", system-ui, sans-serif';
    const colorwayText = product.colorway.toUpperCase();
    ctx.fillText(
      colorwayText.length > 36 ? `${colorwayText.slice(0, 33)}...` : colorwayText,
      pad,
      infoY
    );

    ctx.fillStyle = theme.titleText;
    ctx.font = '700 46px "Outfit", system-ui, sans-serif';
    const titleLines = wrapTextLines(ctx, product.name, leftW, 2);
    let cursorY = infoY + 30;
    for (const line of titleLines) {
      ctx.fillText(line, pad, cursorY);
      cursorY += 52;
    }

    cursorY += 6;
    ctx.fillStyle = theme.bodyText;
    ctx.font = '400 22px "DM Sans", system-ui, sans-serif';
    const descLines = wrapTextLines(ctx, product.description, leftW, 2);
    for (const line of descLines) {
      ctx.fillText(line, pad, cursorY);
      cursorY += 30;
    }

    // Compact sizes strip
    cursorY += 16;
    const pillW = 98;
    const pillH = 40;
    const pillGap = 12;
    SIZES.forEach((s, idx) => {
      const px = pad + idx * (pillW + pillGap);
      fillRoundedRect(ctx, px, cursorY, pillW, pillH, 11, theme.accentSoftBg);
      ctx.fillStyle = theme.accentSoftText;
      ctx.font = '700 18px "Outfit", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`US ${s.us}`, px + pillW / 2, cursorY + pillH / 2 + 1);
    });
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    // Prominent Price Box on Right Column
    const priceBoxH = 228;
    fillRoundedRect(ctx, rightX, infoY, rightW, priceBoxH, 26, theme.priceBoxBg);

    ctx.fillStyle = theme.priceSubText;
    ctx.font = '700 18px "DM Sans", system-ui, sans-serif';
    ctx.fillText('PRICE IN STORE', rightX + 28, infoY + 30);

    ctx.fillStyle = theme.priceBoxText;
    ctx.font = '700 54px "Outfit", system-ui, sans-serif';
    ctx.fillText(formatKsh(product.price), rightX + 28, infoY + 64);

    ctx.fillStyle = theme.priceSubText;
    ctx.font = '500 19px "DM Sans", system-ui, sans-serif';
    ctx.fillText('M-Pesa Accepted', rightX + 28, infoY + 146);
    ctx.fillText('Same-Day Nairobi Delivery', rightX + 28, infoY + 174);

    // Bottom Store Strip
    const footerY = height - 122;
    const footerH = 74;
    fillRoundedRect(ctx, pad, footerY, innerWidth, footerH, 20, theme.footerBg);
    strokeRoundedRect(ctx, pad, footerY, innerWidth, footerH, 20, theme.cardBorder, 1.5);

    ctx.fillStyle = theme.footerText;
    ctx.font = '700 22px "Outfit", system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(`WhatsApp / Call: ${options.contactPhone}`, pad + 26, footerY + footerH / 2 + 1);

    ctx.fillStyle = theme.footerSubText;
    ctx.font = '600 20px "DM Sans", system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(options.shopLocation, width - pad - 26, footerY + footerH / 2 + 1);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
  }

  return {
    dataUrl: canvas.toDataURL('image/png'),
    width,
    height,
  };
}
