import { Mic, PhoneCall } from 'lucide-react';
import { useState } from 'react';

export function VoicePanel({ onJoin }: { onJoin: () => void }) {
  const [joined, setJoined] = useState(false);
  return (
    <section className="voice-card glass-panel">
      <div>
        <Mic />
        <div>
          <strong>Voice channel</strong>
          <p>WebRTC mesh signaling is ready for low-latency room voice.</p>
        </div>
      </div>
      <button onClick={() => { setJoined(true); onJoin(); }}>
        <PhoneCall size={16} /> {joined ? 'Connected' : 'Join voice'}
      </button>
    </section>
  );
}
