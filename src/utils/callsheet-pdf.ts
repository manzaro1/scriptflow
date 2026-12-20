import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

export async function generateCallSheetPDF(elementId: string, filename: string): Promise<void> {
  const element = document.getElementById(elementId);
  if (!element) {
    throw new Error('Call sheet element not found');
  }

  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    logging: false,
  });

  const imgData = canvas.toDataURL('image/png');
  const pdf = new jsPDF('p', 'mm', 'a4');
  
  const imgWidth = 210;
  const pageHeight = 297;
  const imgHeight = (canvas.height * imgWidth) / canvas.width;
  
  let heightLeft = imgHeight;
  let position = 0;

  pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
  heightLeft -= pageHeight;

  while (heightLeft >= 0) {
    position = heightLeft - imgHeight;
    pdf.addPage();
    pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
    heightLeft -= pageHeight;
  }

  pdf.save(`${filename}-call-sheet.pdf`);
}

export function extractScriptData(scriptContent: any[]) {
  const characters: string[] = [];
  const scenes: { number: string; location: string; description: string }[] = [];
  const locations: Set<string> = new Set();

  let currentScene = '';
  let sceneDescription = '';

  for (let i = 0; i < scriptContent.length; i++) {
    const block = scriptContent[i];
    
    if (block.type === 'slugline') {
      if (currentScene && sceneDescription) {
        scenes.push({
          number: currentScene,
          location: block.content,
          description: sceneDescription
        });
      }
      currentScene = block.content;
      sceneDescription = '';
      locations.add(block.content);
    }
    
    if (block.type === 'action') {
      sceneDescription += block.content + ' ';
    }
    
    if (block.type === 'character') {
      const charName = block.content.trim().toUpperCase();
      if (!characters.includes(charName)) {
        characters.push(charName);
      }
    }
  }

  // Add final scene
  if (currentScene && sceneDescription) {
    scenes.push({
      number: currentScene,
      location: scenes.length > 0 ? scenes[scenes.length - 1].location : 'TBD',
      description: sceneDescription
    });
  }

  return {
    characters: characters.map((name, idx) => ({
      id: idx + 1,
      name: `${name} (Cast ${idx + 1})`,
      role: name,
      call: '07:00'
    })),
    scenes: scenes.map((scene, idx) => ({
      time: `${7 + Math.floor(idx * 1.5)}:${String((idx * 30) % 60).padStart(2, '0')}`,
      sc: `SC${idx + 1}`,
      desc: scene.description.substring(0, 60) + (scene.description.length > 60 ? '...' : ''),
      cast: idx % 2 === 0 ? '1, 2' : '2, 3',
      loc: scene.location
    })),
    locations: Array.from(locations).slice(0, 3)
  };
}
