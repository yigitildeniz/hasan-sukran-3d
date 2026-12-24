import React from 'react';
import { Composition } from 'remotion';
import { HasanSukranReels } from './HasanSukranReels';
import { AiUpdateReels } from './AiUpdateReels';
import { NpcInviteReels } from './NpcInviteReels';

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="HasanSukranReels"
        component={HasanSukranReels}
        durationInFrames={450}
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="AiUpdateReels"
        component={AiUpdateReels}
        durationInFrames={570}
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="NpcInviteReels"
        component={NpcInviteReels}
        durationInFrames={450}
        fps={30}
        width={1080}
        height={1920}
      />
    </>
  );
};
