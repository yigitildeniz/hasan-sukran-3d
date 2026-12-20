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

const FONT_STACK = "'Segoe UI', 'Montserrat', 'Arial Black', system-ui, sans-serif";

interface ChatTurnVisual {
  sender: string;
  isUser: boolean;
  text: string;
  appearFrame: number;
}

const TypingDots: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, padding: '8px 4px' }}>
      {[0, 1, 2].map((i) => {
        const y = Math.sin(frame * 0.35 - i * 0.9) * 6;
        const op = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(frame * 0.35 - i * 0.9));
        return (
          <span
            key={i}
            style={{
              width: 14,
              height: 14,
              borderRadius: '50%',
              background: '#f8fafc',
              transform: `translateY(${y}px)`,
              opacity: op,
            }}
          />
        );
      })}
    </div>
  );
};

interface NpcChatCardVisualProps {
  npcName: string;
  accent: string;
  kicker?: string;
  actionBadge?: string;
  turns: ChatTurnVisual[];
  typingFrom?: number;
  typingUntil?: number;
  inputTypingText?: string;
  inputTypingStart?: number;
  inputTypingEnd?: number;
}

const NpcChatCardVisual: React.FC<NpcChatCardVisualProps> = ({
  npcName,
  accent,
  kicker = 'YAPAY ZEKA SOHBET • GEMINI 2.5 FLASH',
  actionBadge,
  turns,
  typingFrom,
  typingUntil,
  inputTypingText,
  inputTypingStart = 0,
  inputTypingEnd = 30,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const cardSpring = spring({ frame: frame - 3, fps, config: { damping: 16, stiffness: 170 } });

  const showTyping =
    typeof typingFrom === 'number' &&
    typeof typingUntil === 'number' &&
    frame >= typingFrom &&
    frame < typingUntil;

  let typedPreview = '';
  if (inputTypingText && frame >= inputTypingStart && frame < inputTypingEnd) {
    const prog = (frame - inputTypingStart) / Math.max(1, inputTypingEnd - inputTypingStart);
    const chars = Math.min(inputTypingText.length, Math.floor(prog * inputTypingText.length) + 1);
    typedPreview = inputTypingText.slice(0, chars);
  }

  return (
    <div
      style={{
        width: 956,
        borderRadius: 34,
        background: 'rgba(11, 16, 27, 0.93)',
        border: `4px solid ${accent}`,
        boxShadow: `0 24px 64px rgba(0,0,0,0.72), 0 0 36px ${accent}33`,
        padding: '28px 30px',
        display: 'flex',
        flexDirection: 'column',
        gap: 18,
        transform: `translateY(${(1 - cardSpring) * 70}px) scale(${0.92 + cardSpring * 0.08})`,
        opacity: cardSpring,
      }}
    >
      {/* Header matching in-game NpcChatModal */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingBottom: 16,
          borderBottom: '2px solid rgba(255,255,255,0.14)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <span
            style={{
              width: 22,
              height: 22,
              borderRadius: '50%',
              background: accent,
              boxShadow: `0 0 18px ${accent}`,
            }}
          />
          <div>
            <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: 2, color: '#94a3b8' }}>
              {kicker}
            </div>
            <div style={{ fontSize: 38, fontWeight: 900, color: '#f8fafc' }}>{npcName}</div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {actionBadge && (
            <div
              style={{
                padding: '10px 18px',
                borderRadius: 16,
                border: '2px solid rgba(250, 204, 21, 0.7)',
                background: 'rgba(250, 204, 21, 0.18)',
                color: '#fef08a',
                fontSize: 24,
                fontWeight: 800,
              }}
            >
              {actionBadge}
            </div>
          )}
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 14,
              border: '2px solid rgba(56, 189, 248, 0.5)',
              background: 'rgba(56, 189, 248, 0.16)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 28,
            }}
          >
            🔊
          </div>
        </div>
      </div>

      {/* Messages */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {turns.map((t, idx) => {
          if (frame < t.appearFrame) return null;
          const mSpring = spring({ frame: frame - t.appearFrame, fps, config: { damping: 15, stiffness: 180 } });
          return (
            <div
              key={idx}
              style={{
                alignSelf: t.isUser ? 'flex-end' : 'flex-start',
                maxWidth: '90%',
                padding: '18px 24px',
                borderRadius: 24,
                background: t.isUser ? 'rgba(14, 116, 144, 0.42)' : 'rgba(24, 33, 52, 0.94)',
                border: `2.5px solid ${t.isUser ? 'rgba(56, 189, 248, 0.65)' : `${accent}aa`}`,
                transform: `translateY(${(1 - mSpring) * 28}px) scale(${0.94 + mSpring * 0.06})`,
                opacity: mSpring,
              }}
            >
              <div
                style={{
                  fontSize: 22,
                  fontWeight: 900,
                  color: t.isUser ? '#93c5fd' : accent,
                  marginBottom: 6,
                }}
              >
                {t.sender}
              </div>
              <div style={{ fontSize: 32, fontWeight: 700, lineHeight: 1.32, color: '#f8fafc' }}>
                {t.text}
              </div>
            </div>
          );
        })}

        {showTyping && (
          <div
            style={{
              alignSelf: 'flex-start',
              padding: '14px 24px',
              borderRadius: 24,
              background: 'rgba(24, 33, 52, 0.94)',
              border: `2.5px solid ${accent}aa`,
            }}
          >
            <div style={{ fontSize: 22, fontWeight: 900, color: accent, marginBottom: 4 }}>{npcName}</div>
            <TypingDots />
          </div>
        )}
      </div>

      {/* Input bar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 6 }}>
        <div
          style={{
            flex: 1,
            padding: '18px 22px',
            borderRadius: 18,
            border: '2.5px solid rgba(56, 189, 248, 0.6)',
            background: 'rgba(7, 11, 20, 0.95)',
            color: typedPreview ? '#f8fafc' : '#64748b',
            fontSize: 28,
            fontWeight: 600,
            minHeight: 38,
          }}
        >
          {typedPreview ? `${typedPreview}|` : 'Bir şey yaz ve gönder...'}
        </div>
        <div
          style={{
            padding: '18px 28px',
            borderRadius: 18,
            background: 'linear-gradient(135deg, #0284c7, #2563eb)',
            color: '#ffffff',
            fontSize: 28,
            fontWeight: 900,
          }}
        >
          Gönder
        </div>
      </div>
    </div>
  );
};

/* ---------------- Scene 1: 0-3s Hook — Approaching Kerem Ömer + [E] Prompt ---------------- */
const Scene1Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const scale = interpolate(frame, [0, durationInFrames], [1.14, 1.3], { extrapolateRight: 'clamp' });
  const panX = interpolate(frame, [0, durationInFrames], [-22, 18]);

  const kickerSpring = spring({ frame: frame - 2, fps, config: { damping: 16, stiffness: 175 } });
  const titleSpring = spring({ frame: frame - 6, fps, config: { damping: 15, stiffness: 160 } });
  const promptSpring = spring({ frame: frame - 32, fps, config: { damping: 14, stiffness: 185 } });
  const modalPop = spring({ frame: frame - 66, fps, config: { damping: 16, stiffness: 170 } });

  return (
    <AbsoluteFill style={{ backgroundColor: '#070b14', overflow: 'hidden', fontFamily: FONT_STACK }}>
      <Img
        src={staticFile('shots/shot4.png')}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: '46% 42%',
          transform: `scale(${scale}) translate(${panX}px, -8px)`,
        }}
      />
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(180deg, rgba(6,10,20,0.88) 0%, rgba(6,10,20,0.16) 36%, rgba(6,10,20,0.12) 58%, rgba(6,10,20,0.92) 100%)',
        }}
      />

      {/* Top Kicker + Bold Hook Headline */}
      <div
        style={{
          position: 'absolute',
          top: 126,
          left: 56,
          right: 56,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: 24,
        }}
      >
        <div
          style={{
            padding: '15px 34px',
            borderRadius: 999,
            background: 'rgba(10, 15, 28, 0.88)',
            border: '3px solid #facc15',
            color: '#facc15',
            fontSize: 32,
            fontWeight: 900,
            letterSpacing: 2.2,
            transform: `translateY(${(1 - kickerSpring) * -36}px)`,
            opacity: kickerSpring,
          }}
        >
          🔥 YENİ GÜNCELLEME • YAPAY ZEKA
        </div>

        <div
          style={{
            maxWidth: 960,
            fontSize: 66,
            lineHeight: 1.12,
            fontWeight: 900,
            color: '#ffffff',
            textShadow: '0 10px 32px rgba(0, 0, 0, 0.94), 0 3px 8px rgba(0, 0, 0, 0.98)',
            transform: `translateY(${(1 - titleSpring) * 50}px) scale(${0.92 + titleSpring * 0.08})`,
            opacity: titleSpring,
          }}
        >
          GTA 6’da bile olmayan özellik bizim okulun oyununa geldi!
        </div>
      </div>

      {/* Bottom [E] Kerem Ömer ile konuş prompt + opening modal preview */}
      <div
        style={{
          position: 'absolute',
          left: 56,
          right: 56,
          bottom: 175,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 24,
        }}
      >
        {frame >= 64 && (
          <div
            style={{
              padding: '20px 32px',
              borderRadius: 24,
              background: 'rgba(11, 16, 27, 0.93)',
              border: '3px solid #facc15',
              color: '#f8fafc',
              fontSize: 32,
              fontWeight: 800,
              transform: `scale(${0.86 + modalPop * 0.14})`,
              opacity: modalPop,
              boxShadow: '0 18px 46px rgba(0,0,0,0.7)',
            }}
          >
            💬 Kerem Ömer sohbeti açılıyor...
          </div>
        )}

        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 18,
            padding: '20px 38px',
            borderRadius: 999,
            background: 'rgba(12, 18, 30, 0.92)',
            border: '3px solid #facc15',
            boxShadow: '0 14px 40px rgba(0,0,0,0.65), 0 0 26px rgba(250, 204, 21, 0.35)',
            transform: `translateY(${(1 - promptSpring) * 40}px) scale(${0.9 + promptSpring * 0.1})`,
            opacity: promptSpring,
          }}
        >
          <span
            style={{
              width: 54,
              height: 54,
              borderRadius: 14,
              background: '#facc15',
              color: '#0b101b',
              fontSize: 34,
              fontWeight: 900,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            E
          </span>
          <span style={{ fontSize: 36, fontWeight: 900, color: '#ffffff' }}>
            Kerem Ömer ile konuş
          </span>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ---------------- Scene 2: 3-9s — Kerem Ömer Gemini AI Chat ---------------- */
const Scene2KeremChat: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const scale = interpolate(frame, [0, durationInFrames], [1.18, 1.27], { extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill style={{ backgroundColor: '#070b14', overflow: 'hidden', fontFamily: FONT_STACK }}>
      <Img
        src={staticFile('shots/shot4.png')}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: '50% 42%',
          transform: `scale(${scale})`,
        }}
      />
      <AbsoluteFill
        style={{
          background: 'linear-gradient(180deg, rgba(6,10,20,0.82) 0%, rgba(6,10,20,0.45) 45%, rgba(6,10,20,0.88) 100%)',
        }}
      />

      {/* Top Kicker */}
      <div
        style={{
          position: 'absolute',
          top: 120,
          left: 56,
          right: 56,
          display: 'flex',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            padding: '15px 34px',
            borderRadius: 999,
            background: 'rgba(10, 15, 28, 0.88)',
            border: '3px solid #38bdf8',
            color: '#38bdf8',
            fontSize: 32,
            fontWeight: 900,
            letterSpacing: 2.2,
          }}
        >
          🤖 CANLI YAPAY ZEKA SOHBETİ
        </div>
      </div>

      {/* Centered Crisp 9:16 Chat Modal */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          paddingTop: 40,
        }}
      >
        <NpcChatCardVisual
          npcName="Kerem Ömer"
          accent="#facc15"
          actionBadge="🚌 Servise Bin"
          inputTypingText="Bugün serviste nereye oturacaksın?"
          inputTypingStart={8}
          inputTypingEnd={44}
          typingFrom={48}
          typingUntil={84}
          turns={[
            {
              sender: 'Kerem Ömer',
              isUser: false,
              text: 'Selam! Akşam servisi gelince en ön koltuğu ben kapıyorum, sakın göz koyma!',
              appearFrame: 0,
            },
            {
              sender: 'Sen',
              isUser: true,
              text: 'Bugün serviste nereye oturacaksın?',
              appearFrame: 46,
            },
            {
              sender: 'Kerem Ömer',
              isUser: false,
              text: 'Soru mu bu? Tabii ki en ön koltuğa! Zil çalar çalmaz kapıdan fırlayıp şoför abinin yanını kapıyorum, kimseye bırakmam! 🚌',
              appearFrame: 84,
            },
          ]}
        />
      </div>
    </AbsoluteFill>
  );
};

