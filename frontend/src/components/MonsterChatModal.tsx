import React, { useState, useEffect, useRef } from 'react';
import { Send, Loader2, X, Radio } from 'lucide-react';
import { api } from '../services/api';
import { MonsterAvatar } from './MonsterAvatar';
import { Bar, Modal, Notice, TypeBadge, hpColor } from './ui';
import { typeMeta } from '../theme';

interface MonsterChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  unit: {
    id: string;
    name: string;
    diseaseType: string;
    rarity?: string;
    level: number;
    currentHp: number;
    maxHp: number;
    seed?: string;
  } | null;
}

interface ChatMsg {
  id: string;
  sender: 'USER' | 'MONSTER';
  content: string;
  createdAt: string;
}

export const MonsterChatModal: React.FC<MonsterChatModalProps> = ({ isOpen, onClose, unit }) => {
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const scrollToBottom = () => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });

  useEffect(() => {
    if (isOpen && unit) {
      setLoadingHistory(true);
      setError(null);
      api
        .get(`/chat/${unit.id}`)
        .then((res) => {
          setMessages(res.data.data);
          setTimeout(scrollToBottom, 100);
        })
        .catch((err) => console.error('Error fetching chat history:', err))
        .finally(() => setLoadingHistory(false));
    }
  }, [isOpen, unit]);

  useEffect(() => {
    scrollToBottom();
  }, [messages, sending]);

  if (!isOpen || !unit) return null;

  const meta = typeMeta(unit.diseaseType);
  const seed = unit.seed || unit.id;
  const hpPct = Math.round((unit.currentHp / unit.maxHp) * 100);

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputText).trim();
    if (!text || sending) return;
    setInputText('');
    setSending(true);
    setError(null);
    setMessages((prev) => [...prev, { id: `temp-${Date.now()}`, sender: 'USER', content: text, createdAt: new Date().toISOString() }]);
    try {
      const res = await api.post(`/chat/${unit.id}/send`, { message: text });
      setMessages(res.data.data.history);
    } catch (err: any) {
      console.error('Error sending message:', err);
      setError(err.response?.data?.error || 'Error al comunicarse con el monstruo');
    } finally {
      setSending(false);
    }
  };

  const suggestions = ['¿Cómo te encuentras para combatir?', '¿Cuál es tu ventaja de patógeno?', '¿Qué opinas de la colonia?'];

  return (
    <Modal onClose={onClose} className="max-w-2xl h-[86vh]">
      {/* Cabecera */}
      <div className="p-4 border-b border-white/[0.06] flex items-center gap-4" style={{ background: `radial-gradient(ellipse at 0% 50%, ${meta.hex}1f, transparent 60%)` }}>
        <MonsterAvatar seed={seed} diseaseType={unit.diseaseType} rarity={unit.rarity} size={88} showBadge={false} />
        <div className="flex-1 min-w-0">
          <span className="lab-eyebrow flex items-center gap-1.5">
            <Radio className="w-3 h-3 animate-pulse" /> Canal bioquímico abierto
          </span>
          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
            <h3 className="font-display text-xl font-bold text-white">{unit.name}</h3>
            <span className="font-mono text-[11px] text-slate-400">Nv.{unit.level}</span>
            <TypeBadge type={unit.diseaseType} />
          </div>
          <div className="flex items-center gap-2 mt-2 max-w-[220px]">
            <Bar value={hpPct} color={hpColor(hpPct)} className="flex-1 h-1.5" />
            <span className="font-mono text-[10px] text-slate-400">
              {unit.currentHp}/{unit.maxHp}
            </span>
          </div>
        </div>
        <button onClick={onClose} className="self-start p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/5" aria-label="Cerrar chat">
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Mensajes */}
      <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-[#060d10]/50">
        {loadingHistory ? (
          <div className="flex items-center justify-center h-full text-slate-500 text-xs gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Sintonizando frecuencias celulares…
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center p-6 gap-4">
            <MonsterAvatar seed={seed} diseaseType={unit.diseaseType} rarity={unit.rarity} size="lg" showBadge={false} actionState="victory" />
            <p className="text-sm text-slate-400 max-w-sm">
              {unit.name} te observa con curiosidad. Pregúntale por su salud, su estrategia o cómo se lleva con otros microorganismos.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {suggestions.map((sug) => (
                <button
                  key={sug}
                  onClick={() => handleSendMessage(sug)}
                  className="text-xs rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-slate-200 hover:border-bio-400/50 hover:text-white transition"
                >
                  {sug}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.sender === 'USER';
            return (
              <div key={msg.id} className={`flex items-end gap-2 ${isUser ? 'justify-end' : 'justify-start'} animate-fadeIn`}>
                {!isUser && <MonsterAvatar seed={seed} diseaseType={unit.diseaseType} rarity={unit.rarity} size={40} showBadge={false} />}
                <div
                  className={`max-w-[78%] px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed ${
                    isUser ? 'bg-bio-500 text-bio-950 rounded-br-md font-medium' : 'bg-[#13232a] text-slate-100 border border-white/[0.07] rounded-bl-md'
                  }`}
                  style={!isUser ? { borderLeft: `2px solid ${meta.hex}` } : undefined}
                >
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                  <span className={`block text-right text-[9px] mt-1 ${isUser ? 'text-bio-900/70' : 'text-slate-500'}`}>
                    {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              </div>
            );
          })
        )}

        {sending && (
          <div className="flex items-end gap-2">
            <MonsterAvatar seed={seed} diseaseType={unit.diseaseType} rarity={unit.rarity} size={40} showBadge={false} />
            <div className="px-4 py-3 rounded-2xl rounded-bl-md bg-[#13232a] border border-white/[0.07] flex gap-1">
              {[0, 1, 2].map((i) => (
                <span key={i} className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce" style={{ animationDelay: `${i * 0.15}s` }} />
              ))}
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Entrada */}
      <div className="p-3 border-t border-white/[0.06] space-y-2">
        {error && <Notice kind="error" onClose={() => setError(null)}>{error}</Notice>}
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
        >
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            disabled={sending}
            maxLength={500}
            placeholder={`Escribe a ${unit.name}…`}
            className="lab-input"
          />
          <button type="submit" disabled={!inputText.trim() || sending} className="btn btn-bio px-3.5 py-3" aria-label="Enviar">
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </Modal>
  );
};
