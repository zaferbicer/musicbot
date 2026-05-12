import { Send } from 'lucide-react';
import { FormEvent, useState } from 'react';

export interface ChatMessage {
  id: string;
  message: string;
  user: { username: string };
  createdAt: string;
}

export function Chat({ messages, onSend }: { messages: ChatMessage[]; onSend: (message: string) => void }) {
  const [message, setMessage] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!message.trim()) return;
    onSend(message.trim());
    setMessage('');
  };

  return (
    <aside className="chat glass-panel">
      <header>
        <strong>Live chat</strong>
        <span>{messages.length} messages</span>
      </header>
      <div className="chat-feed">
        {messages.map((item) => (
          <article key={item.id} className="chat-message">
            <b>{item.user.username}</b>
            <p>{item.message}</p>
          </article>
        ))}
      </div>
      <form onSubmit={submit} className="chat-form">
        <input value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Send a vibe..." />
        <button aria-label="Send message"><Send size={16} /></button>
      </form>
    </aside>
  );
}
