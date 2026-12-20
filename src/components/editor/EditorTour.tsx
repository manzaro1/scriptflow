"use client";

import React, { useEffect, useState } from 'react';
import Joyride, { CallBackProps, STATUS, Step } from 'react-joyride';

const STORAGE_KEY = 'hasSeenScriptEditorTour';

interface EditorTourProps {
  run: boolean;
  onDone: () => void;
}

const steps: Step[] = [
  {
    target: '.editor-script-area',
    content: 'This is your screenplay page. Click any block to write. Use Enter for a new block and Backspace on an empty block to remove it.',
    placement: 'center',
    disableBeacon: true,
  },
  {
    target: '.editor-element-bar',
    content: 'Choose the block type here: Scene Heading, Action, Character, Dialogue, Parenthetical, or Transition. Tap/click to change the current block. You can also press Tab to cycle.',
    placement: 'bottom',
  },
  {
    target: '.editor-toolbar',
    content: 'Save, generate scenes, use AI tools, export, and share from the toolbar. On mobile, use the menu buttons to access panels.',
    placement: 'bottom',
  },
  {
    target: '.editor-scenes-toggle',
    content: 'Open Scene Navigator to jump between scene headings quickly.',
    placement: 'bottom',
  },
  {
    target: '.editor-ai-toggle',
    content: 'Open AI Studio for feedback, character chat, formatting, and more.',
    placement: 'bottom',
  },
];

const EditorTour = ({ run, onDone }: EditorTourProps) => {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 1024);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const handleCallback = (data: CallBackProps) => {
    const { status } = data;
    if ([STATUS.FINISHED, STATUS.SKIPPED].includes(status as any)) {
      try { localStorage.setItem(STORAGE_KEY, 'true'); } catch {}
      onDone();
    }
  };

  const mobileSteps: Step[] = steps.map((s) => {
    if (s.target === '.editor-scenes-toggle') {
      return { ...s, content: 'Use this Scenes button to open scene navigation on mobile.' };
    }
    if (s.target === '.editor-ai-toggle') {
      return { ...s, content: 'Use this AI button to open AI tools in a panel on mobile.' };
    }
    return s;
  });

  return (
    <Joyride
      steps={isMobile ? mobileSteps : steps}
      run={run}
      continuous
      showProgress
      showSkipButton
      scrollToFirstStep
      callback={handleCallback}
      styles={{
        options: {
          primaryColor: '#7c3aed',
          zIndex: 10000,
        },
      }}
      locale={{ last: 'Done' }}
    />
  );
};

export const shouldRunEditorTour = () => {
  try { return localStorage.getItem(STORAGE_KEY) !== 'true'; } catch { return false; }
};

export const resetEditorTour = () => {
  try { localStorage.removeItem(STORAGE_KEY); } catch {}
};

export default EditorTour;
