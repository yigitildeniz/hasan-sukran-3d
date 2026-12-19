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
import { TransitionSeries, springTiming } from '@remotion/transitions';
import { slide } from '@remotion/transitions/slide';
import { fade } from '@remotion/transitions/fade';
import { wipe } from '@remotion/transitions/wipe';

interface SlideSceneProps {
  image: string;
  kicker: string;
  headline: string;
  accent: string;
  panDir?: 'left' | 'right' | 'up';
  urlCta?: string;
}

const FONT_STACK = "'Segoe UI', 'Montserrat', 'Arial Black', system-ui, sans-serif";

const SlideScene: React.FC<SlideSceneProps> = ({
  image,
  kicker,
  headline,
  accent,
  panDir = 'right',
  urlCta,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  // Edge-to-edge Ken Burns zoom + gentle pan (1.16 -> 1.25 guarantees zero capture border on any edge)
  const scale = interpolate(frame, [0, durationInFrames], [1.16, 1.25], {
    extrapolateRight: 'clamp',
  });
  const panX =
    panDir === 'left'
      ? interpolate(frame, [0, durationInFrames], [14, -14])
      : panDir === 'right'
        ? interpolate(frame, [0, durationInFrames], [-14, 14])
        : 0;
  const panY =
    panDir === 'up' ? interpolate(frame, [0, durationInFrames], [12, -16]) : -8;

  const kickerSpring = spring({ frame: frame - 3, fps, config: { damping: 16, stiffness: 170 } });
  const textSpring = spring({ frame: frame - 7, fps, config: { damping: 15, stiffness: 155 } });
  const ctaSpring = spring({ frame: frame - 15, fps, config: { damping: 14, stiffness: 150 } });
  const ctaPulse = 1 + Math.sin(frame * 0.22) * 0.03;

  const isLongHeadline = headline.length > 44;

  return (
    <AbsoluteFill style={{ backgroundColor: '#070b14', overflow: 'hidden', fontFamily: FONT_STACK }}>
      {/* Live 3D Game Visual (positioned to crop capture edge cleanly) */}
      <Img
        src={staticFile(image)}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: '46% 42%',
          transform: `scale(${scale}) translate(${panX}px, ${panY}px)`,
        }}
      />

      {/* Cinematic top & bottom gradient scrims for crisp readability */}
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(180deg, rgba(6,10,20,0.76) 0%, rgba(6,10,20,0.10) 28%, rgba(6,10,20,0.10) 52%, rgba(6,10,20,0.92) 100%)',
        }}
      />

      {/* Top Kicker Pill */}
      <div
        style={{
          position: 'absolute',
          top: 136,
          left: 64,
          right: 64,
          display: 'flex',
          justifyContent: 'center',
          transform: `translateY(${(1 - kickerSpring) * -36}px) scale(${0.88 + kickerSpring * 0.12})`,
          opacity: kickerSpring,
        }}
      >
        <div
          style={{
            padding: '15px 34px',
            borderRadius: 999,
            background: 'rgba(10, 15, 28, 0.86)',
            border: `3px solid ${accent}`,
            color: accent,
            fontSize: 32,
            fontWeight: 900,
            letterSpacing: 2.4,
            textTransform: 'uppercase',
            textAlign: 'center',
            boxShadow: `0 12px 34px rgba(0,0,0,0.5), 0 0 24px ${accent}44`,
          }}
        >
          {kicker}
        </div>
      </div>

      {/* Bottom Kinetic Headline + Optional Double-'n' URL CTA */}
      <div
        style={{
          position: 'absolute',
          left: 64,
          right: 64,
          bottom: 185,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: 28,
        }}
      >
        <div
          style={{
            maxWidth: 952,
            fontSize: isLongHeadline ? 62 : 74,
            lineHeight: 1.14,
            fontWeight: 900,
            letterSpacing: -0.8,
            color: '#ffffff',
            wordWrap: 'break-word',
            textShadow: '0 10px 32px rgba(0, 0, 0, 0.92), 0 3px 8px rgba(0, 0, 0, 0.98)',
            transform: `translateY(${(1 - textSpring) * 60}px) scale(${0.92 + textSpring * 0.08})`,
            opacity: textSpring,
          }}
        >
          {headline}
        </div>

        {urlCta && (
          <div
            style={{
              padding: '24px 52px',
              borderRadius: 999,
              background: `linear-gradient(135deg, ${accent}, #f59e0b)`,
              color: '#090d16',
              fontSize: 44,
              fontWeight: 900,
              letterSpacing: 0.5,
              boxShadow: `0 16px 44px ${accent}66, 0 8px 24px rgba(0,0,0,0.6)`,
              transform: `scale(${ctaSpring * ctaPulse})`,
              opacity: ctaSpring,
            }}
          >
            {urlCta}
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

  const smoothTransition = springTiming({
    config: { damping: 200 },
    durationInFrames: 12,
  });

  return (
    <AbsoluteFill style={{ backgroundColor: '#050811' }}>
      {/* 4 x 99f + 102f - 4 x 12f = 450 frames = exactly 15.0s @ 30fps (100% silent, no voiceover) */}
      <TransitionSeries>
        {/* 0-3 sn: Okul dış görünümü / giriş */}
        <TransitionSeries.Sequence durationInFrames={99}>
          <SlideScene
            image="shots/shot_school.png"
            kicker="🏫 HASAN ŞÜKRAN SARUHAN"
            headline="Okulumuzu 3D oyuna çevirdim... 😱"
            accent="#facc15"
            panDir="right"
          />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={slide({ direction: 'from-right' })}
          timing={smoothTransition}
        />

        {/* 3-6 sn: Komagene ve Kardeş Payı Market sahnesi */}
        <TransitionSeries.Sequence durationInFrames={99}>
          <SlideScene
            image="shots/shot_shops.png"
            kicker="🍜 KOMAGENE & KARDEŞ PAYI"
            headline="6-G'den Komagene'ye, Kardeş Payı'nda noodle'a kadar her şey var!"
            accent="#fb923c"
            panDir="left"
          />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={smoothTransition}
        />

        {/* 6-9 sn: Enes Batur'un geldiği sahne */}
        <TransitionSeries.Sequence durationInFrames={99}>
          <SlideScene
            image="shots/shot_enes.png"
            kicker="⭐ SÜRPRİZ MİSAFİR"
            headline="Arada Enes Batur bile okula geliyor!"
            accent="#38bdf8"
            panDir="up"
          />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={slide({ direction: 'from-left' })}
          timing={smoothTransition}
        />

        {/* 9-12 sn: Müdürün kovalama / yakalama sahnesi ve görev yapma anları */}
        <TransitionSeries.Sequence durationInFrames={99}>
          <SlideScene
            image="shots/shot_mudur.png"
            kicker="🚨 DİKKAT ET!"
            headline="Görevleri yap ama dikkat et, müdür yakalamasın! 🏃‍♂️"
            accent="#fb7185"
            panDir="right"
          />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={wipe({ direction: 'from-bottom' })}
          timing={smoothTransition}
        />

        {/* 12-15 sn: Geniş açı kapanış & çift 'n' ile link */}
        <TransitionSeries.Sequence durationInFrames={102}>
          <SlideScene
            image="shots/shot_wide.png"
            kicker="🎮 HEMEN OYNA • MOBİL & PC"
            headline="İndirme yok, bedava! Bio'daki linkten gir"
            accent="#4ade80"
            panDir="up"
            urlCta="hasansukrann.netlify.app"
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
            background: 'linear-gradient(90deg, #facc15, #fb923c, #38bdf8, #fb7185, #4ade80)',
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
