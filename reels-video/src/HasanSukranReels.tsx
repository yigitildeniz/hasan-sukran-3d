import React from 'react';
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { TransitionSeries, linearTiming } from '@remotion/transitions';
import { slide } from '@remotion/transitions/slide';
import { wipe } from '@remotion/transitions/wipe';

interface SlideSceneProps {
  image: string;
  kicker: string;
  headlineLines: string[];
  accent: string;
  badges: string[];
  panDir?: 'left' | 'right' | 'up';
  cta?: string;
}

const FONT_STACK = "'Segoe UI', 'Montserrat', 'Arial Black', system-ui, sans-serif";

const SlideScene: React.FC<SlideSceneProps> = ({
  image,
  kicker,
  headlineLines,
  accent,
  badges,
  panDir = 'right',
  cta,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  // Smooth Ken Burns zoom + pan (starts at 1.10 to cleanly crop any outer edge)
  const scale = interpolate(frame, [0, durationInFrames], [1.1, 1.22], {
    extrapolateRight: 'clamp',
  });
  const panX =
    panDir === 'left'
      ? interpolate(frame, [0, durationInFrames], [22, -22])
      : panDir === 'right'
        ? interpolate(frame, [0, durationInFrames], [-22, 22])
        : 0;
  const panY =
    panDir === 'up' ? interpolate(frame, [0, durationInFrames], [24, -24]) : -12;

  // Kinetic spring entrance for kicker, headline, and badges
  const kickerSpring = spring({ frame: frame - 2, fps, config: { damping: 14, stiffness: 180 } });
  const badgeSpring = spring({ frame: frame - 18, fps, config: { damping: 14, stiffness: 150 } });
  const ctaPulse = 1 + Math.sin(frame * 0.22) * 0.035;

  return (
    <AbsoluteFill style={{ backgroundColor: '#070b14', overflow: 'hidden', fontFamily: FONT_STACK }}>
      {/* Live 3D Game Visual */}
      <Img
        src={staticFile(image)}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: `scale(${scale}) translate(${panX}px, ${panY}px)`,
        }}
      />

      {/* Cinematic top & bottom gradient scrims for crisp readability */}
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(180deg, rgba(6,10,20,0.82) 0%, rgba(6,10,20,0.18) 32%, rgba(6,10,20,0.12) 55%, rgba(6,10,20,0.92) 100%)',
        }}
      />

      {/* Subtle glowing accent light orb */}
      <div
        style={{
          position: 'absolute',
          top: -140,
          right: -120,
          width: 480,
          height: 480,
          borderRadius: '50%',
          background: accent,
          opacity: 0.22,
          filter: 'blur(90px)',
        }}
      />

      {/* Top Kicker Pill */}
      <div
        style={{
          position: 'absolute',
          top: 130,
          left: 64,
          right: 64,
          display: 'flex',
          justifyContent: 'center',
          transform: `translateY(${(1 - kickerSpring) * -45}px) scale(${0.85 + kickerSpring * 0.15})`,
          opacity: kickerSpring,
        }}
      >
        <div
          style={{
            padding: '16px 34px',
            borderRadius: 999,
            background: 'rgba(10, 15, 28, 0.86)',
            border: `3px solid ${accent}`,
            color: accent,
            fontSize: 34,
            fontWeight: 900,
            letterSpacing: 3,
            textTransform: 'uppercase',
            boxShadow: `0 12px 34px rgba(0,0,0,0.5), 0 0 24px ${accent}44`,
          }}
        >
          {kicker}
        </div>
      </div>

      {/* Bottom Kinetic Headline & Badges */}
      <div
        style={{
          position: 'absolute',
          left: 60,
          right: 60,
          bottom: 185,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: 24,
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {headlineLines.map((line, idx) => {
            const lineSpring = spring({
              frame: frame - (6 + idx * 5),
              fps,
              config: { damping: 13, stiffness: 170 },
            });
            const isHighlight = idx === headlineLines.length - 1;
            return (
              <div
                key={line}
                style={{
                  fontSize: 88,
                  lineHeight: 1.04,
                  fontWeight: 900,
                  letterSpacing: -1.5,
                  color: isHighlight ? accent : '#ffffff',
                  textShadow: '0 10px 32px rgba(0, 0, 0, 0.88), 0 2px 6px rgba(0, 0, 0, 0.95)',
                  transform: `translateY(${(1 - lineSpring) * 75}px) scale(${0.88 + lineSpring * 0.12})`,
                  opacity: lineSpring,
                }}
              >
                {line}
              </div>
            );
          })}
        </div>

        {/* Feature Chips */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: 16,
            marginTop: 8,
            transform: `translateY(${(1 - badgeSpring) * 40}px)`,
            opacity: badgeSpring,
          }}
        >
          {badges.map((b) => (
            <div
              key={b}
              style={{
                padding: '14px 28px',
                borderRadius: 18,
                background: 'rgba(15, 23, 42, 0.86)',
                border: '2px solid rgba(255, 255, 255, 0.24)',
                color: '#f8fafc',
                fontSize: 32,
                fontWeight: 800,
                boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
              }}
            >
              {b}
            </div>
          ))}
        </div>

        {/* Optional CTA Pill on Final Scene */}
        {cta && (
          <div
            style={{
              marginTop: 18,
              padding: '24px 54px',
              borderRadius: 999,
              background: `linear-gradient(135deg, ${accent}, #f59e0b)`,
              color: '#090d16',
              fontSize: 40,
              fontWeight: 900,
              letterSpacing: 1,
              boxShadow: `0 14px 40px ${accent}66`,
              transform: `scale(${badgeSpring * ctaPulse})`,
              opacity: badgeSpring,
            }}
          >
            {cta}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};

export const HasanSukranReels: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const progress = Math.min(1, frame / durationInFrames);

  return (
    <AbsoluteFill style={{ backgroundColor: '#050811' }}>
      <TransitionSeries>
        {/* Scene 1: Okul Bahçesi & Yılbaşı Ağacı (0.0s - 3.8s) */}
        <TransitionSeries.Sequence durationInFrames={115}>
          <SlideScene
            image="shots/shot1.png"
            kicker="🔥 ETİMESGUT • ANKARA"
            headlineLines={['OKULUMUZ ARTIK', '3D AÇIK DÜNYA!']}
            accent="#facc15"
            badges={['Hasan Şükran Saruhan', '🎄 Işıklı Yılbaşı Ağacı']}
            panDir="right"
          />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={slide({ direction: 'from-right' })}
          timing={linearTiming({ durationInFrames: 12 })}
        />

        {/* Scene 2: 6-G Sınıfı & Dinamik Karakter (3.4s - 7.2s) */}
        <TransitionSeries.Sequence durationInFrames={115}>
          <SlideScene
            image="shots/shot2.png"
            kicker="🏫 6-G & 6-H SINIFLARI"
            headlineLines={['ADINI YAZ,', 'SIRANA OTUR!']}
            accent="#38bdf8"
            badges={['Canlı Ders & Zil', 'Satranç', 'Sadık Abi Kantin']}
            panDir="left"
          />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={wipe({ direction: 'from-bottom' })}
          timing={linearTiming({ durationInFrames: 12 })}
        />

        {/* Scene 3: Beton Futbol Sahası (6.8s - 10.6s) */}
        <TransitionSeries.Sequence durationInFrames={115}>
          <SlideScene
            image="shots/shot3.png"
            kicker="⚽ YENİ GÜNCELLEME"
            headlineLines={['BETON SAHADA', 'ŞUT & MAÇ KEYFİ!']}
            accent="#4ade80"
            badges={['Top Sür & Şut Çek', 'Fileli Kaleler', 'Gol Sevinci']}
            panDir="up"
          />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={slide({ direction: 'from-left' })}
          timing={linearTiming({ durationInFrames: 12 })}
        />

        {/* Scene 4: Okul Servisi, Çok Oyunculu & CTA (10.2s - 15.0s) */}
        <TransitionSeries.Sequence durationInFrames={141}>
          <SlideScene
            image="shots/shot4.png"
            kicker="🌐 ÇOK OYUNCULU + SOHBET"
            headlineLines={['ARKADAŞLARINLA', 'CANLI OYNA!']}
            accent="#fb7185"
            badges={['🚌 Okul Servisi', '💬 Canlı Sohbet', '📱 Mobil & PC']}
            panDir="right"
            cta="ŞİMDİ OYNA • hasansukrann.netlify.app"
          />
        </TransitionSeries.Sequence>
      </TransitionSeries>

      {/* Bottom Reels Progress Bar */}
      <div
        style={{
          position: 'absolute',
          left: 48,
          right: 48,
          bottom: 72,
          height: 10,
          borderRadius: 999,
          background: 'rgba(255, 255, 255, 0.2)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: `${progress * 100}%`,
            height: '100%',
            borderRadius: 999,
            background: 'linear-gradient(90deg, #facc15, #38bdf8, #4ade80, #fb7185)',
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
