import React from 'react';
import { AbsoluteFill, staticFile, useCurrentFrame, interpolate } from 'remotion';

export interface WordTiming { word: string; startFrame: number; endFrame: number }

// Reference caption style: ONE word at a time, lowercase exactly as spoken (ALL CAPS only
// for shouted onomatopoeia like "HUSS!" / "FOUND"), white Montserrat ExtraBold ~62px,
// thin dark outline + soft drop shadow, centred horizontally, word centre at 58% height
// (just BELOW the middle of the frame). No colour highlight, no big bounce.
const fontCss = `@font-face{font-family:'StoryFont';src:url('${staticFile('fonts/Montserrat.ttf')}') format('truetype');font-weight:100 900;}`;

export const WordSubtitles: React.FC<{ words: WordTiming[] }> = ({ words }) => {
  const frame = useCurrentFrame();
  const cur = words.find((w) => frame >= w.startFrame && frame < w.endFrame);
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <style>{fontCss}</style>
      {cur && (
        <div style={{ position: 'absolute', left: 0, right: 0, top: '58%', transform: `translateY(-50%) scale(${interpolate(frame - cur.startFrame, [0, 3], [0.9, 1], { extrapolateRight: 'clamp' })})`, textAlign: 'center' }}>
          <span style={{
            fontFamily: "'StoryFont', 'Montserrat', sans-serif", fontWeight: 800, fontSize: 62, letterSpacing: -0.5,
            color: '#ffffff', WebkitTextStroke: '6px #161616', paintOrder: 'stroke fill',
            textShadow: '0 4px 10px rgba(0,0,0,0.45)',
          }}>{cur.word}</span>
        </div>
      )}
    </AbsoluteFill>
  );
};
