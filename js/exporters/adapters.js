export const pdfExporter = {
  id: 'pdf', label: '匯出 PDF 報告',
  async export(items) {
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
    const w = pdf.internal.pageSize.getWidth() - 20;
    for (let i = 0; i < items.length; i++) {
      if (i > 0) pdf.addPage();
      const cv = await window.html2canvas(items[i].domElement, { backgroundColor: '#0f172a', scale: 2, useCORS: true });
      pdf.addImage(cv.toDataURL('image/png'), 'PNG', 10, 10, w, Math.min((cv.height * w) / cv.width, 275));
    }
    pdf.save(`TW_Stock_Report_${new Date().toISOString().slice(0, 10)}.pdf`);
  }
};

export const pptExporter = {
  id: 'ppt', label: '匯出 PPT 簡報',
  async export(items, meta) {
    const pptx = new window.PptxGenJS();
    pptx.layout = 'LAYOUT_16x9';
    const cover = pptx.addSlide();
    cover.background = { color: '0F172A' };
    cover.addText('台股 10 面板模組化分析報告', { x: 0.8, y: 1.8, w: 8.4, fontSize: 30, bold: true, color: 'F8FAFC', fontFace: 'Microsoft JhengHei' });
    cover.addText(`資料時間：${meta?.updatedAt || ''}`, { x: 0.8, y: 2.7, w: 8.4, fontSize: 14, color: '94A3B8', fontFace: 'Microsoft JhengHei' });

    items.forEach(it => {
      const sl = pptx.addSlide();
      sl.background = { color: '0F172A' };
      sl.addText(`${it.slotTitle}｜${it.title}`, { x: 0.5, y: 0.3, w: 9, fontSize: 16, bold: true, color: '38BDF8', fontFace: 'Microsoft JhengHei' });
      sl.addText((it.kpis || []).map(k => `${k.label}: ${k.value}`).join('  |  '), { x: 0.5, y: 0.78, w: 9, fontSize: 11, color: 'E2E8F0', fontFace: 'Microsoft JhengHei' });
      if (it.chartImage) sl.addImage({ data: it.chartImage, x: 0.5, y: 1.25, w: 9, h: 4.1 });
    });
    await pptx.writeFile({ fileName: `TW_Stock_Report_${new Date().toISOString().slice(0, 10)}.pptx` });
  }
};

export const wordExporter = {
  id: 'word', label: '匯出 Word 文件',
  async export(items, meta) {
    if (window.docx) {
      const { Document, Packer, Paragraph, HeadingLevel, ImageRun, Table, TableRow, TableCell, WidthType } = window.docx;
      const b64 = u => Uint8Array.from(atob(u.split(',')[1]), c => c.charCodeAt(0));
      const ch = [
        new Paragraph({ text: '台股 10 面板模組化分析報告', heading: HeadingLevel.TITLE }),
        new Paragraph(`資料時間：${meta?.updatedAt || ''}`)
      ];
      items.forEach(it => {
        ch.push(new Paragraph({ text: `${it.slotTitle} — ${it.title}`, heading: HeadingLevel.HEADING_1, spacing: { before: 240, after: 80 } }));
        ch.push(new Paragraph((it.kpis || []).map(k => `${k.label}：${k.value}`).join(' ｜ ')));
        if (it.chartImage) ch.push(new Paragraph({ children: [new ImageRun({ data: b64(it.chartImage), transformation: { width: 540, height: 240 } })] }));
        if (it.tableHeaders && it.tableRows) {
          ch.push(new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [it.tableHeaders, ...it.tableRows].map(r => new TableRow({ children: r.map(c => new TableCell({ children: [new Paragraph(String(c))] })) }))
          }));
        }
      });
      const blob = await Packer.toBlob(new Document({ sections: [{ children: ch }] }));
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `TW_Stock_Report_${new Date().toISOString().slice(0, 10)}.docx`;
      a.click();
    } else {
      const html = `<html><head><meta charset="utf-8"></head><body><h1>台股分析報告</h1>${items.map(i => `<h2>${i.title}</h2><p>${(i.kpis || []).map(k => `${k.label}:${k.value}`).join(' | ')}</p>${i.chartImage ? `<img src="${i.chartImage}" width="580"/>` : ''}`).join('')}</body></html>`;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([html], { type: 'application/msword' }));
      a.download = `TW_Stock_Report.doc`;
      a.click();
    }
  }
};