/* ---------------- Scene 3: 9-14s — Hatice Abla (All Bots Are Live!) ---------------- */
const Scene3HaticeChat: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const scale = interpolate(frame, [0, durationInFrames], [1.16, 1.24], { extrapolateRight: 'clamp' });
  const titleSpring = spring({ frame: frame - 4, fps, config: { damping: 15, stiffness: 165 } });

  return (
    <AbsoluteFill style={{ backgroundColor: '#070b14', overflow: 'hidden', fontFamily: FONT_STACK }}>
      <Img
        src={staticFile('shots/shot_ai_hatice_chat.png')}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: '46% 40%',
          transform: `scale(${scale})`,
        }}
      />
      <AbsoluteFill
        style={{
          background: 'linear-gradient(180deg, rgba(6,10,20,0.88) 0%, rgba(6,10,20,0.34) 38%, rgba(6,10,20,0.92) 100%)',
        }}
      />

      {/* Top Headline */}
      <div
        style={{
          position: 'absolute',
          top: 120,
          left: 56,
          right: 56,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: 20,
        }}
      >
        <div
          style={{
            padding: '14px 32px',
            borderRadius: 999,
            background: 'rgba(10, 15, 28, 0.88)',
            border: '3px solid #f59e0b',
            color: '#f59e0b',
            fontSize: 30,
            fontWeight: 900,
            letterSpacing: 2,
          }}
        >
          🔥 HAS ATAKENT PİDE KEBAB • HATİCE ABLA
        </div>
        <div
          style={{
            maxWidth: 960,
            fontSize: 60,
            lineHeight: 1.12,
            fontWeight: 900,
            color: '#ffffff',
            textShadow: '0 10px 32px rgba(0, 0, 0, 0.94)',
            transform: `translateY(${(1 - titleSpring) * 44}px)`,
            opacity: titleSpring,
          }}
        >
          Artık oyundaki TÜM botlarla canlı konuşabiliyorsun!
        </div>
      </div>

      {/* Lower-center Hatice Abla Chat Modal */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 168,
          display: 'flex',
          justifyContent: 'center',
        }}
      >
        <NpcChatCardVisual
          npcName="Hatice Abla"
          accent="#f59e0b"
          actionBadge="🍽️ Sipariş Menüsü"
          inputTypingText="Selam Hatice Abla, bugün ne yesem?"
          inputTypingStart={6}
          inputTypingEnd={38}
          typingFrom={42}
          typingUntil={72}
          turns={[
            {
              sender: 'Sen',
              isUser: true,
              text: 'Selam Hatice Abla, bugün ne yesem?',
              appearFrame: 40,
            },
            {
              sender: 'Hatice Abla',
              isUser: false,
              text: 'Hoş geldin kuzum! Taş fırından sıcak Lahmacun, Öğrenci Servis (140 TL) veya Dürüm + Ayran (120 TL) hazır, hangisini sarayım? 🔥',
              appearFrame: 72,
            },
          ]}
        />
      </div>
    </AbsoluteFill>
  );
};

