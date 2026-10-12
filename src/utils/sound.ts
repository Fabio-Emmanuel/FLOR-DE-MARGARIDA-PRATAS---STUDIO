/**
 * Reproduz um som sutil e elegante de sino/notificação usando a Web Audio API nativa.
 * Não requer arquivos externos de áudio e funciona de forma instantânea em todos os navegadores modernos.
 */
export function playNotificationChime() {
  if (typeof window === 'undefined') return;

  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // Primeiro tom (Dó elevado / 880Hz - A5)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(880, now); // A5

    gain1.gain.setValueAtTime(0, now);
    gain1.gain.linearRampToValueAtTime(0.18, now + 0.02);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc1.connect(gain1);
    gain1.connect(ctx.destination);

    osc1.start(now);
    osc1.stop(now + 0.35);

    // Segundo tom harmônico (Mi / 1318.5Hz - E6) ligeiramente após o primeiro
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();

    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(1318.5, now + 0.08); // E6

    gain2.gain.setValueAtTime(0, now + 0.08);
    gain2.gain.linearRampToValueAtTime(0.22, now + 0.1);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

    osc2.connect(gain2);
    gain2.connect(ctx.destination);

    osc2.start(now + 0.08);
    osc2.stop(now + 0.55);

    // Fechar contexto após término
    setTimeout(() => {
      try {
        ctx.close();
      } catch {
        // Ignora erros ao fechar contexto
      }
    }, 800);
  } catch {
    // Falha silenciosa caso o navegador restrinja o áudio sem interação prévia
  }
}
