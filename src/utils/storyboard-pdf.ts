import jsPDF from 'jspdf';
import type { StoryboardOutput, StoryboardScene, StoryboardShot } from '@/types/storyboard';

async function fetchAsDataURL(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    if (blob.size < 100) return null;
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function aspectHeight(width: number, ar: string | undefined): number {
  const ratio = (() => {
    switch (ar) {
      case '16:9': return 16 / 9;
      case '1.85:1': return 1.85;
      case '4:3': return 4 / 3;
      case '9:16': return 9 / 16;
      default: return 2.39;
    }
  })();
  return width / ratio;
}

export async function generateStoryboardPDF(storyboard: StoryboardOutput): Promise<void> {
  const pdf = new jsPDF('p', 'mm', 'a4');
  const pageW = 210;
  const pageH = 297;
  const margin = 14;
  const contentW = pageW - margin * 2;

  let y = margin;

  const newPage = () => {
    pdf.addPage();
    y = margin;
  };

  const ensureSpace = (needed: number) => {
    if (y + needed > pageH - margin) newPage();
  };

  const wrapText = (text: string, size: number, maxW: number): string[] => {
    pdf.setFontSize(size);
    return pdf.splitTextToSize(text, maxW) as string[];
  };

  // ---------- Cover page ----------
  pdf.setFillColor(12, 14, 20);
  pdf.rect(0, 0, pageW, pageH, 'F');

  pdf.setFillColor(220, 120, 30);
  pdf.rect(0, 90, pageW, 1.2, 'F');

  pdf.setTextColor(255, 255, 255);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(38);
  pdf.text('STORYBOARD', margin, 80);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(16);
  pdf.setTextColor(220, 150, 60);
  pdf.text(storyboard.scriptTitle || 'Untitled Script', margin, 105);

  pdf.setFontSize(10);
  pdf.setTextColor(180, 180, 185);
  pdf.text(`Generated: ${new Date(storyboard.generatedAt || Date.now()).toLocaleString()}`, margin, 118);
  pdf.text(
    `${storyboard.totalScenes || 0} scenes  ·  ${storyboard.totalShots || 0} shots  ·  ~${Math.round((storyboard.estimatedDuration || 0) / 60)} min runtime`,
    margin,
    126,
  );
  if (storyboard.colorGradingStyle) {
    pdf.text(`Color grade: ${storyboard.colorGradingStyle}`, margin, 134);
  }
  pdf.setFontSize(8);
  pdf.setTextColor(120, 120, 130);
  pdf.text('Generated with ScriptFlow — Africa\u2019s AI screenwriting platform', margin, 280);

  // ---------- Character sheet ----------
  y = margin;
  if (storyboard.characterSheet?.length) {
    pdf.setTextColor(20, 20, 20);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(16);
    pdf.text('CHARACTER SHEET', margin, y + 6);
    y += 14;

    for (const char of storyboard.characterSheet) {
      ensureSpace(18);
      pdf.setFillColor(245, 245, 244);
      pdf.roundedRect(margin, y, contentW, 15, 2, 2, 'F');
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(11);
      pdf.setTextColor(180, 100, 20);
      pdf.text(char.name, margin + 4, y + 6);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9);
      pdf.setTextColor(60, 60, 60);
      pdf.text(`${char.gender || ''} ${char.age || ''} · ${char.bodyType || ''}`.trim(), margin + 4, y + 12);
      const faceLines = wrapText(`Face: ${char.faceDescription || '-'}`, 8, contentW - 8).slice(0, 2);
      let fy = y + 6;
      for (const line of faceLines) {
        pdf.text(line, margin + 90, fy);
        fy += 4;
      }
      y += 17;
    }
    y += 4;
  }

  // ---------- Scenes / shots ----------
  const scenes: StoryboardScene[] = storyboard.storyboard || [];

  for (const scene of scenes) {
    ensureSpace(40);

    // Scene header bar
    pdf.setFillColor(25, 25, 30);
    const headerLines = wrapText(`SCENE ${scene.sceneNumber} — ${scene.slugline}`, 12, contentW - 8);
    const headerH = Math.max(12, headerLines.length * 5 + 7);
    pdf.roundedRect(margin, y, contentW, headerH, 2, 2, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(12);
    pdf.setTextColor(255, 255, 255);
    let hy = y + 7;
    for (const line of headerLines) {
      pdf.text(line, margin + 4, hy);
      hy += 5;
    }
    y += headerH + 3;

    if (scene.mood) {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9);
      pdf.setTextColor(100, 100, 100);
      pdf.text(`Mood: ${scene.mood}`, margin, y);
      y += 5;
    }
    y += 2;

    for (const shot of scene.shots as StoryboardShot[]) {
      const imgW = contentW;
      const imgH = aspectHeight(imgW, shot.aspectRatio);
      const captionH = 26;
      ensureSpace(imgH + captionH + 8);

      // Image or placeholder
      const dataUrl = shot.imageUrl ? await fetchAsDataURL(shot.imageUrl) : null;
      if (dataUrl) {
        try {
          pdf.addImage(dataUrl, 'JPEG', margin, y, imgW, imgH, undefined, 'FAST');
        } catch {
          drawPlaceholder(imgW, imgH);
        }
      } else {
        drawPlaceholder(imgW, imgH);
      }

      function drawPlaceholder(w: number, h: number) {
        pdf.setFillColor(30, 30, 36);
        pdf.rect(margin, y, w, h, 'F');
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(10);
        pdf.setTextColor(140, 140, 150);
        pdf.text(`Shot ${shot.shotNumber} — image not available`, margin + w / 2, y + h / 2, { align: 'center' });
      }

      y += imgH + 1;

      // Caption block
      pdf.setFillColor(248, 248, 247);
      pdf.rect(margin, y, imgW, captionH, 'F');
      y += 5;

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(9);
      pdf.setTextColor(180, 100, 20);
      pdf.text(
        `${shot.shotNumber}  ·  ${String(shot.shotType || '').toUpperCase()}  ·  ${String(shot.cameraMovement || '').toUpperCase()}  ·  ${shot.lens || ''}  ·  ${shot.duration || 0}s`,
        margin + 3,
        y,
      );
      y += 5;

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.5);
      pdf.setTextColor(40, 40, 40);
      const actionText = shot.detailedAction || shot.description || '';
      const actionLines = wrapText(actionText, 8.5, imgW - 6).slice(0, 2);
      for (const line of actionLines) {
        pdf.text(line, margin + 3, y);
        y += 4;
      }

      if (shot.dialogue) {
        pdf.setFont('helvetica', 'italic');
        pdf.setFontSize(8.5);
        pdf.setTextColor(90, 60, 20);
        const dialogueLines = wrapText(shot.dialogue, 8.5, imgW - 6).slice(0, 2);
        for (const line of dialogueLines) {
          pdf.text(line, margin + 3, y);
          y += 4;
        }
      }

      y += captionH - 14;
      y += 4;
    }

    if (scene.directorNotes) {
      ensureSpace(10);
      pdf.setFont('helvetica', 'italic');
      pdf.setFontSize(8);
      pdf.setTextColor(110, 110, 110);
      const noteLines = wrapText(`Director's note: ${scene.directorNotes}`, 8, contentW).slice(0, 2);
      for (const line of noteLines) {
        ensureSpace(5);
        pdf.text(line, margin, y);
        y += 4;
      }
    }
    y += 6;
  }

  // Page numbers
  const total = pdf.getNumberOfPages();
  for (let i = 2; i <= total; i++) {
    pdf.setPage(i);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(140, 140, 140);
    pdf.text(`${storyboard.scriptTitle || 'Storyboard'}  ·  ${i} / ${total}`, pageW / 2, pageH - 8, { align: 'center' });
  }

  const filename = `${(storyboard.scriptTitle || 'storyboard').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '_')}-storyboard.pdf`;
  pdf.save(filename);
}

export function storyboardToPlainText(storyboard: StoryboardOutput): string {
  const lines: string[] = [];
  lines.push(`STORYBOARD SCRIPT — ${storyboard.scriptTitle || 'Untitled'}`);
  lines.push('');

  for (const scene of storyboard.storyboard || []) {
    lines.push(`SCENE ${scene.sceneNumber}: ${scene.slugline}`);
    if (scene.mood) lines.push(`(Mood: ${scene.mood})`);
    lines.push('');
    for (const shot of scene.shots || []) {
      lines.push(
        `SHOT ${shot.shotNumber} — ${String(shot.shotType || '').toUpperCase()}, ${String(shot.cameraMovement || '').toUpperCase()}, ${shot.lens || ''}, ${shot.duration || 0}s`,
      );
      lines.push(shot.detailedAction || shot.description || '');
      if (shot.dialogue) {
        lines.push(shot.dialogue);
      }
      lines.push('');
    }
    if (scene.directorNotes) {
      lines.push(`NOTE: ${scene.directorNotes}`);
      lines.push('');
    }
    lines.push('———————————————');
    lines.push('');
  }
  return lines.join('\n');
}