/* ---------------- Scene 4: 14-19s — Multiplayer Live Chat + Exact Original CTA Outro ---------------- */
const Scene4MultiplayerOutro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const scale = interpolate(frame, [0, durationInFrames], [1.16, 1.26], { extrapolateRight: 'clamp' });
  const chatSpring = spring({ frame: frame - 4, fps, config: { damping: 16, stiffness: 170 } });
  const ctaSpring = spring({ frame: frame - 56, fps, config: { damping: 14, stiffness: 155 } });
  const ctaPulse = 1 + Math.sin(frame * 0.22) * 0.032;

  const mpMsg = 'Selam, bahçede misin? 👋';
  const showTyping = frame >= 8 && frame < 36;
  const typedLen = showTyping ? Math.min(mpMsg.length, Math.floor(((frame - 8) / 28) * mpMsg.length) + 1) : 0;

  return (
    <AbsoluteFill style={{ backgroundColor: '#070b14', overflow: 'hidden', fontFamily: FONT_STACK }}>
      <Img
        src={staticFile('shots/shot_ai_multiplayer.png')}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: '46% 42%',
          transform: `scale(${scale}) translateY(-10px)`,
        }}
      />
      <AbsoluteFill
        style={{
          background: 'linear-gradient(180deg, rgba(6,10,20,0.82) 0%, rgba(6,10,20,0.18) 38%, rgba(6,10,20,0.94) 100%)',
        }}
      />

      {/* Top Kicker */}
      <div
        style={{
          position: 'absolute',
          top: 126,
          left: 56,
          right: 56,
          display: 'flex',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            padding: '15px 34px',
            borderRadius: 999,
            background: 'rgba(10, 15, 28, 0.88)',
            border: '3px solid #4ade80',
            color: '#4ade80',
            fontSize: 32,
            fontWeight: 900,
            letterSpacing: 2.2,
          }}
        >
          🌐 ÇOK OYUNCULU + CANLI SOHBET
        </div>
      </div>

      {/* Live Multiplayer Chat Box */}
      <div
        style={{
          position: 'absolute',
          top: 260,
          left: 64,
          right: 64,
          borderRadius: 28,
          background: 'rgba(10, 15, 25, 0.9)',
          border: '3px solid rgba(56, 189, 248, 0.65)',
          padding: '22px 26px',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          boxShadow: '0 20px 52px rgba(0,0,0,0.65)',
          transform: `translateY(${(1 - chatSpring) * 40}px)`,
          opacity: chatSpring,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 28, fontWeight: 900, color: '#f8fafc' }}>
            <span style={{ width: 16, height: 16, borderRadius: '50%', background: '#34d399', boxShadow: '0 0 12px #34d399' }} />
            Çevrimiçi: 6 Oyuncu · 💬 Canlı Sohbet
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {frame >= 38 && (
            <div style={{ padding: '12px 18px', borderRadius: 16, background: 'rgba(14, 116, 144, 0.36)', fontSize: 30, color: '#f8fafc' }}>
              <strong style={{ color: '#38bdf8' }}>Sen:</strong> {mpMsg}
            </div>
          )}
          {frame >= 62 && (
            <div style={{ padding: '12px 18px', borderRadius: 16, background: 'rgba(30, 41, 59, 0.85)', fontSize: 30, color: '#f8fafc' }}>
              <strong style={{ color: '#4ade80' }}>Sefa:</strong> Evet, gel beton sahada maç yapalım! ⚽
            </div>
          )}
        </div>

        <div style={{ display: 'flex', gap: 12 }}>
          <div
            style={{
              flex: 1,
              padding: '14px 18px',
              borderRadius: 14,
              border: '2px solid rgba(56, 189, 248, 0.5)',
              background: 'rgba(7, 11, 20, 0.92)',
              color: showTyping ? '#f8fafc' : '#64748b',
              fontSize: 26,
            }}
          >
            {showTyping ? `${mpMsg.slice(0, typedLen)}|` : 'Mesaj yaz...'}
          </div>
          <div
            style={{
              padding: '14px 24px',
              borderRadius: 14,
              background: 'rgba(14, 116, 144, 0.92)',
              color: '#ffffff',
              fontSize: 26,
              fontWeight: 800,
            }}
          >
            Gönder
          </div>
        </div>
      </div>

      {/* Exact Original Closing Style CTA */}
      <div
        style={{
          position: 'absolute',
          left: 56,
          right: 56,
          bottom: 185,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: 26,
        }}
      >
        <div
          style={{
            fontSize: 66,
            lineHeight: 1.12,
            fontWeight: 900,
            color: '#ffffff',
            textShadow: '0 10px 32px rgba(0, 0, 0, 0.94)',
            transform: `translateY(${(1 - ctaSpring) * 50}px)`,
            opacity: ctaSpring,
          }}
        >
          İndirme yok, mobil & PC’de hemen gir!
        </div>

        <div
          style={{
            padding: '24px 48px',
            borderRadius: 999,
            background: 'linear-gradient(135deg, #4ade80, #f59e0b)',
            color: '#090d16',
            fontSize: 40,
            fontWeight: 900,
            letterSpacing: 0.4,
            boxShadow: '0 16px 44px rgba(74, 222, 128, 0.45), 0 8px 24px rgba(0,0,0,0.65)',
            transform: `scale(${ctaSpring * ctaPulse})`,
            opacity: ctaSpring,
          }}
        >
          Ücretsiz oyna: hasansukrann.netlify.app
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const AiUpdateReels: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const progress = Math.min(1, frame / durationInFrames);

  const smoothTransition = springTiming({
    config: { damping: 200 },
    durationInFrames: 12,
  });

  return (
    <AbsoluteFill style={{ backgroundColor: '#050811' }}>
      {/* 99 + 192 + 162 + 153 - 3*12 = 570 frames = 19.0s @ 30fps (100% silent for ElevenLabs voiceover) */}
      <TransitionSeries>
        {/* 0-3 sn: Hook — Kerem Ömer'e yaklaş + [E] ile sohbet aç */}
        <TransitionSeries.Sequence durationInFrames={99}>
          <Scene1Hook />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={slide({ direction: 'from-right' })}
          timing={smoothTransition}
        />

        {/* 3-9 sn: Kerem Ömer Gemini AI Sohbet */}
        <TransitionSeries.Sequence durationInFrames={192}>
          <Scene2KeremChat />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={smoothTransition}
        />

        {/* 9-14 sn: İkinci Karakter — Hatice Abla */}
        <TransitionSeries.Sequence durationInFrames={162}>
          <Scene3HaticeChat />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={wipe({ direction: 'from-bottom' })}
          timing={smoothTransition}
        />

        {/* 14-19 sn: Multiplayer Live Chat + Original Closing CTA */}
        <TransitionSeries.Sequence durationInFrames={153}>
          <Scene4MultiplayerOutro />
        </TransitionSeries.Sequence>
      </TransitionSeries>

      {/* Same Bottom Reels Progress Bar as original video */}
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
            background: 'linear-gradient(90deg, #facc15, #38bdf8, #f59e0b, #4ade80)',
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
