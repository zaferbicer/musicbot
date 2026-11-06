import { Pause, Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Room } from '../lib/api';
import { toYouTubeEmbed } from '../lib/youtube';

interface PlaybackState {
  roomId: string;
  isPlaying: boolean;
  positionSeconds: number;
  mediaUrl: string;
  mediaProvider: 'youtube' | 'mp4';
  updatedAt: number;
  updatedBy: string;
}

export function Player({ room, onPlayback }: { room: Room; onPlayback: (state: PlaybackState) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => setIsPlaying(false), [room.id]);

  const emitState = (playing: boolean) => {
    const position = videoRef.current?.currentTime ?? 0;
    setIsPlaying(playing);
    onPlayback({
      roomId: room.id,
      isPlaying: playing,
      positionSeconds: position,
      mediaUrl: room.media_url,
      mediaProvider: room.media_provider,
      updatedAt: Date.now(),
      updatedBy: 'local'
    });
  };

  return (
    <section className="player glass-panel">
      <div className="screen">
        {room.media_provider === 'youtube' ? (
          <iframe title="YouTube watch party" src={toYouTubeEmbed(room.media_url)} allow="autoplay; encrypted-media; picture-in-picture" />
        ) : (
          <video ref={videoRef} src={room.media_url} controls playsInline onPlay={() => emitState(true)} onPause={() => emitState(false)} />
        )}
      </div>
      <div className="controls">
        <button className="primary-control" onClick={() => emitState(!isPlaying)}>
          {isPlaying ? <Pause size={18} /> : <Play size={18} />} {isPlaying ? 'Pause room' : 'Play room'}
        </button>
        <span className="sync-pill">Room sync enabled</span>
      </div>
    </section>
  );
}
